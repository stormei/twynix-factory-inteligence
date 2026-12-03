import { parseFactoryModel } from './factory-model-validator.js';
import { parseDowntimeJournal } from './downtime-review.js';
import type { FactoryAsset, FactoryModel } from './factory-model.js';
export interface RecoveryPayload {
  schemaVersion: 1;
  kind: 'factory-asset-recovery';
  exportedAt: number;
  asset: { id: string; name: string; label?: string; type: 'MACHINE' };
  model: FactoryModel;
  downtimeReview: unknown;
}
export interface RecoveryPackage {
  payload: RecoveryPayload;
  sha256: string;
}
const MAX = 8 * 1024 * 1024;
export async function packageDigest(value: unknown): Promise<string> {
  const data = new TextEncoder().encode(JSON.stringify(value));
  if (data.length > MAX) throw new Error('The recovery package exceeds 8 MiB.');
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
}
export async function buildRecoveryPackage(
  asset: FactoryAsset,
  downtimeReview: unknown,
  now: number,
): Promise<RecoveryPackage> {
  const payload: RecoveryPayload = {
    schemaVersion: 1,
    kind: 'factory-asset-recovery',
    exportedAt: now,
    asset: {
      id: asset.id,
      name: asset.name,
      ...(asset.label ? { label: asset.label } : {}),
      type: 'MACHINE',
    },
    model: parseFactoryModel(asset.model as unknown as Record<string, unknown>),
    downtimeReview: parseDowntimeJournal(downtimeReview),
  };
  return { payload, sha256: await packageDigest(payload) };
}
export async function verifyRecoveryPackage(text: string): Promise<RecoveryPackage> {
  if (new TextEncoder().encode(text).length > MAX)
    throw new Error('Choose a recovery file smaller than 8 MiB.');
  const file = JSON.parse(text) as RecoveryPackage;
  const p = file?.payload;
  if (
    !p ||
    p.schemaVersion !== 1 ||
    p.kind !== 'factory-asset-recovery' ||
    !Number.isSafeInteger(p.exportedAt) ||
    p.exportedAt <= 0 ||
    !/^[0-9a-f-]{36}$/i.test(p.asset?.id ?? '') ||
    p.asset.type !== 'MACHINE' ||
    typeof p.asset.name !== 'string' ||
    !p.asset.name ||
    !/^[0-9a-f]{64}$/.test(file.sha256) ||
    (await packageDigest(p)) !== file.sha256
  )
    throw new Error('Recovery file integrity or format is invalid.');
  parseFactoryModel(p.model as unknown as Record<string, unknown>);
  parseDowntimeJournal(p.downtimeReview);
  return file;
}
