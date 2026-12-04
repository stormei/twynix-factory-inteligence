import { readdir, readFile, access } from 'node:fs/promises';
import { dirname, resolve, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

export function skillMetadata(source) {
  // Project entries deliberately use just two scalar fields. This is a validator
  // for that small maintained format, not a general-purpose YAML parser.
  const match = source.match(/^---\r?\nname: ([a-z0-9-]+)\r?\ndescription: ([^\n]+)\r?\n---/);
  if (!match) throw new Error('Expected name and quoted description frontmatter.');
  const [, name, scalar] = match;
  const description = scalar.startsWith('"')
    ? JSON.parse(scalar)
    : /^'(?:[^']|'')*'$/.test(scalar)
      ? scalar.slice(1, -1).replaceAll("''", "'")
      : null;
  if (!description?.trim() || description.length > 1024 || name.length > 64) {
    throw new Error('Invalid skill name/description.');
  }
  return { name, description };
}

export async function checkRepository(cwd = process.cwd()) {
  const failures = [];
  const names = (await readdir(resolve(cwd, '.agents/skills'))).sort();
  const wrappers = (await readdir(resolve(cwd, '.claude/skills'))).sort();
  if (names.length === 0) failures.push('No project skills found.');
  if (JSON.stringify(names) !== JSON.stringify(wrappers))
    failures.push('Native skill inventories differ.');
  const files = [
    'AGENTS.md',
    'CLAUDE.md',
    'README.md',
    'CONTRIBUTING.md',
    'CHANGELOG.md',
    'docs/agent-workflows.md',
    'docs/ARCHITECTURE.md',
    'docs/REQUIREMENTS.md',
    'docs/DEVELOPMENT.md',
    'docs/STYLE_GUIDE.md',
    'docs/SECURITY.md',
    'docs/TESTING.md',
    'docs/DEFINITION_OF_DONE.md',
    'docs/ROADMAP.md',
    'docs/features/README.md',
    'docs/features/feature-template.md',
    'docs/features/agentic-engineering-standard.md',
    'docs/adr/README.md',
    'docs/adr/0001-shared-engineering-guidance.md',
    'docs/engineering-upgrade-verification.md',
  ];
  for (const name of names) {
    for (const root of ['.agents', '.claude']) {
      const file = `${root}/skills/${name}/SKILL.md`;
      files.push(file);
      const source = await readFile(resolve(cwd, file), 'utf8');
      try {
        if (skillMetadata(source).name !== name) throw new Error('Folder/name mismatch.');
      } catch (error) {
        failures.push(`${file}: ${error.message}`);
      }
    }
  }
  for (const file of files) {
    const source = await readFile(resolve(cwd, file), 'utf8');
    // Validate local Markdown link destinations in the maintained handbook/skills.
    // Historical implementation notes and remote URLs are outside this check.
    for (const match of source.matchAll(/\[[^\]]*\]\(([^\s)]+)\)/g)) {
      const link = match[1];
      if (/^(?:[a-z][a-z0-9+.-]*:|#)/i.test(link)) continue;
      const destination = decodeURIComponent(link.split('#')[0]);
      const target = resolve(cwd, dirname(file), destination);
      if (relative(cwd, target).startsWith('..')) {
        failures.push(`${file}: link escapes repository: ${link}`);
        continue;
      }
      try {
        await access(target);
      } catch {
        failures.push(`${file}: missing link: ${link}`);
      }
    }
  }
  return { checked: files.length, skills: names.length, failures };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const result = await checkRepository();
    console.log(
      `Repository: ${result.checked} maintained documents/entries, ${result.skills} shared skills checked.`,
    );
    for (const failure of result.failures) console.error(failure);
    if (result.failures.length) process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
