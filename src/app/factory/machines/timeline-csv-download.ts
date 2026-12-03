import { trendCsv } from '../model/trend-investigation';
import type { TimelineMeasurementLane } from './synchronized-timeline-chart';

export function timelineCsvDownload(
  link: HTMLAnchorElement,
  lanes: TimelineMeasurementLane[],
  range: { start: number; end: number },
  symbol: (unit: string | undefined) => string,
  previousUrl: string,
): string {
  const csv = trendCsv(
    lanes.map((lane) => ({
      name: lane.signal.name,
      unit: symbol(lane.signal.quantity?.unit),
      samples: lane.samples,
      limited: lane.limited,
    })),
    range.start,
    range.end,
  );
  if (previousUrl) URL.revokeObjectURL(previousUrl);
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  // Keep a real, mounted download link alive until the next export or view destruction.
  // Its native default click action saves the exact frozen viewport capture.
  link.href = url;
  link.download =
    'asset-trends-' + new Date(range.start).toISOString().replaceAll(':', '-') + '.csv';
  return url;
}
