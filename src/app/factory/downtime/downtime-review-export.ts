import { latestAnnotation, reasonName, reviewEventRows } from '../model/downtime-review';

export function downloadDowntimeCsv(
  events: ReturnType<typeof reviewEventRows>,
  assetId: string,
  selection: string,
) {
  const cell = (v: unknown) =>
    '"' +
    String(v ?? '')
      .replace(/^[=+@-]/, "'$&")
      .replaceAll('"', '""') +
    '"';
  const rows = [
    [
      'Date',
      'Start UTC',
      'End UTC',
      'State',
      'Scheduled downtime seconds',
      'Reason',
      'Note',
      'Revision',
      'Updated by',
      'Updated UTC',
    ],
    ...events.map(({ period: p, event: e }) => {
      const a = latestAnnotation(p, e);
      return [
        p.periodId,
        new Date(e.start).toISOString(),
        new Date(e.end).toISOString(),
        e.state,
        e.seconds,
        reasonName(a?.reasonId),
        a?.note ?? '',
        a?.revision ?? 0,
        a?.actorLabel ?? '',
        a ? new Date(a.at).toISOString() : '',
      ];
    }),
  ];
  const url = URL.createObjectURL(
    new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], {
      type: 'text/csv;charset=utf-8',
    }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = `downtime-${assetId}-${selection}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
