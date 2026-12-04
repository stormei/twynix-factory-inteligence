import { execFileSync } from 'node:child_process';

export function git(args, cwd = process.cwd()) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
}

export function changedFiles({ cwd = process.cwd(), base } = {}) {
  const commands = [
    ['diff', '--name-only', '-z', '--diff-filter=ACMR', 'HEAD'],
    ['ls-files', '--others', '--exclude-standard', '-z'],
  ];
  if (base) {
    // Resolve separately: an invalid/missing base fails instead of checking an empty set.
    const ancestor = git(['merge-base', base, 'HEAD'], cwd).trim();
    commands.push(['diff', '--name-only', '-z', '--diff-filter=ACMR', `${ancestor}..HEAD`]);
  }
  return [
    ...new Set(commands.flatMap((args) => git(args, cwd).split('\0').filter(Boolean))),
  ].sort();
}

export function parseBase(args) {
  if (args.length === 0) return undefined;
  if (args.length !== 2 || args[0] !== '--base' || !args[1] || args[1].startsWith('-')) {
    throw new Error('Usage: [--base <target-ref>]');
  }
  return args[1];
}
