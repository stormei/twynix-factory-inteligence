import {
  fixtures,
  roles,
  inventory,
  parse,
  route,
  authorize,
  activeDestination,
  returnTarget,
  sourceOptions,
} from './model.mjs';
import { beginDraft, draftChanged, validateDraft, commitDraft, moveWidget } from './drafts.mjs';
import { escape as e, link, button } from './ui.js';
import { monitor, assetPage } from './monitor-views.js';
import { catalogue, standaloneDashboard, configure, locations, settings } from './work-views.js';
import { reports } from './report-views.js';
import { assetEditor, dashboardEditor } from './editor-views.js';
import { createNavigation } from './navigation.js';
import { mountChart, disposeChart, pauseReplay, seekReplay } from './charts.js';
import { createActions } from './actions.js';
const $ = (selector) => document.querySelector(selector);
const s = {
  role: 'engineer',
  data: fixtures(),
  hash: location.hash.startsWith('#/') ? location.hash : '#/monitor',
  monitorSearch: '',
  dashboardSearch: '',
  configurationSearch: '',
  location: '',
  layout: 'tiles',
  draft: null,
  widgetIndex: null,
  signals: {},
  reportHash: '#/reports',
};
let pending, toastTimer, pickerTrigger, draggedIndex;
const isEditor = (r) =>
  (r.parts[0] === 'configure' && r.parts[1] === 'assets' && r.parts[2]) ||
  (r.parts[0] === 'dashboards' && (r.parts[2] === 'edit' || r.parts[1] === 'new'));
