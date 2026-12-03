'use strict';
const equipment = [
  {
    id: 'm10',
    name: 'M10',
    description: '5-axis machining centre',
    area: 'machining',
    status: 'RUNNING',
    kind: 'running',
    availability: '92.1',
    uptime: '7h 22m',
    downtime: '38m',
    rpm: '8,420',
    temperature: '42.1',
    power: '7.8',
  },
  {
    id: 'm11',
    name: 'M11',
    description: 'Horizontal machining centre',
    area: 'machining',
    status: 'IDLE',
    kind: 'idle',
    availability: '78.0',
    uptime: '6h 14m',
    downtime: '1h 46m',
    rpm: '0',
    temperature: '38.4',
    power: '2.1',
  },
  {
    id: 'm12',
    name: 'M12',
    description: 'Turning centre',
    area: 'machining',
    status: 'STOPPED',
    kind: 'stopped',
    availability: '64.5',
    uptime: '5h 10m',
    downtime: '2h 50m',
    rpm: '0',
    temperature: '35.2',
    power: '0.8',
  },
  {
    id: 'room',
    name: 'Compressor room',
    description: 'Environmental monitoring',
    area: 'utilities',
    temperature: '24.6',
    humidity: '43',
    kind: null,
  },
];
const contexts = {
  site: { name: 'BMo', path: 'Site', type: 'site' },
  machining: { name: 'Machining', path: 'BMo', type: 'area' },
  utilities: { name: 'Utilities', path: 'BMo', type: 'area' },
  ...Object.fromEntries(
    equipment.map((e) => [
      e.id,
      {
        ...e,
        path: `BMo › ${e.area === 'machining' ? 'Machining' : 'Utilities'}`,
        type: 'equipment',
      },
    ]),
  ),
};
const customViews = [
  { context: 'site', id: 'workshop', name: 'Workshop status', scope: 'Site · BMo' },
  { context: 'm11', id: 'maintenance', name: 'Maintenance', scope: 'Equipment · M11' },
  { context: 'm11', id: 'temperature', name: 'Temperatures', scope: 'Equipment · M11' },
];
let state = {
  page: 'operations',
  context: 'site',
  view: 'overview',
  role: 'engineer',
  collapsed: matchMedia('(max-width:760px)').matches,
  editor: null,
  dirty: false,
  reportAsset: 'm11',
  reportPeriod: '7',
  setupTab: 'equipment',
  propertiesTab: 'Properties',
  returnReport: false,
};
let pendingTransition = null,
  dragIndex = null,
  inspector = null;
const overrides = {};
const $ = (s) => document.querySelector(s);
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const engineer = () => state.role === 'engineer';
const allowed = (id) => state.role !== 'operator' || id === 'm11';
const selected = () => contexts[state.context] || contexts.site;
const savedViews = () => customViews.filter((v) => allowed(v.context));
function viewsFor(id) {
  const type = contexts[id].type;
  return [
    { id: 'overview', name: type === 'site' ? 'Shop floor' : 'Overview' },
    ...(type === 'equipment'
      ? [
          { id: 'timeline', name: 'Timeline' },
          { id: 'alarms', name: 'Alarms' },
        ]
      : []),
    ...savedViews().filter((v) => v.context === id),
  ];
}
const currentView = () =>
  viewsFor(state.context).find((v) => v.id === state.view) || viewsFor(state.context)[0];
