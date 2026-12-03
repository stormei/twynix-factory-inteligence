import type { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces.js';
import type { DailyAvailability } from './daily-availability.js';
import { parseDailyAvailability } from './daily-availability.js';
import { validateReportTemplate, type ReportTemplate } from './report-template.js';
export interface PdfReportContext {
  machine: string;
  organization: string;
  product: string;
  generatedAt: number;
  logoPng?: string;
  preview?: boolean;
}
const duration = (seconds: number) => {
  const m = Math.round(seconds / 60);
  return `${Math.floor(m / 60)}h ${m % 60}m`;
};
export function availabilityPdfDefinition(
  rows: DailyAvailability[],
  rawTemplate: ReportTemplate,
  context: PdfReportContext,
): TDocumentDefinitions {
  const template = validateReportTemplate(rawTemplate);
  if (
    !rows.length ||
    rows.length > 100 ||
    rows.some((r) => !parseDailyAvailability({ value: r, timestamp: r.periodEnd - 1 }))
  )
    throw new Error('Export requires valid finalized daily reports.');
  const sorted = [...rows].sort((a, b) => a.periodId.localeCompare(b.periodId));
  const cell = (text: string, bold = false): TableCell => ({ text, bold });
  const heading = (text: string): Content => ({ text, style: 'section' });
  const content: Content[] = [
    {
      columns: [
        {
          stack: [
            { text: context.organization, style: 'organization' },
            { text: context.product, style: 'muted' },
          ],
        },
        ...(template.showLogo && context.logoPng
          ? [
              {
                image: context.logoPng,
                fit: [100, 38] as [number, number],
                alignment: 'right' as const,
                width: 110,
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
    { text: template.title, style: 'title' },
    ...(template.subtitle
      ? [{ text: template.subtitle, margin: [0, 4, 0, 0] as [number, number, number, number] }]
      : []),
    { text: context.machine, style: 'machine' },
    {
      text: `${sorted[0]!.periodId} to ${sorted[sorted.length - 1]!.periodId} | ${sorted[0]!.timezone}`,
      style: 'muted',
      margin: [0, 0, 0, 16],
    },
    ...(context.preview
      ? [
          {
            text: 'PREVIEW - SAMPLE DATA',
            bold: true,
            color: '#a16207',
            margin: [0, 0, 0, 12] as [number, number, number, number],
          },
        ]
      : []),
    heading('Daily results'),
    {
      table: {
        headerRows: 1,
        keepWithHeaderRows: 1,
        dontBreakRows: true,
        widths: ['auto', '*', 'auto', 'auto', 'auto', 'auto', 'auto'],
        body: [
          ['Date', 'Availability', 'Scheduled', 'Running', 'Downtime', 'No data', 'Coverage'].map(
            (t) => ({ text: t, bold: true, fillColor: '#edf2f5' }),
          ),
          ...sorted.map((r) => [
            cell(r.periodId),
            cell(
              r.availabilityValid
                ? `${r.availabilityPercent!.toFixed(1)}%`
                : r.status === 'NO_PLANNED_TIME'
                  ? 'Not scheduled'
                  : 'Incomplete data',
              true,
            ),
            cell(duration(r.scheduledSeconds)),
            cell(duration(r.uptimeSeconds)),
            cell(duration(r.downtimeSeconds)),
            cell(duration(r.unknownSeconds)),
            cell(r.coveragePercent === undefined ? '--' : `${r.coveragePercent.toFixed(1)}%`),
          ]),
        ],
      },
      layout: 'lightHorizontalLines',
      fontSize: template.orientation === 'portrait' ? 8 : 9,
    },
    {
      text: 'Availability is withheld when scheduled-time coverage is incomplete. No data is not counted as downtime.',
      style: 'muted',
      margin: [0, 10, 0, 16],
    },
  ];
  if (template.showStates)
    content.push(
      {
        text: 'State durations',
        style: 'section',
        ...(sorted.length > 14 ? { pageBreak: 'before' as const } : {}),
      },
      {
        table: {
          headerRows: 1,
          keepWithHeaderRows: 1,
          dontBreakRows: true,
          widths: ['auto', '*', '*', '*', '*', '*'],
          body: [
            ['Date', 'Running', 'Idle', 'Stopped', 'Setup', 'Fault'].map((t) => ({
              text: t,
              bold: true,
              fillColor: '#edf2f5',
            })),
            ...sorted.map((r) => [
              r.periodId,
              ...(['RUNNING', 'IDLE', 'STOPPED', 'SETUP', 'FAULT'] as const).map((s) =>
                duration(r.stateSeconds[s]),
              ),
            ]),
          ],
        },
        layout: 'lightHorizontalLines',
        fontSize: 9,
        margin: [0, 0, 0, 16],
      },
    );
  if (template.showEvidence) {
    content.push(heading('Calculation evidence'));
    for (const r of sorted)
      content.push({
        unbreakable: true,
        stack: [
          {
            text: `${r.periodId} | Report revision ${r.reportRevision} | ${r.status}`,
            bold: true,
            margin: [0, 6, 0, 3],
          },
          {
            text: `Calendar revision: ${r.calendarRevision}\nPeriod: ${new Date(r.periodStart).toISOString()} to ${new Date(r.periodEnd).toISOString()}\nFinalized: ${new Date(r.finalizedAt).toISOString()}`,
            style: 'muted',
            margin: [0, 0, 0, 8],
          },
        ],
      });
  }
  return {
    pageSize: 'A4',
    pageOrientation: template.orientation,
    pageMargins: [42, 36, 42, 48],
    info: {
      title: template.title,
      author: context.organization,
      subject: `${context.machine} daily availability`,
      creator: context.product,
    },
    defaultStyle: { font: 'Roboto', fontSize: 10, color: '#1e293b' },
    styles: {
      title: { fontSize: 24, bold: true },
      machine: { fontSize: 14, bold: true, margin: [0, 12, 0, 5] },
      organization: { fontSize: 13, bold: true },
      section: { fontSize: 12, bold: true, margin: [0, 8, 0, 10] },
      muted: { fontSize: 8, color: '#526475' },
    },
    content,
    footer: (page, total) => ({
      columns: [
        { text: template.footer, width: '*' },
        {
          text: `${context.preview ? 'SAMPLE | ' : ''}${new Date(context.generatedAt).toISOString().substring(0, 10)} | ${page} / ${total}`,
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