function render({ focus = false } = {}) {
  disposeChart();
  const r = parse(s.hash),
    destination = activeDestination(s.hash),
    edit = isEditor(r),
    allowed = authorize(s.hash, s.role, s.data);
  if (edit && allowed && s.draft?.key !== r.path + '?' + (r.query.section || '')) {
    s.draft = beginDraft(s.hash, s.data);
    s.widgetIndex = null;
  }
  if (!edit) {
    s.draft = null;
    s.widgetIndex = null;
  }
  if (r.parts[0] === 'reports' && allowed && r.query.asset) s.reportHash = s.hash;
  $('#primary').innerHTML = [
    ['monitor', 'Monitor'],
    ['dashboards', 'Dashboards'],
    ['reports', 'Reports'],
  ]
    .map(([id, label]) =>
      link(
        id === 'reports' ? s.reportHash : '#/' + id,
        label,
        'nav-item',
        destination === id ? 'aria-current="page"' : '',
      ),
    )
    .join('');
  $('#utilities').innerHTML =
    (roles[s.role].edit
      ? link(
          '#/configure',
          'Configure',
          'configure-link',
          destination === 'configure' ? 'aria-current="page"' : '',
        )
      : '') +
    button(
      'account',
      `<span class="avatar">ES</span><span class="account-label">${roles[s.role].label}</span><span aria-hidden="true">⌄</span>`,
      'account',
      'aria-label="Account menu"',
    );
  $('#role').value = s.role;
  if (!allowed)
    $('#main').innerHTML =
      `<section class="empty"><h1>Not available for this account</h1><p>Choose from your assigned assets and dashboards.</p>${link('#/monitor', 'Open Monitor', 'primary')}</section>`;
  else if (r.parts[0] === 'monitor') $('#main').innerHTML = monitor(s);
  else if (r.parts[0] === 'assets') $('#main').innerHTML = assetPage(s, r);
  else if (r.parts[0] === 'dashboards')
    $('#main').innerHTML = edit
      ? dashboardEditor(s)
      : r.parts[1]
        ? standaloneDashboard(s, r)
        : catalogue(s);
  else if (r.parts[0] === 'reports') $('#main').innerHTML = reports(s, r);
  else if (r.parts[0] === 'configure')
    $('#main').innerHTML =
      r.parts[1] === 'assets'
        ? assetEditor(s, r)
        : r.parts[1] === 'locations'
          ? locations(s)
          : configure(s);
  else if (r.parts[0] === 'settings') $('#main').innerHTML = settings();
  else
    $('#main').innerHTML =
      `<section class="empty"><h1>Page not found</h1>${link('#/monitor', 'Open Monitor', 'primary')}</section>`;
  if (allowed) mountChart(s, r);
  const title = $('#main h1')?.textContent.trim() || 'Navigation study';
  document.title = title + ' · TwynIX';
  if (focus) $('#main').focus();
}
function protect(action) {
  if (!draftChanged(s.draft)) {
    action();
    return;
  }
  pending = action;
  $('#leave').showModal();
  $('#stay').focus();
}
const navigation = createNavigation({
  current: () => s.hash,
  dirty: () => draftChanged(s.draft),
  confirm: protect,
  changed: (hash) => {
    s.hash = hash;
    s.draft = null;
    s.widgetIndex = null;
    render({ focus: true });
    window.scrollTo(0, 0);
  },
});
function go(hash, options) {
  navigation.go(hash, options);
}
$('#stay').addEventListener('click', () => {
  pending = null;
  $('#leave').close();
  $('#role').value = s.role;
});
$('#discard').addEventListener('click', () => {
  s.draft = null;
  $('#leave').close();
  const action = pending;
  pending = null;
  action?.();
});
$('#leave').addEventListener('cancel', () => {
  pending = null;
  $('#role').value = s.role;
});
function toast(message) {
  clearTimeout(toastTimer);
  $('#toast').textContent = message;
  $('#toast').hidden = false;
  toastTimer = setTimeout(() => ($('#toast').hidden = true), 3000);
}
function picker(title, body) {
  pickerTrigger = document.activeElement;
  $('#picker').innerHTML =
    `<header><h2 id="picker-title">${title}</h2>${button('close-picker', '×', 'icon', 'aria-label="Close dialog"')}</header>${body}`;
  $('#picker').showModal();
  const search = $('#picker input[type="search"]');
  if (search) search.focus();
}
function closePicker() {
  $('#picker').close();
  if (pickerTrigger?.isConnected) pickerTrigger.focus();
}
function repaintInput(id, value, position) {
  render();
  const field = $('#' + id);
  field.value = value;
  field.focus();
  if (position != null) field.setSelectionRange?.(position, position);
}
function updateDraftControls() {
  const dirty = draftChanged(s.draft),
    error = validateDraft(s.draft, s.role, s.data);
  $('#draft-status').textContent = dirty ? 'Unsaved changes' : 'No changes';
  document
    .querySelectorAll('[data-action="save-section"],[data-action="save-dashboard"]')
    .forEach((el) => (el.disabled = !dirty || !!error));
  const discard = $('[data-action="discard-section"]');
  if (discard) discard.disabled = !dirty;
  $('[data-action="exit-editor"]').textContent = dirty ? 'Cancel' : 'Done';
  const errorField = $('#field-error');
  if (errorField) {
    errorField.textContent = error;
    errorField.hidden = !error;
  }
  const name = $('[data-draft="name"]');
  if (name) name.setAttribute('aria-invalid', String(!s.draft.name.trim()));
}
function save() {
  const result = commitDraft(s.data, s.draft, s.role);
  if (!result.ok) {
    toast(result.error);
    return;
  }
  const r = parse(s.hash);
  s.draft = null;
  s.widgetIndex = null;
  if (result.isNew)
    go(route('/dashboards/' + result.id + '/edit', { return: r.query.return || '#/dashboards' }), {
      replace: true,
    });
  else render();
  toast('Saved in preview');
}
function openInspector(index) {
  s.widgetIndex = index;
  render();
  $('#widget-title')?.focus();
}
function closeInspector() {
  const index = s.widgetIndex;
  s.widgetIndex = null;
  render();
  $(`[data-action="widget-properties"][data-widget="${index}"]`)?.focus();
}
function exitDisplay() {
  document.body.classList.remove('display-mode');
  $('#display-exit').hidden = true;
  $('[data-action="view-options"]')?.focus();
}
function reset() {
  s.data = fixtures();
  s.draft = null;
  s.widgetIndex = null;
  s.location = '';
  s.monitorSearch = '';
  s.dashboardSearch = '';
  s.configurationSearch = '';
  s.reportHash = '#/reports';
  s.layout = 'tiles';
  s.role = 'engineer';
  s.signals = {};
  document.body.classList.remove('dark', 'display-mode');
  $('#display-exit').hidden = true;
  go('#/monitor');
  if (s.hash === '#/monitor') render();
  toast('Preview reset');
}
const actions = createActions(s, {
  render,
  go,
  protect,
  picker,
  closePicker,
  toast,
  updateDraftControls,
  save,
  openInspector,
  closeInspector,
  exitDisplay,
  repaintInput,
  reset,
});
document.addEventListener('click', (event) => {
  if (event.target.closest('a[href="#main"]')) {
    event.preventDefault();
    $('#main').focus();
    return;
  }
  const a = event.target.closest('a[href^="#/"]');
  if (a && !event.ctrlKey && !event.metaKey) {
    event.preventDefault();
    if (a.closest('dialog')) closePicker();
    go(a.getAttribute('href'));
    return;
  }
  const el = event.target.closest('[data-action]');
  if (el) actions.click(el);
});
document.addEventListener('input', (event) => actions.input(event.target));
document.addEventListener('change', (event) => actions.change(event.target));
$('#role').addEventListener('change', (event) => {
  const next = event.target.value;
  protect(() => {
    s.role = next;
    s.location = '';
    s.monitorSearch = '';
    s.reportHash = '#/reports';
    s.draft = null;
    go('#/monitor');
    if (s.hash === '#/monitor') render();
  });
});
$('#reset').addEventListener('click', () => protect(reset));
document.addEventListener('keydown', (event) => {
  const search = event.target.closest('input[type="search"]');
  if (event.key === 'Escape' && search?.value) {
    event.preventDefault();
    event.stopPropagation();
    search.value = '';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    return;
  }
  if (event.key === 'Escape' && !document.querySelector('dialog[open]')) {
    if (s.widgetIndex != null) closeInspector();
    else if (document.body.classList.contains('display-mode')) exitDisplay();
  }
});
document.addEventListener('dragstart', (event) => {
  const item = event.target.closest('[data-widget-index]');
  if (!item || event.target.closest('button,input,select')) {
    if (item) event.preventDefault();
    return;
  }
  draggedIndex = Number(item.dataset.widgetIndex);
  event.dataTransfer.setData('text/plain', String(draggedIndex));
  event.dataTransfer.effectAllowed = 'move';
});
document.addEventListener('dragover', (event) => {
  if (draggedIndex != null && event.target.closest('[data-widget-index]')) event.preventDefault();
});
document.addEventListener('drop', (event) => {
  const item = event.target.closest('[data-widget-index]');
  if (!item || draggedIndex == null) return;
  event.preventDefault();
  const target = Number(item.dataset.widgetIndex);
  moveWidget(s.draft, draggedIndex, target);
  s.widgetIndex = target;
  draggedIndex = null;
  render();
});
document.addEventListener('dragend', () => (draggedIndex = null));
render();