const badge = (e) => (e.kind ? `<span class="status ${e.kind}">${e.status}</span>` : '');
function transition(fn) {
  if (state.dirty) {
    pendingTransition = fn;
    $('#discard').showModal();
    return;
  }
  fn();
  render();
  window.scrollTo(0, 0);
}
function openContext(id, view = 'overview') {
  if (!allowed(id)) return;
  transition(() => {
    state.page = 'operations';
    state.context = id;
    state.view = view;
    state.editor = null;
    inspector = null;
    if (matchMedia('(max-width:760px)').matches) state.collapsed = true;
  });
}
function toast(text) {
  $('#toast').textContent = text;
  $('#toast').style.display = 'block';
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => ($('#toast').style.display = 'none'), 3500);
}
function row(id, depth = 0, disclosure = false) {
  const c = contexts[id];
  return `<div class="tree-row ${state.context === id ? 'selected' : ''}" style="--depth:${depth}">${disclosure ? `<button class="disclosure" data-toggle="children-${id}" aria-label="Expand or collapse ${esc(c.name)}" aria-expanded="true">▾</button>` : '<span class="spacer"></span>'}<button class="node" data-context="${id}" ${state.context === id ? 'aria-current="true"' : ''}><span class="tree-icon">${c.type === 'site' ? '▦' : c.type === 'area' ? '▱' : '▥'}</span>${esc(c.name)}${c.kind ? `<span class="dot ${c.kind}" title="${c.status}"></span>` : ''}</button></div>`;
}
function renderTree() {
  if (state.role === 'operator') {
    $('#tree').innerHTML = '<div class="tree-section">Assigned equipment</div>' + row('m11');
  } else {
    $('#tree').innerHTML =
      row('site', 0, true) +
      `<div id="children-site">${row('machining', 1, true)}<div id="children-machining">${equipment
        .filter((e) => e.area === 'machining')
        .map((e) => row(e.id, 2))
        .join(
          '',
        )}</div>${row('utilities', 1, true)}<div id="children-utilities">${row('room', 2)}</div></div>`;
  }
  $('#equipment-search').value = '';
}
function shell() {
  document.querySelectorAll('[data-page]').forEach((b) => {
    b.classList.toggle('active', b.dataset.page === state.page);
    b.setAttribute('aria-current', b.dataset.page === state.page ? 'page' : 'false');
  });
  $('#setup-nav').hidden = !engineer();
  $('#account-role').textContent =
    state.role === 'engineer' ? 'Engineer' : state.role === 'manager' ? 'Manager' : 'Operator';
  $('#role').value = state.role;
  $('#navigator').hidden = state.collapsed || state.page !== 'operations' || !!state.editor;
  $('#expand-tree').hidden = !state.collapsed || state.page !== 'operations' || !!state.editor;
}
function viewToolbar() {
  const vs = viewsFor(state.context);
  return `<div class="toolbar"><label class="view-select"><span>View</span><select id="view-select" aria-label="View">${vs.map((v) => `<option value="${v.id}" ${v.id === state.view ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}<option disabled>────────────</option><option value="browse">Browse all views…</option></select></label><span class="spacer"></span>${engineer() && customViews.some((v) => v.id === state.view && v.context === state.context) ? '<button data-action="edit-view" class="text">✎ Edit view</button>' : ''}<span class="period">Today · sample</span></div>`;
}
function heading() {
  const c = selected();
  return `${state.returnReport ? '<button class="text return" data-action="return-report">← Back to report</button>' : ''}<div class="eyebrow">${esc(c.path)}</div><div class="heading"><div class="title-group"><h1>${esc(c.name)}</h1>${badge(c)}</div>${engineer() && c.type === 'equipment' ? '<button data-action="configure">⚙ Configure equipment</button>' : ''}</div>`;
}
function chart(label = 'Spindle speed', unit = 'rev/min', color = 'var(--blue)') {
  return `<section class="panel"><div class="panel-head"><h3>${esc(label)}</h3><span>${esc(unit)} · last hour</span></div><div class="panel-body"><svg class="chart-svg" viewBox="0 0 700 170" preserveAspectRatio="none" role="img" aria-label="Illustrative ${esc(label)} history"><path class="gridline" d="M30 25H680 M30 65H680 M30 105H680 M30 145H680"/><text x="0" y="28">8k</text><text x="0" y="108">2k</text><path d="M30 130L55 130L60 80L85 70L90 120L110 120L115 40L160 45L165 120L190 120L195 65L230 60L235 120L255 120L260 35L300 45L305 125L340 125L345 40L390 45L395 125L435 125L440 60L480 50L485 125L530 125L535 45L575 50L580 125L620 125L625 70L680 65" stroke="${color}" fill="none" stroke-width="2"/><text x="30" y="166">09:00</text><text x="245" y="166">09:20</text><text x="470" y="166">09:40</text><text x="650" y="166">10:00</text></svg></div></section>`;
}
function timeline() {
  const bands = [
    ['running', 12],
    ['idle', 4],
    ['running', 16],
    ['stopped', 6],
    ['running', 18],
    ['idle', 9],
    ['running', 15],
    ['stopped', 5],
    ['running', 10],
    ['idle', 5],
  ];
  return `<section class="panel"><div class="panel-head"><h3>State history</h3><span>08:00–16:00 · sample</span></div><div class="panel-body"><div class="timeline" role="img" aria-label="Illustrative recorded running, idle and stopped intervals">${bands.map(([s, w]) => `<span class="${s}" style="width:${w}%" title="${s}"></span>`).join('')}</div><div class="axis"><span>08:00</span><span>10:00</span><span>12:00</span><span>14:00</span><span>16:00</span></div><div class="legend"><span><i class="dot running"></i>Running</span><span><i class="dot idle"></i>Idle</span><span><i class="dot stopped"></i>Stopped</span></div></div></section>`;
}
function readings(e) {
  return `<div class="readings"><section class="panel reading"><span class="label">Spindle speed</span><strong>${e.rpm} <small>rev/min</small></strong><footer>Last reading 10:24:12 · sample</footer></section><section class="panel reading"><span class="label">Spindle temperature</span><strong>${e.temperature} <small>°C</small></strong><footer>Last reading 10:24:12 · sample</footer></section><section class="panel reading"><span class="label">Power</span><strong>${e.power} <small>kW</small></strong><footer>Last reading 10:24:12 · sample</footer></section></div>`;
}
function availability(e) {
  return `<section class="panel"><div class="panel-head"><h3>Today's availability</h3><span>Elapsed scheduled time · sample</span></div><div class="availability-body"><div><strong>${e.availability}<small style="display:inline;font-size:20px"> %</small></strong></div><div class="breakdown"><div><span>Running</span><b>${e.uptime}</b></div><div><span>Downtime</span><b>${e.downtime}</b></div><div><span>Scheduled</span><b>8h</b></div></div></div><div class="duration-bar" aria-hidden="true"><span class="running" style="width:${e.availability}%"></span><span class="fault" style="width:calc(100% - ${e.availability}%)"></span></div></section>`;
}
function floor() {
  const list = equipment.filter(
    (e) => e.kind && (state.context === 'site' || e.area === state.context),
  );
  return `<div class="section-head"><h2>Equipment</h2><div class="mini-stats"><span><i class="dot running"></i>1 running</span><span><i class="dot idle"></i>1 idle</span><span><i class="dot stopped"></i>1 stopped</span></div></div><div class="grid">${list.map((e) => `<button class="machine" data-context="${e.id}" data-state="${e.kind}"><div class="machine-head"><strong>${e.name}</strong><span class="muted">↗</span></div><div class="machine-value"><strong class="machine-state ${e.kind}-text">${e.status}</strong><div><b>${e.availability}%</b><small>Availability</small></div></div><div class="machine-foot"><span>Machining</span><span>Last reading 10:24 · sample</span></div></button>`).join('')}</div><div class="section-head"><h2>Needs attention</h2><span>Sample events</span></div><section class="panel table-wrap"><table><thead><tr><th>Equipment</th><th>Event</th><th>Recorded</th><th></th></tr></thead><tbody><tr><td>M11</td><td>Spindle temperature warning</td><td>09:42</td><td><button class="text" data-open="m11/alarms">Inspect →</button></td></tr><tr><td>M12</td><td>Stopped during scheduled production</td><td>09:28</td><td><button class="text" data-open="m12/timeline">Inspect →</button></td></tr></tbody></table></section>`;
}
function environmental() {
  return `<div class="readings"><section class="panel reading"><span class="label">Room temperature</span><strong>24.6 <small>°C</small></strong><footer>Last reading 10:24 · sample</footer></section><section class="panel reading"><span class="label">Relative humidity</span><strong>43 <small>%</small></strong><footer>Last reading 10:24 · sample</footer></section></div>${chart('Room temperature', '°C')}`;
}
function alarmList() {
  return `<section class="panel table-wrap"><table><thead><tr><th>Severity</th><th>Alarm</th><th>First detected</th><th>Status</th><th></th></tr></thead><tbody><tr><td><span class="status idle">WARNING</span></td><td>Spindle temperature</td><td>Today, 09:42</td><td>Active · acknowledged</td><td><button class="text" data-action="alarm-evidence">Inspect timeline →</button></td></tr><tr><td><span class="status stopped">INFORMATION</span></td><td>Data connection restored</td><td>Today, 08:17</td><td>Cleared</td><td></td></tr></tbody></table></section>`;
}
function workshop() {
  return `<div class="grid wallboard">${equipment
    .filter((e) => e.kind)
    .map(
      (e) =>
        `<button class="machine" data-context="${e.id}" data-state="${e.kind}"><div class="machine-head"><strong>${e.name}</strong><span>↗</span></div><div class="machine-value"><strong class="machine-state ${e.kind}-text">${e.status}</strong></div><div class="machine-foot"><span>${e.description}</span></div></button>`,
    )
    .join('')}</div>`;
}
function operations() {
  let body;
  const c = selected();
  if (c.type !== 'equipment')
    body =
      state.context === 'utilities'
        ? environmental()
        : state.view === 'workshop'
          ? workshop()
          : floor();
  else if (state.view === 'alarms') body = alarmList();
  else if (state.view === 'timeline')
    body = timeline() + '<div style="height:18px"></div>' + chart();
  else if (state.view === 'temperature')
    body =
      chart('Spindle temperature', '°C') +
      '<div style="height:18px"></div>' +
      chart('Coolant temperature', '°C', '#169c99');
  else if (state.view === 'maintenance')
    body =
      (overrides[state.context + '/' + state.view]
        ? `<div class="readings">${overrides[state.context + '/' + state.view].map((w) => `<section class="panel reading"><span class="label">${esc(w.title)}</span><strong>${esc(w.value)} <small>${esc(w.unit)}</small></strong><footer>Sample reading</footer></section>`).join('')}</div>`
        : readings(c)) + timeline();
  else if (!c.kind) body = environmental();
  else body = availability(c) + '<div style="height:18px"></div>' + readings(c) + timeline();
  return heading() + viewToolbar() + body;
}
function reports() {
  const rows = [
    ['Monday', '82.5%', '6h 36m', '1h 24m'],
    ['Tuesday', '79.2%', '6h 20m', '1h 40m'],
    ['Wednesday', '86.0%', '6h 53m', '1h 7m'],
    ['Thursday', '76.4%', '6h 7m', '1h 53m'],
    ['Friday', '78.0%', '6h 14m', '1h 46m'],
  ];
  return `<div class="eyebrow">Period results</div><div class="heading"><h1>Availability report</h1><button data-action="pdf">Export PDF</button></div><div class="toolbar"><label class="view-select"><span>Equipment</span><select id="report-asset">${equipment
    .filter((e) => e.kind && allowed(e.id))
    .map(
      (e) =>
        `<option value="${e.id}" ${e.id === state.reportAsset ? 'selected' : ''}>${e.name}</option>`,
    )
    .join(
      '',
    )}</select></label><label class="view-select"><span>Period</span><select id="report-period"><option value="7" ${state.reportPeriod === '7' ? 'selected' : ''}>Last 7 days</option><option value="31" ${state.reportPeriod === '31' ? 'selected' : ''}>Last 31 days</option></select></label><span class="spacer"></span><span class="period">Europe/Oslo · sample results</span></div><section class="panel"><div class="panel-head"><h3>Availability by day</h3></div><div class="report-grid" role="img" aria-label="Illustrative daily availability results">${[82, 79, 86, 76, 78, 83, 81].map((v, i) => `<div class="bar-col"><div style="height:${v}%"></div><small>${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i]}</small></div>`).join('')}</div><div style="height:22px"></div><div class="table-wrap"><table><thead><tr><th>Day</th><th>Availability</th><th>Running</th><th>Downtime</th><th></th></tr></thead><tbody>${rows.map((r) => `<tr><td>${r[0]}</td><td><strong>${r[1]}</strong></td><td>${r[2]}</td><td>${r[3]}</td><td><button class="text" data-action="investigate">Investigate →</button></td></tr>`).join('')}</tbody></table></div></section>`;
}
function setup() {
  return `<div class="eyebrow">Engineering</div><div class="heading"><h1>Setup</h1><span class="muted">Engineer workspace</span></div><nav class="setup-tabs" aria-label="Setup sections"><button data-setup="equipment" class="${state.setupTab === 'equipment' ? 'active' : ''}">Equipment</button><button data-setup="views" class="${state.setupTab === 'views' ? 'active' : ''}">Views</button></nav><section class="panel table-wrap"><table><thead><tr><th>${state.setupTab === 'equipment' ? 'Equipment' : 'View'}</th><th>${state.setupTab === 'equipment' ? 'Location' : 'Scope'}</th><th></th><th></th></tr></thead><tbody>${state.setupTab === 'equipment' ? equipment.map((e) => `<tr><td><strong>${e.name}</strong></td><td>${e.area === 'machining' ? 'BMo › Machining' : 'BMo › Utilities'}</td><td><button class="text" data-context="${e.id}">Open</button></td><td><button data-configure="${e.id}">Configure</button></td></tr>`).join('') : customViews.map((v) => `<tr><td><strong>${v.name}</strong></td><td>${v.scope}</td><td><button class="text" data-open="${v.context}/${v.id}">Open</button></td><td><button data-edit-view="${v.context}/${v.id}">Edit view</button></td></tr>`).join('')}</tbody></table></section>`;
}
function beginEdit(type, context = state.context, view = state.view) {
  if (!engineer()) return;
  transition(() => {
    const returnTo = { page: state.page, context: state.context, view: state.view };
    state.context = context;
    state.view = view;
    state.editor = {
      type,
      returnTo,
      widgets: structuredClone(
        overrides[context + '/' + view] || [
          {
            title: 'Spindle speed',
            value: contexts[context].rpm || '0',
            unit: 'rev/min',
            source: 'speed',
          },
          {
            title: 'Temperature',
            value: contexts[context].temperature || '38.4',
            unit: '°C',
            source: 'temperature',
          },
        ],
      ),
    };
    state.propertiesTab = 'Properties';
    state.dirty = false;
    inspector = null;
  });
}
function editing() {
  const c = selected(),
    layout = state.editor.type === 'view';
  return `<div class="eyebrow">${layout ? 'Edit view' : 'Configure equipment'} · ${esc(c.name)}</div><div class="heading"><h1>${layout ? esc(currentView().name) : esc(c.name)}</h1></div><div class="editing-strip"><strong>${layout ? 'View editor' : 'Equipment configuration'}</strong><small>${state.dirty ? 'Unsaved changes' : 'No changes'}</small><span class="spacer"></span><button data-action="cancel-edit">${state.dirty ? 'Cancel' : 'Done'}</button><button class="primary" data-action="save-edit" ${state.dirty ? '' : 'disabled'}>Save changes</button></div>${layout ? layoutEditor() : equipmentEditor()}`;
}
function equipmentEditor() {
  let body;
  if (state.propertiesTab === 'Properties')
    body = `<div class="form-grid"><label class="field">Display name<input data-draft="name" value="${esc(selected().name)}" maxlength="80"></label><label class="field">Equipment type<select data-draft="type"><option>Machine</option><option>Monitoring point</option></select></label><label class="field wide">Description<textarea data-draft="description">${esc(selected().description || '')}</textarea></label><label class="field">Manufacturer<input data-draft="manufacturer" value="DMG MORI"></label><label class="field">Model<input data-draft="model" value="NHX 5000"></label></div>`;
  else if (state.propertiesTab === 'Measurements')
    body = `<table><thead><tr><th>Measurement</th><th>Unit</th><th>Display range</th></tr></thead><tbody>${[
      ['Spindle speed', 'rev/min', '0–12,000'],
      ['Spindle temperature', '°C', '0–100'],
      ['Power', 'kW', '0–20'],
    ]
      .map((r) => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`)
      .join(
        '',
      )}</tbody></table><p class="note" style="padding:12px 24px">Registered measurement metadata supplies units and ranges to every view.</p>`;
  else if (state.propertiesTab === 'Capabilities')
    body = ['State monitoring', 'Availability', 'Camera monitoring']
      .map(
        (c, i) =>
          `<label class="setting-row"><span><strong>${c}</strong><small>${i === 0 ? 'Normalized machine state' : i === 1 ? 'Scheduled-time availability' : 'Registered camera sources'}</small></span><input type="checkbox" data-draft="capability" ${i < 2 ? 'checked' : ''}></label>`,
      )
      .join('');
  else
    body = `<div class="panel-head"><h3>Production schedule</h3><span>Europe/Oslo</span></div><table><thead><tr><th>Days</th><th>Scheduled</th><th>Break</th></tr></thead><tbody><tr><td>Mon–Fri</td><td>08:00–16:30</td><td>12:00–12:30</td></tr></tbody></table>`;
  return `<nav class="property-tabs" aria-label="Equipment configuration sections">${['Properties', 'Measurements', 'Capabilities', 'Calendar'].map((t) => `<button data-property="${t}" class="${state.propertiesTab === t ? 'active' : ''}">${t}</button>`).join('')}</nav><section class="panel">${body}</section>`;
}
function layoutEditor() {
  return `<div class="editor-layout"><aside class="palette"><strong>Widgets</strong>${['Value', 'Gauge', 'Trend'].map((w) => `<button data-widget="${w}">＋ ${w}</button>`).join('')}<p class="note">Sample preview</p></aside><section class="canvas" aria-label="View layout canvas"><div class="canvas-grid">${state.editor.widgets.map((w, i) => `<article class="draft-widget" draggable="true" tabindex="0" aria-label="${esc(w.title)}; use left and right arrows to reorder" data-drag="${i}"><header><span>${esc(w.title)}</span><button class="icon" data-inspect="${i}" aria-label="Configure ${esc(w.title)}">⚙</button></header><strong>${esc(w.value)} <small>${esc(w.unit)}</small></strong><small>Sample reading</small></article>`).join('')}</div></section></div>${inspector !== null ? `<section class="settings-panel" aria-label="Widget properties"><header><h3>Widget properties</h3><button class="icon" data-action="close-inspector" aria-label="Close widget properties">×</button></header><label class="field">Title<input id="widget-title" value="${esc(state.editor.widgets[inspector].title)}"></label><label class="field">Registered measurement<select id="widget-source"><option value="speed" ${state.editor.widgets[inspector].source === 'speed' ? 'selected' : ''}>Spindle speed · rev/min</option><option value="temperature" ${state.editor.widgets[inspector].source === 'temperature' ? 'selected' : ''}>Spindle temperature · °C</option><option value="power" ${state.editor.widgets[inspector].source === 'power' ? 'selected' : ''}>Power · kW</option></select></label><p class="note">Unit and display range come from the equipment measurement.</p></section>` : ''}`;
}
function render() {
  shell();
  renderTree();
  $('#content').innerHTML = state.editor
    ? editing()
    : state.page === 'operations'
      ? operations()
      : state.page === 'reports'
        ? reports()
        : setup();
  document.title = `${state.editor ? 'Editing · ' : ''}${state.page === 'operations' ? selected().name + ' · ' + currentView().name : state.page === 'reports' ? 'Reports' : 'Setup'} — Operations concept`;
}
function finishEdit(save) {
  if (save) {
    const nameField = $('[data-draft="name"]');
    if (nameField && !nameField.value.trim()) {
      nameField.setCustomValidity('Enter a display name.');
      nameField.reportValidity();
      nameField.focus();
      return;
    }
    if (state.editor.type === 'view')
      overrides[state.context + '/' + state.view] = structuredClone(state.editor.widgets);
    else {
      const n = $('[data-draft="name"]');
      const d = $('[data-draft="description"]');
      if (n && n.value.trim()) contexts[state.context].name = n.value.trim();
      if (d) contexts[state.context].description = d.value;
    }
    state.dirty = false;
    toast('Changes saved in this preview only.');
  }
  const destination = state.editor.returnTo;
  transition(() => {
    Object.assign(state, destination);
    state.editor = null;
    state.dirty = false;
    inspector = null;
  });
}
function openCatalog() {
  const dialog = $('#catalog');
  renderCatalog();
  dialog.showModal();
  $('#view-search').value = '';
  $('#view-search').focus();
}
function renderCatalog(q = '') {
  const items = [
    ...(state.role === 'operator'
      ? []
      : [{ context: 'site', id: 'overview', name: 'Shop floor', scope: 'Site · BMo' }]),
    ...equipment
      .filter((e) => allowed(e.id))
      .map((e) => ({
        context: e.id,
        id: 'overview',
        name: e.name + ' overview',
        scope: 'Equipment · ' + e.name,
      })),
    ...savedViews(),
  ];
  $('#catalog-list').innerHTML =
    items
      .filter((v) => (v.name + ' ' + v.scope).toLowerCase().includes(q.toLowerCase()))
      .map(
        (v) =>
          `<button class="catalog-item" data-catalog="${v.context}/${v.id}"><span><strong>${esc(v.name)}</strong><small>${esc(v.scope)}</small></span><span>→</span></button>`,
      )
      .join('') || '<p class="empty">No matching views</p>';
}
document.addEventListener('click', (event) => {
  const b = event.target.closest('button,a[data-action]');
  if (!b) return;
  if (b.matches('[data-close]')) {
    b.closest('dialog').close();
    return;
  }
  if (b.dataset.catalog) {
    const [id, view] = b.dataset.catalog.split('/');
    $('#catalog').close();
    openContext(id, view);
    return;
  }
  if (b.dataset.page) {
    transition(() => {
      state.page = b.dataset.page;
      state.editor = null;
      if (state.page === 'setup' && !engineer()) state.page = 'operations';
    });
    return;
  }
  if (b.dataset.context) {
    openContext(b.dataset.context);
    return;
  }
  if (b.dataset.open) {
    const [id, view] = b.dataset.open.split('/');
    openContext(id, view);
    return;
  }
  if (b.dataset.toggle) {
    const el = document.getElementById(b.dataset.toggle);
    el.hidden = !el.hidden;
    b.setAttribute('aria-expanded', String(!el.hidden));
    b.textContent = el.hidden ? '▸' : '▾';
    return;
  }
  if (b.dataset.configure) {
    beginEdit('equipment', b.dataset.configure);
    return;
  }
  if (b.dataset.editView) {
    const [id, view] = b.dataset.editView.split('/');
    beginEdit('view', id, view);
    return;
  }
  if (b.dataset.setup) {
    state.setupTab = b.dataset.setup;
    render();
    return;
  }
  if (b.dataset.property) {
    transition(() => {
      state.propertiesTab = b.dataset.property;
    });
    return;
  }
  if (b.dataset.widget) {
    state.editor.widgets.push({
      title: b.dataset.widget,
      value: selected().temperature || '38.4',
      unit: '°C',
      source: 'temperature',
    });
    state.dirty = true;
    render();
    return;
  }
  if (b.dataset.inspect !== undefined) {
    inspector = Number(b.dataset.inspect);
    render();
    $('#widget-title').focus();
    return;
  }
  switch (b.dataset.action) {
    case 'home':
      event.preventDefault();
      openContext(state.role === 'operator' ? 'm11' : 'site');
      break;
    case 'collapse':
      state.collapsed = !state.collapsed;
      shell();
      break;
    case 'theme':
      document.body.classList.toggle('dark');
      break;
    case 'reset':
      transition(() => {
        equipment.forEach(
          (e) =>
            (contexts[e.id] = {
              ...e,
              path: `BMo › ${e.area === 'machining' ? 'Machining' : 'Utilities'}`,
              type: 'equipment',
            }),
        );
        Object.keys(overrides).forEach((k) => delete overrides[k]);
        state = {
          ...state,
          page: 'operations',
          context: state.role === 'operator' ? 'm11' : 'site',
          view: 'overview',
          editor: null,
          dirty: false,
          returnReport: false,
        };
      });
      break;
    case 'configure':
      beginEdit('equipment');
      break;
    case 'edit-view':
      beginEdit('view');
      break;
    case 'cancel-edit':
      finishEdit(false);
      break;
    case 'save-edit':
      finishEdit(true);
      break;
    case 'close-inspector':
      inspector = null;
      render();
      break;
    case 'alarm-evidence':
      openContext(state.context, 'timeline');
      break;
    case 'investigate':
      transition(() => {
        state.page = 'operations';
        state.context = state.reportAsset;
        state.view = 'timeline';
        state.returnReport = true;
      });
      break;
    case 'return-report':
      state.returnReport = false;
      state.page = 'reports';
      render();
      break;
    case 'pdf':
      toast('PDF export is a handoff in this navigation prototype.');
      break;
  }
});
document.addEventListener('change', (event) => {
  const t = event.target;
  if (t.id === 'view-select') {
    if (t.value === 'browse') {
      t.value = state.view;
      openCatalog();
    } else openContext(state.context, t.value);
  } else if (t.id === 'role') {
    const role = t.value;
    transition(() => {
      state.role = role;
      state.context = role === 'operator' ? 'm11' : 'site';
      state.view = 'overview';
      state.page = 'operations';
      state.editor = null;
      state.dirty = false;
      state.returnReport = false;
    });
    t.value = state.role;
  } else if (t.id === 'report-asset') {
    state.reportAsset = t.value;
    render();
  } else if (t.id === 'report-period') {
    state.reportPeriod = t.value;
    render();
  } else if (t.id === 'widget-source') {
    const values = {
      speed: [selected().rpm || '0', 'rev/min'],
      temperature: [selected().temperature || '38.4', '°C'],
      power: [selected().power || '2.1', 'kW'],
    };
    const w = state.editor.widgets[inspector];
    w.source = t.value;
    [w.value, w.unit] = values[t.value];
    state.dirty = true;
    render();
  } else if (t.matches('[data-draft]')) {
    state.dirty = true;
    markDirty();
  }
});
function markDirty() {
  const cancel = $('[data-action="cancel-edit"]');
  if (cancel) cancel.textContent = 'Cancel';
  const btn = $('[data-action="save-edit"]');
  if (btn) btn.disabled = false;
  const status = $('.editing-strip small');
  if (status) status.textContent = 'Unsaved changes';
}
document.addEventListener('input', (event) => {
  const t = event.target;
  if (t.id === 'view-search') renderCatalog(t.value);
  else if (t.id === 'equipment-search') {
    document.querySelectorAll('.tree-row').forEach((row) => {
      row.style.display = row.textContent.toLowerCase().includes(t.value.toLowerCase())
        ? ''
        : 'none';
    });
  } else if (t.matches('[data-draft]') || t.id === 'widget-title') {
    state.dirty = true;
    if (t.matches('[data-draft="name"]')) t.setCustomValidity('');
    if (t.id === 'widget-title') state.editor.widgets[inspector].title = t.value;
    markDirty();
  }
});
$('#confirm-discard').addEventListener('click', () => {
  $('#discard').close();
  state.dirty = false;
  const fn = pendingTransition;
  pendingTransition = null;
  if (fn) fn();
  render();
});
document.addEventListener('dragstart', (e) => {
  const w = e.target.closest('[data-drag]');
  if (w) {
    dragIndex = Number(w.dataset.drag);
    e.dataTransfer.setData('text/plain', String(dragIndex));
  }
});
document.addEventListener('dragover', (e) => {
  if (e.target.closest('.canvas')) e.preventDefault();
});
document.addEventListener('drop', (e) => {
  const w = e.target.closest('[data-drag]');
  if (!w || dragIndex === null || !state.editor) return;
  e.preventDefault();
  const target = Number(w.dataset.drag);
  const items = state.editor.widgets;
  const moved = items.splice(dragIndex, 1)[0];
  items.splice(target, 0, moved);
  state.dirty = true;
  dragIndex = null;
  render();
});
document.addEventListener('keydown', (e) => {
  if (
    !e.target.matches('[data-drag]') ||
    !state.editor ||
    !['ArrowLeft', 'ArrowRight'].includes(e.key)
  )
    return;
  const index = Number(e.target.dataset.drag);
  const next = index + (e.key === 'ArrowRight' ? 1 : -1);
  if (next < 0 || next >= state.editor.widgets.length) return;
  e.preventDefault();
  [state.editor.widgets[index], state.editor.widgets[next]] = [
    state.editor.widgets[next],
    state.editor.widgets[index],
  ];
  state.dirty = true;
  render();
  $(`[data-drag="${next}"]`).focus();
});
matchMedia('(max-width:760px)').addEventListener('change', (e) => {
  if (e.matches) {
    state.collapsed = true;
    shell();
  }
});
window.addEventListener('beforeunload', (e) => {
  if (state.dirty) {
    e.preventDefault();
    e.returnValue = '';
  }
});
render();
window.scrollTo(0, 0);
