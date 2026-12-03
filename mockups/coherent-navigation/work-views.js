import {
  roles,
  route,
  inventory,
  editorLink,
  reportLink,
  investigationLink,
  returnTarget,
} from './model.mjs';
import { escape as e, link, button, heading, search } from './ui.js';
import { dashboardBody } from './monitor-views.js';
export function catalogue(s) {
  const visible = inventory(s.role, s.data).dashboards.filter((d) =>
    [d.name, ...d.assets.map((id) => s.data.assets.find((a) => a.id === id).name)]
      .join(' ')
      .toLowerCase()
      .includes(s.dashboardSearch.toLowerCase()),
  );
  return `${heading('Dashboards', roles[s.role].edit ? button('new-dashboard', 'New dashboard', 'primary') : '')}
  <div class="list-toolbar">${search('dashboard-search', 'Find a dashboard or asset', s.dashboardSearch)}<span class="muted">${visible.length} dashboards</span></div>
  <div class="table-scroll"><table><thead><tr><th>Dashboard</th><th>Sources</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${visible.map((d) => dashboardRow(s, d)).join('')}</tbody></table>${visible.length ? '' : `<section class="empty"><h2>No matching dashboards</h2>${button('clear-dashboard-search', 'Clear search', 'quiet')}</section>`}</div>`;
}
function dashboardRow(s, d) {
  const sources = d.assets.map((id) => s.data.assets.find((a) => a.id === id).name);
  return `<tr><td>${link(route('/dashboards/' + d.id), e(d.name), 'row-title')}<small>${e(d.description)}</small></td><td title="${e(sources.join(', '))}">${e(sources.length === 1 ? sources[0] : sources.length + ' assets')}</td><td class="row-actions">${link(route('/dashboards/' + d.id), 'Open', 'text-button')}${roles[s.role].edit ? link(editorLink('dashboard', d.id, s.hash), 'Edit', 'text-button') : ''}</td></tr>`;
}
export function standaloneDashboard(s, r) {
  const d = s.data.dashboards.find((d) => d.id === r.parts[1]);
  return `<div class="breadcrumb">${r.query.return ? link(returnTarget(r.query.return), '← Back to asset') : link('#/dashboards', '← Dashboards')}</div>${dashboardBody(s, d)}`;
}
export function configure(s) {
  return `${heading('Configure', roles[s.role].settings ? link('#/configure/locations', 'Sites & areas', 'quiet') : '')}
 <div class="list-toolbar">${search('configuration-search', 'Find an asset to configure', s.configurationSearch)}<span class="muted">Asset properties and capabilities</span></div>
 <div class="table-scroll"><table><thead><tr><th>Asset</th><th>Type</th><th>Location</th><th></th></tr></thead><tbody id="configuration-results">${inventory(
   s.role,
   s.data,
 )
   .assets.filter((a) => a.name.toLowerCase().includes(s.configurationSearch.toLowerCase()))
   .map(
     (a) =>
       `<tr data-name="${e(a.name.toLowerCase())}"><td>${link(editorLink('asset', a.id, s.hash), e(a.name), 'row-title')}</td><td>${e(a.type)}</td><td>${e(a.location)}</td><td>${link(editorLink('asset', a.id, s.hash), 'Configure →')}</td></tr>`,
   )
   .join('')}</tbody></table></div>`;
}
export function locations(s) {
  return `<div class="breadcrumb">${link('#/configure', 'Configure')}<span>/</span><span>Sites & areas</span></div>${heading('Sites & areas')}
 <section class="surface"><header class="content-heading"><h2>Brunvoll</h2><span class="muted">Site</span></header><div class="location-row"><span>↳ Machining</span><span>Production · 3 assets</span></div><div class="location-row"><span>↳ Utilities</span><span>Utilities · 1 asset</span></div></section>`;
}
export function settings() {
  return `${heading('App settings')}<section class="surface settings-sample"><h2>Connection & branding</h2><p>This administrator-only destination is separate from asset configuration.</p><dl><dt>Connection</dt><dd>Existing TwynIX proxy</dd><dt>Branding</dt><dd>Brunvoll · Factory intelligence</dd><dt>Access</dt><dd>Existing native permissions and viewer assignments</dd></dl></section>`;
}
