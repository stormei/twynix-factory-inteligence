export interface ReportTemplate {
  version: 1;
  title: string;
  subtitle: string;
  accent: string;
  orientation: 'portrait' | 'landscape';
  showLogo: boolean;
  showStates: boolean;
  showEvidence: boolean;
  footer: string;
}
export const DEFAULT_REPORT_TEMPLATE: ReportTemplate = {
  version: 1,
  title: 'Daily availability report',
  subtitle: '',
  accent: '#116c73',
  orientation: 'landscape',
  showLogo: true,
  showStates: true,
  showEvidence: false,
  footer: 'Finalized machine availability',
};
export function validateReportTemplate(raw: unknown): ReportTemplate {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw))
    throw new Error('Invalid report template.');
  const r = raw as Record<string, unknown>;
  if (
    r['version'] !== 1 ||
    !['portrait', 'landscape'].includes(String(r['orientation'])) ||
    typeof r['accent'] !== 'string' ||
    !/^#[0-9a-f]{6}$/i.test(r['accent']) ||
    ['showLogo', 'showStates', 'showEvidence'].some((k) => typeof r[k] !== 'boolean')
  )
    throw new Error('Invalid report template settings.');
  const text = (key: string, limit: number, required = false) => {
    const value = r[key];
    if (
      typeof value !== 'string' ||
      value.trim().length > limit ||
      (required && !value.trim()) ||
      /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(value)
    )
      throw new Error(`Check the report ${key}.`);
    return value.trim();
  };
  return {
    version: 1,
    title: text('title', 80, true),
    subtitle: text('subtitle', 140),
    footer: text('footer', 160),
    accent: r['accent'],
    orientation: r['orientation'] as ReportTemplate['orientation'],
    showLogo: r['showLogo'] as boolean,
    showStates: r['showStates'] as boolean,
    showEvidence: r['showEvidence'] as boolean,
  };
}
