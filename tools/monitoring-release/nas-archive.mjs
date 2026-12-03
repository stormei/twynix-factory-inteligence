/** Non-destructive archives on an explicitly initialized mounted NAS directory. */
import { open, readFile, lstat, realpath, readdir } from 'node:fs/promises';
import { resolve, join, basename } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { verifyRecoveryPackage } from '../../dist/app/factory/model/recovery-package.js';
const marker = '.twynix-monitoring-archive-v1.json';
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
async function regular(path) {
  const s = await lstat(path);
  if (!s.isFile() || s.isSymbolicLink())
    throw new Error('Archive files must be regular files, not symbolic links.');
  return s;
}
async function writeExclusive(path, bytes) {
  const file = await open(path, 'wx', 0o600);
  try {
    await file.writeFile(bytes);
    await file.sync();
  } finally {
    await file.close();
  }
}
async function directory(path) {
  if (!path) throw new Error('MONITORING_ARCHIVE_DIR must name an existing mounted NAS directory.');
  const root = await realpath(resolve(path));
  if (!(await lstat(root)).isDirectory())
    throw new Error('Archive destination is not a directory.');
  return root;
}
async function checkedRoot(path) {
  const root = await directory(path);
  await regular(join(root, marker));
  const value = JSON.parse(await readFile(join(root, marker), 'utf8'));
  if (value.schemaVersion !== 1 || value.kind !== 'twynix-monitoring-archive')
    throw new Error('Archive destination marker is invalid.');
  return root;
}
export async function initializeNasArchive(path) {
  const root = await directory(path);
  await writeExclusive(
    join(root, marker),
    JSON.stringify({
      schemaVersion: 1,
      kind: 'twynix-monitoring-archive',
      initializedAt: new Date().toISOString(),
    }) + '\n',
  );
  return root;
}
export async function storeNasArchive(path, input) {
  const root = await checkedRoot(path);
  const s = await regular(input);
  if (s.size > 8 * 1024 * 1024) throw new Error('Archive input exceeds 8 MiB.');
  const bytes = await readFile(input);
  const file = await verifyRecoveryPackage(bytes.toString('utf8'));
  const digest = sha(bytes);
  const name = `asset-${file.payload.asset.id}-${file.payload.exportedAt}-${digest.slice(0, 16)}.json`;
  const target = join(root, name);
  const receipt = {
    schemaVersion: 1,
    filename: name,
    sha256: digest,
    payloadSha256: file.sha256,
    bytes: bytes.length,
    assetId: file.payload.asset.id,
  };
  try {
    await writeExclusive(target, bytes);
  } catch (e) {
    if (e.code !== 'EEXIST') throw e;
    await regular(target);
    if (sha(await readFile(target)) !== digest)
      throw new Error('Existing archive differs; nothing was overwritten.');
  }
  if (sha(await readFile(target)) !== digest)
    throw new Error('NAS archive readback failed. Source file is retained.');
  const receiptPath = target + '.receipt.json';
  try {
    await writeExclusive(receiptPath, JSON.stringify(receipt, null, 2) + '\n');
  } catch (e) {
    if (e.code !== 'EEXIST') throw e;
    await regular(receiptPath);
    if (JSON.stringify(JSON.parse(await readFile(receiptPath, 'utf8'))) !== JSON.stringify(receipt))
      throw new Error('Existing archive receipt differs.');
  }
  await verifyNasArchive(root, name);
  return receipt;
}
export async function verifyNasArchive(path, name) {
  const root = await checkedRoot(path);
  if (name !== basename(name) || !/^asset-[a-f0-9-]{36}-\d+-[a-f0-9]{16}\.json$/i.test(name))
    throw new Error('Invalid archive filename.');
  const target = join(root, name);
  const stat = await regular(target);
  await regular(target + '.receipt.json');
  if (stat.size > 8 * 1024 * 1024) throw new Error('Archive exceeds 8 MiB.');
  const receipt = JSON.parse(await readFile(target + '.receipt.json', 'utf8'));
  const bytes = await readFile(target);
  const file = await verifyRecoveryPackage(bytes.toString('utf8'));
  if (
    receipt.schemaVersion !== 1 ||
    receipt.filename !== name ||
    receipt.bytes !== bytes.length ||
    receipt.sha256 !== sha(bytes) ||
    receipt.payloadSha256 !== file.sha256 ||
    receipt.assetId !== file.payload.asset.id
  )
    throw new Error('Archive receipt or file readback did not match.');
  return receipt;
}
export async function inspectNasArchives(path) {
  const root = await checkedRoot(path);
  const names = (await readdir(root)).filter(
    (n) => /^asset-.*\.json$/.test(n) && !n.endsWith('.receipt.json'),
  );
  const results = [];
  for (const name of names) {
    try {
      await verifyNasArchive(root, name);
      results.push({ filename: name, status: 'verified' });
    } catch {
      results.push({ filename: name, status: 'invalid' });
    }
  }
  return results;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [command, input] = process.argv.slice(2);
    const root = process.env.MONITORING_ARCHIVE_DIR;
    if (command === 'init') {
      await initializeNasArchive(root);
      console.log('Archive destination initialized. Verify this is the intended NAS mount.');
    } else if (command === 'put' && input) {
      const receipt = await storeNasArchive(root, resolve(input));
      console.log(`Verified archive: ${receipt.filename}. Original file retained.`);
    } else if (command === 'verify') {
      const rows = await inspectNasArchives(root);
      for (const r of rows) console.log(`${r.status}: ${r.filename}`);
      if (rows.some((r) => r.status !== 'verified')) process.exitCode = 1;
    } else
      throw new Error(
        'Usage: MONITORING_ARCHIVE_DIR=/mounted/nas node tools/monitoring-release/nas-archive.mjs init | put <downloaded-archive.json> | verify',
      );
  } catch (e) {
    console.error(e instanceof Error ? e.message : 'Archive operation failed.');
    process.exitCode = 1;
  }
}
