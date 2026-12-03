import type { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces.js';
import type { PdfReportContext } from './availability-pdf.js';
import { comparisonRange, comparisonRow, type AssetComparisonRow } from './asset-comparison.js';
import { validateReportTemplate, type ReportTemplate } from './report-template.js';

/** A fleet review preserves each asset's local calendar and never invents a fleet KPI. */
export function assetComparisonPdfDefinition(
  rows: readonly AssetComparisonRow[],
  day: string,
  rawTemplate: ReportTemplate,
  context: PdfReportContext,
): TDocumentDefinitions {
  const template = validateReportTemplate(rawTemplate);
  if (
    !comparisonRange(day) ||
    !rows.length ||
    rows.length > 20 ||
    new Set(rows.map((row) => row.id)).size !== rows.length
  )
    throw new Error('Choose up to 20 assets and a valid completed date.');
  for (const row of rows) {
    if (
      !row.id ||
      !row.name ||
      (!row.report && !['No report', 'Invalid report', 'Read failed'].includes(row.status))
    )
      throw new Error('Export requires consistent finalized comparison results.');
    if (
      row.report &&
      comparisonRow(row, day, [{ value: row.report, timestamp: row.report.periodEnd - 1 }])
        .status !== row.status
    )
      throw new Error('Export requires consistent finalized comparison results.');
  }
  const duration = (seconds: number | undefined) => {
    if (seconds === undefined) return '--';
    const minutes = Math.round(seconds / 60);
    return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  };
  const content: Content[] = [
    {
      columns: [
        {
          stack: [
            { text: context.organization, bold: true, fontSize: 13 },
            { text: context.product, style: 'muted' },
          ],
        },
        ...(template.showLogo && context.logoPng
          ? [
              {
                image: context.logoPng,
                fit: [100, 38] as [number, number],
                width: 110,
                alignment: 'right' as const,
              },
            ]
          : []),
      ],
    },
    {
      canvas: [
        {
          type: 'line',
          x1: 0,
          y1: 0,
          x2: template.orientation === 'landscape' ? 757 : 511,
          y2: 0,
          lineWidth: 3,
          lineColor: template.accent,
        },
      ],
      margin: [0, 16, 0, 18],
    },
    { text: 'Asset availability comparison', fontSize: 22, bold: true },
    ...(context.preview
      ? [
          {
            text: 'PREVIEW - SAMPLE DATA',
            color: '#a16207',
            bold: true,
            margin: [0, 8, 0, 0] as [number, number, number, number],
          },
        ]
      : []),
    ...(template.subtitle
      ? [{ text: template.subtitle, margin: [0, 4, 0, 0] as [number, number, number, number] }]
      : []),
    { text: `${day} | ${rows.length} selected assets`, margin: [0, 12, 0, 5], bold: true },
    {
      text: 'Finalized asset-local dates and production calendars',
      style: 'muted',
      margin: [0, 0, 0, 16],
    },
    {
      table: {
        headerRows: 1,
        keepWithHeaderRows: 1,
        dontBreakRows: true,
        widths: ['*', 76, 49, 49, 49, 49, 46],
        body: [
          [
            'Asset / timezone',
            'Availability',
            'Scheduled',
            'Running',
            'Downtime',
            'No data',
            'Coverage',
          ].map((text) => ({ text, bold: true, fillColor: '#edf2f5' })),
          ...rows.map((row): TableCell[] => [
            {
              stack: [
                { text: row.name, bold: true },
                {
                  text: row.report?.timezone || 'Timezone unavailable',
                  style: 'muted',
                  margin: [0, 3, 0, 0],
                },
              ],
            },
            {
              text: row.report?.availabilityValid
                ? `${row.report.availabilityPercent!.toFixed(1)}%`
                : row.status,
              bold: true,
            },
            duration(row.report?.scheduledSeconds),
            duration(row.report?.uptimeSeconds),
            duration(row.report?.downtimeSeconds),
            duration(row.report?.unknownSeconds),
            row.report?.coveragePercent === undefined
              ? '--'
              : `${row.report.coveragePercent.toFixed(1)}%`,
          ]),
        ],
      },
      layout: 'lightHorizontalLines',
      fontSize: 8,
      margin: [0, 0, 0, 12],
    },
    {
      text: 'No report and failed reads remain visible. Availability is withheld when scheduled-time coverage is incomplete. No data is not counted as downtime. Each asset uses its own local date and calendar; these results are not averaged.',
      style: 'muted',
    },
  ];
  if (template.showEvidence) {
    content.push({ text: 'Calculation evidence', bold: true, fontSize: 12, margin: [0, 18, 0, 8] });
    for (const row of rows)
      content.push({
        unbreakable: true,
        stack: [
          { text: `${row.name} | ${row.status}`, bold: true, margin: [0, 6, 0, 3] },
          {
            text: `Asset ID: ${row.id}${row.report ? `\nCalendar revision: ${row.report.calendarRevision}\nReport revision: ${row.report.reportRevision}\nPeriod: ${new Date(row.report.periodStart).toISOString()} to ${new Date(row.report.periodEnd).toISOString()}\nFinalized: ${new Date(row.report.finalizedAt).toISOString()}` : '\nNo finalized evidence available.'}`,
            style: 'muted',
          },
        ],
      });
  }
  return {
    pageSize: 'A4',
    pageOrientation: template.orientation,
    pageMargins: [42, 36, 42, 48],
    info: {
      title: 'Asset availability comparison',
      author: context.organization,
      subject: day,
      creator: context.product,
    },
    defaultStyle: { font: 'Roboto', fontSize: 10, color: '#1e293b' },
    styles: { muted: { fontSize: 8, color: '#526475' } },
    content,
    footer: (page, total) => ({
      columns: [
        { text: template.footer, width: '*' },
        {
          text: `${new Date(context.generatedAt).toISOString().substring(0, 10)} | ${page} / ${total}`,
          alignment: 'right',
          width: 150,
        },
      ],
      fontSize: 8,
      color: '#526475',
      margin: [42, 16, 42, 0],
    }),
  };
}
