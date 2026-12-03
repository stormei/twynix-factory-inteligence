/** Reversible storage codec only. Never derives industrial events or KPI values. */
export async function unpackDowntimeEvents(value: unknown): Promise<unknown> {
  if (!value || typeof value !== 'object') throw new Error('Invalid packed journal.');
  const journal = value as {
    schemaVersion: number;
    periods: Array<{ periodId: string; reportRevision: number; events: unknown[] }>;
  };
  if (journal.schemaVersion !== 1 || !Array.isArray(journal.periods) || journal.periods.length > 62)
    throw new Error('Invalid packed journal.');
  const bytes = (v: unknown) => new TextEncoder().encode(JSON.stringify(v)).length;
  let size = bytes(journal);
  for (const p of journal.periods) {
    if (!Array.isArray(p.events) || p.events.length > 10000) throw new Error('Invalid packed day.');
    for (let offset = 0; offset < p.events.length; offset += 64) {
      const chunk = p.events.slice(offset, offset + 64);
      const unpacked = await Promise.all(
        chunk.map(async (e) => {
          if (!Array.isArray(e)) return e;
          if (
            ![3, 4].includes(e.length) ||
            !Number.isSafeInteger(e[0]) ||
            !Number.isSafeInteger(e[1]) ||
            e[0] < 0 ||
            e[1] <= e[0] ||
            !['IDLE', 'STOPPED', 'SETUP', 'FAULT'].includes(e[2]) ||
            typeof p.periodId !== 'string' ||
            !/^\d{4}-\d{2}-\d{2}$/.test(p.periodId) ||
            !Number.isSafeInteger(p.reportRevision) ||
            p.reportRevision < 1
          )
            throw new Error('Invalid packed interval.');
          const [start, end, state] = e;
          let restored: Record<string, unknown> = {
            start,
            end,
            state,
            id: '0'.repeat(64),
            seconds: (end - start) / 1000,
          };
          if (e.length === 4) {
            const order = e[3];
            if (
              typeof order !== 'string' ||
              order.split(',').sort().join(',') !== 'end,id,seconds,start,state'
            )
              throw new Error('Invalid packed key order.');
            restored = Object.fromEntries(order.split(',').map((k) => [k, restored[k]]));
          }
          size += bytes(restored) - bytes(e);
          if (size > 2 * 1024 * 1024) throw new Error('Expanded journal limit.');
          const hash = await crypto.subtle.digest(
            'SHA-256',
            new TextEncoder().encode(
              JSON.stringify([p.periodId, p.reportRevision, start, end, state]),
            ),
          );
          restored['id'] = Array.from(new Uint8Array(hash), (b) =>
            b.toString(16).padStart(2, '0'),
          ).join('');
          return restored;
        }),
      );
      p.events.splice(offset, unpacked.length, ...unpacked);
    }
  }
  return journal;
}
