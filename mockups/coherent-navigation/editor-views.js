import { roles, inventory, route, sourceOptions, widgetReading } from './model.mjs';
import { draftChanged, validateDraft } from './drafts.mjs';
import { escape as e, link, button, chevron } from './ui.js';
import { widgetCard } from './monitor-views.js';
export function assetEditor(s, r) {
  const a = s.data.assets.find((a) => a.id === r.parts[2]),
    d = s.draft,
    dirty = draftChanged(d);
  const section = r.query.section || 'details';
  const sections = [
    ['details', 'Details'],
    ['measurements', 'Measurements'],
    ...(a.state
      ? [
          ['state', 'State monitoring'],
          ['calendar', 'Production calendar'],
        ]
      : []),
    ['dashboard', 'Opening dashboard'],
  ];
  return `<div class="editor-heading"><div><span class="eyebrow">Configure asset</span><h1>${e(a.name)}</h1></div>${button('exit-editor', dirty ? 'Cancel' : 'Done', 'quiet')}</div>
  <div class="editor-workspace"><nav class="property-nav" aria-label="Asset configuration">${sections.map(([id, label]) => link(route('/configure/assets/' + a.id, { section: id, return: r.query.return || '#/configure' }), label, '', section === id ? 'aria-current="page"' : '')).join('')}</nav>
  <section class="editor-form"><header class="content-heading"><h2>${sections.find(([id]) => id === section)?.[1] || 'Details'}</h2></header>
  ${
    section === 'details'
      ? `<label>Asset name<input data-draft="name" value="${e(d.name)}" required maxlength="100" aria-describedby="field-error"></label><label>Equipment type<input value="${e(a.type)}" readonly></label><label>Description<textarea data-draft="description" rows="3">${e(d.description)}</textarea></label>`
      : section === 'measurements'
        ? `<div class="measurement-layout"><div><label>Measurement name<input data-draft="measurement" value="${e(d.measurement)}" required aria-describedby="field-error"></label><label>Unit<input value="${e(a.unit)}" readonly></label><div class="source-box"><span>Registered source</span><strong>${e(a.measurement)}</strong><span>${e(a.type)}</span></div></div><aside class="measurement-preview"><span>Current reading</span><strong>${e(a.value)} <small>${e(a.unit)}</small></strong><span>Updated 10:32 · sample</span></aside></div>`
        : section === 'dashboard'
          ? openingDashboard(s, d)
          : section === 'state'
            ? `<div class="read-only-notice">State mapping · saved configuration preview</div><table><thead><tr><th>Source value</th><th>Machine state</th></tr></thead><tbody>${['RUNNING', 'IDLE', 'STOPPED', 'SETUP', 'FAULT'].map((st, i) => `<tr><td>${i + 1}</td><td>${st}</td></tr>`).join('')}</tbody></table>`
            : `<div class="read-only-notice">Production calendar · saved configuration preview</div><div class="schedule"><strong>Weekly schedule</strong><span>Monday–Friday</span><span>08:00–16:00 · 30 min break</span></div>`
  }
  <p id="field-error" class="field-error" role="alert" hidden></p><footer class="save-bar"><span id="draft-status">${dirty ? 'Unsaved changes' : 'No changes'}</span>${button('discard-section', 'Discard', 'quiet', dirty ? '' : 'disabled')}${button('save-section', 'Save changes', 'primary', dirty && !validateDraft(d, s.role, s.data) ? '' : 'disabled')}</footer></section></div>`;
}
function openingDashboard(s, d) {
  const chosen = inventory(s.role, s.data).dashboards.find((x) => x.id === d.dashboard);
  return `<label>Open when this asset is selected<select data-draft="dashboard"><option value="" ${!d.dashboard ? 'selected' : ''}>None</option>${inventory(
    s.role,
    s.data,
  )
    .dashboards.map(
      (x) =>
        `<option value="${x.id}" ${x.id === d.dashboard ? 'selected' : ''}>${e(x.name)}</option>`,
    )
    .join('')}</select></label>
  ${chosen ? `<div class="dashboard-choice"><strong>${e(chosen.name)}</strong><span>Sources: ${chosen.assets.map((id) => e(s.data.assets.find((a) => a.id === id).name)).join(' · ')}</span>${link(route('/dashboards/' + chosen.id), 'Open dashboard →')}</div>` : '<p class="field-help">No dashboard will open until one is selected.</p>'}`;
}
export function dashboardEditor(s) {
  const d = s.draft,
    dirty = draftChanged(d);
  return `<div class="dashboard-editor"><header class="dashboard-commandbar"><div class="dashboard-name"><span class="eyebrow">${d.isNew ? 'New dashboard' : 'Edit dashboard'}</span><h1><label><span class="sr-only">Dashboard name</span><input data-draft="name" value="${e(d.name)}" required maxlength="100" aria-describedby="field-error"></label></h1></div><div class="actions"><span id="draft-status">${dirty ? 'Unsaved changes' : 'No changes'}</span>${button('exit-editor', dirty ? 'Cancel' : 'Done', 'quiet')}${button('save-dashboard', 'Save dashboard', 'primary', dirty && !validateDraft(d, s.role, s.data) ? '' : 'disabled')}</div></header>
  <div class="canvas-toolbar">${button('add-widget', '＋ Add widget', 'quiet')}<span class="muted">${d.assets.map((id) => e(s.data.assets.find((a) => a.id === id).name)).join(' · ')}</span><span class="canvas-sample">Sample data</span></div>
  <p id="field-error" class="field-error" role="alert" hidden></p>
  <div class="canvas-preview"><div class="readings dashboard-widgets editable-widgets">${d.widgets.map((w, i) => widgetCard(w, s.data, true, i)).join('') || `<div class="empty"><h2>Add your first widget</h2>${button('add-widget', 'Add widget', 'primary')}</div>`}</div></div>
  ${s.widgetIndex != null && d.widgets[s.widgetIndex] ? widgetInspector(s) : ''}</div>`;
}
function widgetInspector(s) {
  const i = s.widgetIndex,
    w = s.draft.widgets[i],
    sources = sourceOptions(s.draft, s.data);
  const key = w.assetId + ':' + (w.kind === 'measurement' ? w.measurementId : w.kind);
  return `<aside class="widget-inspector" aria-label="Widget properties"><header><h2>Widget properties</h2>${button('close-inspector', '×', 'icon', 'aria-label="Close widget properties"')}</header><label>Title<input id="widget-title" data-widget-field="title" value="${e(w.title)}" required></label><label>Source<select id="widget-source" data-widget-field="source">${sources.map((o) => `<option value="${e(o.key)}" ${key === o.key ? 'selected' : ''}>${e(s.data.assets.find((a) => a.id === o.assetId).name)} · ${e(o.title)}</option>`).join('')}</select></label><dl class="inherited-meta"><dt>Unit</dt><dd>${e(widgetReading(w, s.data).unit || '—')}</dd><dt>Display</dt><dd>Inherited from measurement</dd></dl><div class="inspector-order"><span>Position ${i + 1} of ${s.draft.widgets.length}</span><div>${button('move-left', '←', 'icon', `aria-label="Move widget earlier" ${i === 0 ? 'disabled' : ''}`)}${button('move-right', '→', 'icon', `aria-label="Move widget later" ${i === s.draft.widgets.length - 1 ? 'disabled' : ''}`)}</div></div><footer>${button('remove-widget', 'Remove widget', 'text-button danger-text')}</footer></aside>`;
}
