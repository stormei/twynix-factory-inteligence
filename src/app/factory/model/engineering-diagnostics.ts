import { availabilityPresentation, type AvailabilityReading } from './availability-report.js';
export interface DiagnosticCheck {
  id: string;
  label: string;
  status: 'ok' | 'attention' | 'unavailable' | 'not-configured';
  detail: string;
}
export function readingDiagnostic(
  label: string,
  point: { timestamp: number; value: unknown } | null,
  now: number,
): DiagnosticCheck {
  if (!point) return { id: 'reading', label, status: 'attention', detail: 'No source reading' };
  const age = now - point.timestamp;
  return {
    id: 'reading',
    label,
    status: age < -60000 || age > 300000 ? 'attention' : 'ok',
    detail:
      age < -60000
        ? 'Source timestamp is in the future'
        : age > 300000
          ? 'Last reading is older than five minutes'
          : 'Recent source reading',
  };
}
export function availabilityDiagnostic(
  reading: AvailabilityReading | null,
  now: number,
): DiagnosticCheck {
  const result = availabilityPresentation(reading, now);
  return {
    id: 'availability',
    label: 'Current availability',
    status: result.percentage !== null ? 'ok' : 'attention',
    detail: result.label,
  };
}
export function failedDiagnostic(label: string, error: unknown): DiagnosticCheck {
  return {
    id: label,
    label,
    status: 'unavailable',
    detail: error instanceof Error ? error.message : 'Could not verify',
  };
}
