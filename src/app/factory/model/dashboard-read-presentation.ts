import { siteSummary, type SiteWidget } from './site-dashboards.js';
/** A known empty configured scope is different from a transport that has not returned data. */
export function emptySummaryScope(
  widgets: readonly SiteWidget[],
  allowed: ReadonlySet<string>,
  editing = false,
): boolean {
  return (
    !editing &&
    allowed.size === 0 &&
    widgets.length > 0 &&
    widgets.every((widget) => siteSummary(widget.type))
  );
}
