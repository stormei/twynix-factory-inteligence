/** Frozen illustrative rows shared by the report reader and sample export. */
export function sampleReport(asset, type = 'availability', period = '7') {
  if (!asset?.state) return null;
  return {
    asset: asset.name,
    type: type === 'downtime' ? 'downtime' : 'availability',
    period: period === '31' ? '31' : '7',
    timezone: 'Europe/Oslo',
    sample: true,
    rows:
      type === 'downtime'
        ? [
            {
              day: '2026-11-30',
              start: '10:14',
              end: '10:32',
              duration: '18m',
              reason: 'Drive fault',
            },
            { day: '2026-11-30', start: '08:42', end: '09:06', duration: '24m', reason: 'Setup' },
          ]
        : [
            { day: '2026-11-30', scheduled: '7h 30m', running: '6h 29m', availability: '86.4%' },
            { day: '2026-11-29', scheduled: '7h 30m', running: '6h 11m', availability: '82.4%' },
            { day: '2026-11-28', scheduled: '7h 30m', running: '6h 35m', availability: '87.8%' },
          ],
  };
}
export function reportCsv(report) {
  const prefix = ['sample_data', 'asset', 'period_completed_days', 'timezone'];
  const headers =
    report.type === 'downtime'
      ? ['day', 'start', 'end', 'duration', 'reason']
      : ['day', 'scheduled', 'running', 'availability'];
  const rows = [
    [...prefix, ...headers],
    ...report.rows.map((row) => [
      'true',
      report.asset,
      report.period,
      report.timezone,
      ...headers.map((h) => row[h]),
    ]),
  ];
  return (
    '\ufeff' +
    rows
      .map((row) =>
        row
          .map((cell) => {
            let value = String(cell ?? '');
            if (/^[=+\-@\t\r]/.test(value)) value = "'" + value;
            return '"' + value.replaceAll('"', '""') + '"';
          })
          .join(','),
      )
      .join('\r\n')
  );
}
