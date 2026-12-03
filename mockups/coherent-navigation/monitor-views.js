import {
  roles,
  route,
  assetLink,
  assetSectionLink,
  editorLink,
  inventory,
  dashboardForAsset,
  sectionsFor,
  safeReportReturn,
  returnTarget,
  widgetReading,
} from './model.mjs';
import {
  escape as e,
  link,
  button,
  state,
  chevron,
  heading,
  search,
  sectionLabels,
  timeline,
} from './ui.js';
export function monitor(s) {
  const assets = inventory(s.role, s.data).assets;
  const matching = assets.filter(
    (a) =>
      (!s.location || a.location === s.location) &&
      a.name.toLowerCase().includes(s.monitorSearch.toLowerCase()),
  );
  return `<header class="workspace-heading"><div class="title-group"><h1>Monitor</h1><span class="result-count">${matching.length} assets</span></div><div class="workspace-tools">${search('asset-search', 'Find an asset', s.monitorSearch)}${button('monitor-filter', 'Location ' + chevron, 'quiet', `aria-label="Filter assets by location${s.location ? ': ' + e(s.location) : ''}"`)}${button('view-options', 'View ' + chevron, 'quiet', 'aria-haspopup="dialog"')}</div></header>
  ${s.location ? `<div class="filter-context">${button('clear-location', e(s.location) + ' <span aria-hidden="true">×</span>', 'filter-chip', 'aria-label="Clear location filter"')}</div>` : ''}
  <div id="asset-results" class="${s.layout === 'tiles' ? 'asset-grid' : 'asset-table'}">${matching.length ? matching.map((a) => assetTile(a, s.layout)).join('') : `<section class="empty"><h2>No assets match your search</h2>${button('reset-filter', 'Clear filters', 'quiet')}</section>`}</div>`;
}
export function assetTile(a, layout) {
  if (layout === 'list')
    return link(
      assetLink(a.id),
      `<strong>${e(a.name)}</strong>${state(a)}<span>${e(a.location)}</span><span aria-label="Availability">${a.availability || '—'}</span><span aria-hidden="true">→</span>`,
      'asset-row',
    );
  return link(
    assetLink(a.id),
    `<header><strong>${e(a.name)}</strong><span aria-hidden="true">→</span></header><div class="tile-body">${a.state ? `<span class="tile-state">${e(a.state)}</span>` : `<span class="tile-state neutral-title">${e(a.value)} <small>${e(a.unit)}</small></span><span>${e(a.measurement)}</span>`}</div><footer><span>${a.availability ? `Availability <b>${a.availability}</b>` : e(a.type)}</span><span>Updated 10:32</span></footer>`,
    'asset-tile ' + (a.state.toLowerCase() || 'neutral'),
  );
}
export function assetPage(s, r) {
  const a = s.data.assets.find((a) => a.id === r.parts[1]),
    sections = sectionsFor(a);
  const section = sections.includes(r.query.section) ? r.query.section : 'dashboard';
  const d = dashboardForAsset(s.hash, s.role, s.data);
  const hasState =
    section === 'dashboard' && d?.widgets.some((w) => w.kind === 'state' && w.assetId === a.id);
  const title =
    inventory(s.role, s.data).assets.length > 1
      ? button('switch-asset', `${e(a.name)} ${chevron}`, 'asset-title', 'aria-haspopup="dialog"')
      : e(a.name);
  return `<div class="breadcrumb">${safeReportReturn(r.query.return) ? link(returnTarget(r.query.return), '← Back to report') : link('#/monitor', '← Monitor')}</div>
  ${heading(title, roles[s.role].edit ? link(editorLink('asset', a.id, s.hash), 'Configure asset', 'quiet') : '')}
  <div class="asset-context">${!hasState ? state(a) : ''}<span>${e(a.type)}</span><span>${e(a.location)}</span><span>Updated 10:32</span></div>
  <nav class="section-nav" aria-label="Asset sections">${sections.map((key) => link(assetSectionLink(s.hash, key), sectionLabels[key], '', key === section ? 'aria-current="page"' : '')).join('')}</nav>
  ${section === 'dashboard' ? assetDashboard(s, a, d, r) : section === 'timeline' ? timelinePage(a, s.hash) : section === 'trends' ? trendsPage(s, a, r) : section === 'alarms' ? alarmsPage(a, s.hash) : notesPage()}`;
}
function assetDashboard(s, a, d, r) {
  if (!d)
    return `<section class="empty"><div class="empty-symbol" aria-hidden="true">▦</div><h2>${r.query.dashboard ? 'Dashboard unavailable' : 'Choose an opening dashboard'}</h2><p>${r.query.dashboard ? 'This dashboard is not available for this account.' : 'No dashboard has been selected for this asset.'}</p>${r.query.dashboard ? link(assetLink(a.id), 'Open asset dashboard', 'quiet') : roles[s.role].edit ? link(route('/configure/assets/' + a.id, { section: 'dashboard', return: s.hash }), 'Choose dashboard', 'primary') : '<p>Your administrator can select an available dashboard.</p>'}</section>`;
  return dashboardBody(s, d, a);
}
export function dashboardBody(s, d, asset = null) {
  const related = asset
    ? inventory(s.role, s.data).dashboards.filter(
        (d) => d.assets.includes(asset.id) || d.id === asset.dashboard,
      )
    : [];
  const title =
    asset && related.length > 1
      ? button(
          'asset-dashboards',
          `${e(d.name)} ${chevron}`,
          'dashboard-title',
          'aria-label="Choose dashboard" aria-haspopup="dialog"',
        )
      : e(d.name);
  const tag = asset ? 'h2' : 'h1';
  return `<section class="dashboard-reader"><header class="content-heading"><div><${tag}>${title}</${tag}>${d.assets.length > 1 || (asset && !d.assets.includes(asset.id)) ? `<span class="source-context">Sources: ${d.assets.map((id) => e(s.data.assets.find((a) => a.id === id).name)).join(' · ')}</span>` : ''}</div><div class="actions">${roles[s.role].edit ? link(editorLink('dashboard', d.id, s.hash), 'Edit dashboard', 'quiet') : ''}</div></header>
  <div class="readings dashboard-widgets">${d.widgets.map((w) => widgetCard(w, s.data, false, 0, d.assets.length > 1)).join('')}</div>${d.assets.length === 1 && s.data.assets.find((a) => a.id === d.assets[0]).state ? `<section class="flat-section"><header class="content-heading"><h3>State history</h3>${link(asset && asset.id === d.assets[0] ? assetSectionLink(s.hash, 'timeline') : assetLink(d.assets[0], 'timeline'), 'Open timeline →', 'text-button')}</header>${timeline(true, d.assets[0], s.hash, s.data)}</section>` : ''}</section>`;
}
export function widgetCard(w, data, editing = false, index = 0, showSource = false) {
  const reading = widgetReading(w, data);
  return `<article class="reading ${w.kind === 'state' ? 'state-reading ' + reading.state?.toLowerCase() : ''}" ${editing ? `draggable="true" data-widget-index="${index}" tabindex="0" aria-label="${e(w.title)} widget, position ${index + 1}. Use properties to reorder."` : ''}>
  <header><span>${e(w.title)}${(showSource || editing) && w.title !== data.assets.find((a) => a.id === w.assetId)?.name ? `<small>${e(data.assets.find((a) => a.id === w.assetId)?.name)}</small>` : ''}</span>${editing ? button('widget-properties', '⚙', 'icon', `aria-label="Configure ${e(w.title)} widget" data-widget="${index}"`) : ''}</header>
  <strong>${e(reading.value)}${reading.unit ? ` <small>${e(reading.unit)}</small>` : ''}</strong><small>${e(reading.detail || 'Updated 10:32')}</small></article>`;
}
function timelinePage(a, origin) {
  return `<section class="surface"><header class="content-heading"><h2>State timeline</h2><span class="muted">Today · 08:00–10:32</span></header>${timeline(false, a.id, origin)}</section>`;
}
function trendsPage(s, a, r) {
  const measurement = a.measurements.find((m) => m.id === s.signals[a.id]) || a.measurements[0];
  return `<section class="surface trends-workspace"><header class="content-heading"><h2>${r.query.interval ? 'Stop investigation' : 'Measurement trends'}</h2><div class="actions"><span class="range-label">${r.query.interval ? '30 Nov · ' + e(r.query.interval) : 'Today · 08:00–10:32'}</span>${button('signals', e(measurement.name) + ' ' + chevron, 'quiet')}${button('replay', 'Replay', 'quiet', 'aria-pressed="false"')}</div></header>
  <div id="replay-panel" hidden class="replay"><button data-action="play-replay" aria-label="Play sample replay">▶</button><input type="range" min="0" max="100" value="62" aria-label="Replay position"><output>09:34</output><span id="replay-reading">${e(measurement.value)} ${e(measurement.unit)}</span>${button('close-replay', '×', 'icon', 'aria-label="Close replay"')}</div>
  <div id="trend-chart" role="img" aria-label="Sample ${e(measurement.name)} trend in ${e(measurement.unit)}. Drag to zoom; use Reset zoom to restore the range."></div>
  <div class="chart-caption"><span><i class="signal-dot"></i>${e(measurement.name)} · ${e(measurement.unit)}</span>${button('reset-zoom', 'Reset zoom', 'text-button')}<span class="muted">Europe/Oslo</span></div>
  ${a.state ? timeline(true, a.id, s.hash, s.data) : ''}</section>
  ${a.id === 'm11' ? `<section class="flat-section"><h3>Recorded events</h3><div class="event-row"><span class="event-dot"></span><time>10:14</time><strong>Drive fault</strong><span class="muted">Recorded alarm</span>${link(assetSectionLink(s.hash, 'alarms'), 'View alarm →')}</div></section>` : ''}`;
}
function alarmsPage(a, origin) {
  return `<section class="surface"><header class="content-heading"><h2>Alarms</h2><span class="muted">${a.id === 'm11' ? '1 active' : 'No active alarms'}</span></header>${a.id === 'm11' ? `<div class="event-row"><span class="event-dot"></span><time>10:14</time><strong>Drive fault</strong><span>Active</span>${link(route('/assets/' + a.id, { ...parseOrigin(origin), section: 'trends', interval: '10:14–10:32' }), 'Investigate →')}</div>` : '<div class="empty compact-empty"><h2>No active alarms</h2></div>'}</section>`;
}
function parseOrigin(origin) {
  const q = new URLSearchParams(origin.split('?')[1]);
  return safeReportReturn(q.get('return')) ? { return: q.get('return') } : {};
}
function notesPage() {
  return `<section class="surface"><header class="content-heading"><h2>Notes & handover</h2></header><article class="note"><div class="note-meta"><strong>Morning shift handover</strong><small>08:05 · Maintenance</small></div><p>Inspect coolant level before the next setup.</p></article></section>`;
}
