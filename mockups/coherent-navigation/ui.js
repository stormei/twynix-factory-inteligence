import { route, parse, safeReportReturn } from './model.mjs';
export const escape = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char],
  );
export const link = (href, label, cls = '', extra = '') =>
  `<a href="${escape(href)}" class="${cls}" ${extra}>${label}</a>`;
export const button = (action, label, cls = '', extra = '') =>
  `<button type="button" data-action="${action}" class="${cls}" ${extra}>${label}</button>`;
export const state = (a) =>
  a.state
    ? `<span class="state ${a.state.toLowerCase()}"><span aria-hidden="true">●</span> ${a.state}</span>`
    : '<span class="muted">Measurements only</span>';
export const chevron = '<span aria-hidden="true">⌄</span>';
export const sectionLabels = {
  dashboard: 'Dashboard',
  timeline: 'Timeline',
  trends: 'Trends',
  alarms: 'Alarms',
  notes: 'Notes',
};
export const heading = (title, actions = '', eyebrow = '') =>
  `<header class="page-heading"><div>${eyebrow ? `<div class="eyebrow">${eyebrow}</div>` : ''}<h1>${title}</h1></div><div class="actions">${actions}</div></header>`;
export const search = (id, placeholder, value = '') =>
  `<label class="search"><span aria-hidden="true">⌕</span><input id="${id}" type="search" value="${escape(value)}" placeholder="${placeholder}" aria-label="${placeholder}" autocomplete="off"></label>`;
export function timeline(compact = false, assetId = 'm11', origin = '', data = null) {
  const current =
    data?.assets.find((a) => a.id === assetId)?.state || (assetId === 'm11' ? 'FAULT' : 'RUNNING');
  const bands =
    assetId === 'm11'
      ? [
          ['running', 50],
          ['idle', 12],
          ['running', 26],
          ['fault', 12],
        ]
      : assetId === 'm12'
        ? [
            ['running', 55],
            ['idle', 45],
          ]
        : [
            ['running', 28],
            ['idle', 12],
            ['running', 60],
          ];
  const back = parse(origin || '#/monitor').query.return;
  const investigate = route('/assets/' + assetId, {
    section: 'trends',
    interval: assetId === 'm11' ? '10:14–10:32' : '08:40–09:00',
    ...(safeReportReturn(back) ? { return: back } : {}),
  });
  return `<div class="timeline${compact ? ' compact' : ''}"><div class="timeline-track" aria-label="Sample state history; last recorded state ${current}">${bands.map(([state, width]) => (state === 'fault' ? `<a href="${escape(investigate)}" class="${state}" style="flex:${width}" aria-label="Investigate recorded fault, 10:14 to 10:32"></a>` : `<span class="${state}" style="flex:${width}" title="${state.toUpperCase()}"></span>`)).join('')}</div><div class="time-axis"><span>08:00</span><span>09:00</span><span>10:00</span><span>10:32</span></div></div>`;
}
