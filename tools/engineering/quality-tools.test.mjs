import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { changedFiles, parseBase } from './git-files.mjs';
import { checkFormatting } from './format-changed.mjs';
import { secretFindings, checkSecrets } from './secret-check.mjs';
import { skillMetadata } from './check-repository.mjs';

test('skill metadata accepts formatter-normalized YAML scalars and rejects incomplete entries', () => {
  assert.deepEqual(
    skillMetadata("---\nname: test-skill\ndescription: 'Review a user''s diff.'\n---\n"),
    {
      name: 'test-skill',
      description: "Review a user's diff.",
    },
  );
  assert.equal(
    skillMetadata('---\nname: test-skill\ndescription: "Review a diff."\n---\n').name,
    'test-skill',
  );
  assert.throws(() => skillMetadata('---\nname: missing-description\n---\n'));
  assert.throws(() => skillMetadata('---\nname: empty\ndescription: " "\n---\n'));
});

async function fixture(t) {
  const cwd = await mkdtemp(join(tmpdir(), 'twynix-quality-'));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  return cwd;
}

test('changed-file selection includes committed, staged, unstaged and new paths without shell expansion', async (t) => {
  const cwd = await fixture(t);
  const git = (...args) => execFileSync('git', args, { cwd, stdio: 'pipe' });
  git('init', '--initial-branch=main');
  git('config', 'user.name', 'Fixture');
  git('config', 'user.email', 'fixture@example.invalid');
  await writeFile(join(cwd, 'old.ts'), 'original');
  await writeFile(join(cwd, 'deleted.ts'), 'removed');
  git('add', '.');
  git(
    '-c',
    'core.hooksPath=/dev/null',
    '-c',
    'commit.gpgsign=false',
    'commit',
    '-m',
    'fixture baseline',
  );
  git('switch', '-c', 'feature');
  await writeFile(join(cwd, 'committed.ts'), 'new');
  git('add', '.');
  git(
    '-c',
    'core.hooksPath=/dev/null',
    '-c',
    'commit.gpgsign=false',
    'commit',
    '-m',
    'fixture feature',
  );
  await writeFile(join(cwd, 'old.ts'), 'modified');
  await writeFile(join(cwd, 'staged.ts'), 'staged');
  git('add', 'staged.ts');
  const unusual = 'new $(never-execute) file.ts';
  await writeFile(join(cwd, unusual), 'untracked');
  await rm(join(cwd, 'deleted.ts'));
  assert.deepEqual(
    changedFiles({ cwd, base: 'main' }),
    ['committed.ts', unusual, 'old.ts', 'staged.ts'].sort(),
  );
  assert.throws(() => changedFiles({ cwd, base: 'missing-target' }));
});

test('formatting checks report drift while respecting ignores and unknown file types', async (t) => {
  const cwd = await fixture(t);
  await writeFile(join(cwd, '.prettierignore'), 'ignored/\n');
  await writeFile(join(cwd, '.prettierrc'), '{"singleQuote":true}');
  await mkdir(join(cwd, 'ignored'));
  await writeFile(join(cwd, 'good.ts'), "const value = 'ok';\n");
  await writeFile(join(cwd, 'bad.ts'), 'const value="drift"');
  await writeFile(join(cwd, 'ignored/bad.ts'), 'const value="ignored"');
  await writeFile(join(cwd, 'unknown.tbel'), 'not prettier input');
  const result = await checkFormatting(
    ['good.ts', 'bad.ts', 'ignored/bad.ts', 'unknown.tbel'],
    cwd,
  );
  assert.equal(result.checked, 2);
  assert.deepEqual(result.failures, ['bad.ts']);
});

test('bad formatting CLI arguments fail rather than quietly checking no files', () => {
  assert.throws(() => parseBase(['--base']));
  assert.throws(() => parseBase(['--base', '--help']));
  const result = spawnSync(process.execPath, ['tools/engineering/format-changed.mjs', '--typo'], {
    encoding: 'utf8',
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Usage/);
});

test('secret signatures identify credentials without returning matched material', async (t) => {
  const cwd = await fixture(t);
  const synthetic = ['ghp_', 'A'.repeat(36)].join('');
  const source = ['safe', synthetic, ['-----BEGIN ', 'PRIVATE KEY-----'].join('')].join('\n');
  assert.deepEqual(secretFindings(source), [
    { line: 2, kind: 'GitHub token' },
    { line: 3, kind: 'private key' },
  ]);
  assert.equal(JSON.stringify(secretFindings(source)).includes(synthetic), false);
  await writeFile(join(cwd, 'secret.txt'), source);
  await writeFile(join(cwd, 'binary.bin'), Buffer.from([0, 1, 2]));
  await writeFile(join(cwd, '.env'), 'VALUE=example');
  const result = await checkSecrets(['secret.txt', 'binary.bin', '.env'], cwd);
  assert.equal(result.findings.length, 3);
  assert.equal(result.binary, 1);
});
