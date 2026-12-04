import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { git, changedFiles } from './git-files.mjs';

// Deliberately high-confidence, offline signatures; not a full secret/history scanner.
export function secretFindings(source) {
  const signatures = [
    ['private key', /-----BEGIN (?:RSA |EC |OPENSSH |DSA |ENCRYPTED )?PRIVATE KEY-----/],
    ['GitHub token', /\b(?:gh[pousr]_[A-Za-z0-9]{36,255}|github_pat_[A-Za-z0-9_]{80,255})\b/],
    ['AWS access key ID', /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/],
  ];
  return source
    .split(/\r?\n/)
    .flatMap((line, index) =>
      signatures
        .filter(([, pattern]) => pattern.test(line))
        .map(([kind]) => ({ line: index + 1, kind })),
    );
}

export async function checkSecrets(files, cwd = process.cwd()) {
  const findings = [];
  let checked = 0,
    binary = 0;
  for (const file of files) {
    if (/^(?:output|tmp|private|node_modules|dist|\.angular)\//.test(file)) continue;
    let data;
    try {
      data = await readFile(resolve(cwd, file));
    } catch (error) {
      if (error.code === 'ENOENT') continue;
      throw error;
    }
    if (/(?:^|\/)\.env(?:\.|$)/.test(file) && !file.endsWith('.env.example')) {
      findings.push({ file, line: 1, kind: 'environment file requiring manual secret review' });
    }
    if (data.includes(0)) {
      binary++;
      continue;
    }
    checked++;
    findings.push(
      ...secretFindings(data.toString('utf8')).map((finding) => ({ file, ...finding })),
    );
  }
  return { checked, binary, findings };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const files = [
      ...new Set([...git(['ls-files', '-z']).split('\0').filter(Boolean), ...changedFiles()]),
    ];
    const result = await checkSecrets(files);
    console.log(
      `Secret signatures: ${result.checked} text files checked; ${result.binary} binary files excluded. Git history is not scanned.`,
    );
    // Never print matched credential material.
    for (const finding of result.findings)
      console.error(`${finding.file}:${finding.line}: ${finding.kind}`);
    if (result.findings.length) process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
