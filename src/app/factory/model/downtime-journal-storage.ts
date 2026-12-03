import { unpackDowntimeEvents } from './downtime-packed-storage.js';
/** Lossless persistence envelope only. No event/KPI calculation or telemetry caching. */
export async function decodeDowntimeStorage(value: unknown): Promise<unknown> {
  const raw = typeof value === 'string' ? JSON.parse(value) : value;
  if (
    !raw ||
    typeof raw !== 'object' ||
    !('schemaVersion' in raw) ||
    (raw.schemaVersion !== 2 && raw.schemaVersion !== 3)
  )
    return raw;
  if (
    !('encoding' in raw) ||
    raw.encoding !== (raw.schemaVersion === 3 ? 'gzip-base64-event-tuples-v1' : 'gzip-base64') ||
    !('data' in raw) ||
    typeof raw.data !== 'string' ||
    new TextEncoder().encode(JSON.stringify(raw)).length > 180000 ||
    !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(raw.data)
  )
    throw new Error('Invalid downtime storage envelope. Saved records are retained.');
  const bytes = Uint8Array.from(atob(raw.data), (c) => c.charCodeAt(0));
  const reader = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream('gzip'))
    .getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { value: chunk, done } = await reader.read();
      if (done) break;
      size += chunk.length;
      if (size > 2 * 1024 * 1024) {
        await reader.cancel();
        throw new Error('Downtime storage exceeds its expanded size limit.');
      }
      chunks.push(chunk);
    }
    const expanded = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      expanded.set(chunk, offset);
      offset += chunk.length;
    }
    const journal: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(expanded));
    if (
      !journal ||
      typeof journal !== 'object' ||
      !('schemaVersion' in journal) ||
      journal.schemaVersion !== 1
    )
      throw new Error('Invalid journal version.');
    return raw.schemaVersion === 3 ? await unpackDowntimeEvents(journal) : journal;
  } catch {
    throw new Error('Could not decode downtime storage. Saved records are retained.');
  } finally {
    reader.releaseLock();
  }
}
