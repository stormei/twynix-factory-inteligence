import { sampleReport, reportCsv } from './report-data.mjs';
import {
  roles,
  inventory,
  parse,
  route,
  returnTarget,
  reportLink,
  sourceOptions,
} from './model.mjs';
import { draftChanged, moveWidget } from './drafts.mjs';
import { escape as e, button, link } from './ui.js';
import {
  locationDialog,
  viewDialog,
  switchDialog,
  dashboardDialog,
  newDashboardDialog,
  widgetDialog,
} from './dialogs.js';
import { resetZoom, seekReplay, pauseReplay, togglePlayback, closeReplay } from './charts.js';
const $ = (selector) => document.querySelector(selector);
export function createActions(s, ui) {
  const show = (content) => ui.picker(content.title, content.body);
  function click(el) {
    const action = el.dataset.action,
      r = parse(s.hash),
      visible = inventory(s.role, s.data);
    if (action === 'close-picker') ui.closePicker();
    if (action === 'monitor-filter') show(locationDialog(s));
    if (action === 'view-options') show(viewDialog(s));
    if (action === 'choose-location') {
      s.location = el.dataset.value;
      ui.closePicker();
      ui.render();
      $('[data-action="monitor-filter"]')?.focus();
    }
    if (action === 'clear-dashboard-search') {
      s.dashboardSearch = '';
      ui.render();
      $('#dashboard-search')?.focus();
    }
    if (action === 'clear-location' || action === 'reset-filter') {
      s.location = '';
      if (action === 'reset-filter') s.monitorSearch = '';
      ui.render();
      $('#asset-search')?.focus();
    }
    if (action === 'tiles' || action === 'list') {
      s.layout = action;
      ui.closePicker();
      ui.render();
      $('[data-action="view-options"]')?.focus();
    }
    if (action === 'switch-asset') show(switchDialog(s));
    if (action === 'asset-dashboards') show(dashboardDialog(s, r.parts[1]));
    if (action === 'exit-editor')
      ui.go(
        returnTarget(r.query.return, r.parts[0] === 'configure' ? '#/configure' : '#/dashboards'),
      );
    if (action === 'discard-section') {
      s.draft = null;
      ui.render();
      $('[data-draft]')?.focus();
    }
    if (action === 'save-section' || action === 'save-dashboard') ui.save();
    if (action === 'account')
      ui.picker(
        'Account',
        `<div class="account-details"><strong>eivind.stormyr@example.com</strong><span>${roles[s.role].label} · simulated</span></div><div class="picker-list">${roles[s.role].settings ? link('#/settings', 'App settings', 'picker-row') : ''}${button('theme', 'Switch ' + (document.body.classList.contains('dark') ? 'to light' : 'to dark') + ' theme', 'picker-row')}</div>`,
      );
    if (action === 'theme') {
      document.body.classList.toggle('dark');
      ui.closePicker();
      ui.render();
      $('[data-action="account"]')?.focus();
    }
    if (action === 'display') {
      ui.closePicker();
      document.body.classList.add('display-mode');
      $('#display-exit').hidden = false;
      $('#display-exit').focus();
    }
    if (action === 'exit-display') ui.exitDisplay();
    if (action === 'signals') {
      const a = s.data.assets.find((a) => a.id === r.parts[1]);
      ui.picker(
        'Registered measurements',
        `<div class="picker-list">${a.measurements.map((m) => button('choose-signal', `<strong>${e(m.name)}</strong><span>${e(m.unit)}${m.id === (s.signals[a.id] || a.measurements[0].id) ? ' · selected' : ''}</span>`, 'picker-row', `data-signal="${m.id}"`)).join('')}</div>`,
      );
    }
    if (action === 'choose-signal') {
      s.signals[r.parts[1]] = el.dataset.signal;
      ui.closePicker();
      ui.render();
      $('[data-action="signals"]')?.focus();
    }
    if (action === 'replay') {
      const panel = $('#replay-panel');
      panel.hidden = !panel.hidden;
      el.setAttribute('aria-pressed', String(!panel.hidden));
      if (!panel.hidden) {
        seekReplay(panel.querySelector('input').value);
        panel.querySelector('input').focus();
      } else closeReplay();
    }
    if (action === 'play-replay') togglePlayback();
    if (action === 'close-replay') {
      closeReplay();
      $('#replay-panel').hidden = true;
      $('[data-action="replay"]').setAttribute('aria-pressed', 'false');
      $('[data-action="replay"]').focus();
    }
    if (action === 'reset-zoom') resetZoom();
    if (action === 'export')
      ui.picker(
        'Export report',
        `<div class="export-scope"><strong>${e(s.data.assets.find((a) => a.id === r.query.asset)?.name || visible.assets.find((a) => a.state)?.name)}</strong><span>${r.query.type === 'downtime' ? 'Downtime' : 'Availability'} · Last ${r.query.period || 7} completed days</span></div><div class="picker-list">${button('preview-export', 'Download sample CSV', 'picker-row')}${button('print-export', 'Print / Save PDF', 'picker-row')}</div>`,
      );
    if (action === 'preview-export') exportSample(s, ui);
    if (action === 'print-export') {
      ui.closePicker();
      window.print();
    }
    if (action === 'add-widget') show(widgetDialog(s));
    if (action === 'choose-widget') {
      const source = sourceOptions(s.draft, s.data).find((o) => o.key === el.dataset.source);
      s.draft.widgets.push({ ...source, id: 'widget-' + Date.now(), title: source.title });
      ui.closePicker();
      ui.openInspector(s.draft.widgets.length - 1);
    }
    if (action === 'widget-properties') ui.openInspector(Number(el.dataset.widget));
    if (action === 'close-inspector') ui.closeInspector();
    if (action === 'move-left' || action === 'move-right') {
      const target = s.widgetIndex + (action === 'move-left' ? -1 : 1);
      moveWidget(s.draft, s.widgetIndex, target);
      ui.openInspector(target);
    }
    if (action === 'remove-widget') {
      const w = s.draft.widgets[s.widgetIndex];
      ui.picker(
        'Remove widget?',
        `<p>Remove <strong>${e(w.title)}</strong> from this dashboard draft?</p><footer>${button('close-picker', 'Cancel', 'quiet')}${button('confirm-remove', 'Remove widget', 'danger')}</footer>`,
      );
    }
    if (action === 'confirm-remove') {
      s.draft.widgets.splice(s.widgetIndex, 1);
      s.widgetIndex = null;
      ui.closePicker();
      ui.render();
      $('[data-action="add-widget"]')?.focus();
    }
    if (action === 'new-dashboard') show(newDashboardDialog(s));
    if (action === 'create-dashboard') {
      const name = $('#new-name').value.trim(),
        assets = [...document.querySelectorAll('[name="new-source"]:checked')].map(
          (el) => el.value,
        );
      if (!name || !assets.length) return;
      ui.closePicker();
      ui.go(route('/dashboards/new', { name, assets: assets.join(','), return: '#/dashboards' }));
    }
  }
  function input(el) {
    if (el.dataset.draft) {
      s.draft[el.dataset.draft] = el.value;
      ui.updateDraftControls();
    }
    if (el.dataset.widgetField === 'title') {
      s.draft.widgets[s.widgetIndex].title = el.value;
      ui.updateDraftControls();
      const title = document.querySelector(`[data-widget-index="${s.widgetIndex}"] header>span`);
      if (title) title.textContent = el.value;
    }
    if (el.closest('#replay-panel') && el.type === 'range') {
      pauseReplay();
      seekReplay(el.value);
    }
    const fields = {
      'asset-search': 'monitorSearch',
      'dashboard-search': 'dashboardSearch',
      'configuration-search': 'configurationSearch',
    };
    if (fields[el.id]) {
      s[fields[el.id]] = el.value;
      ui.repaintInput(el.id, el.value, el.selectionStart);
    }
    if (['picker-search', 'widget-search'].includes(el.id)) {
      let count = 0;
      document.querySelectorAll('#picker .picker-row[data-name]').forEach((row) => {
        row.hidden = !row.dataset.name.includes(el.value.toLowerCase());
        if (!row.hidden) count++;
      });
      $('#picker-empty').hidden = count > 0;
    }
    if (el.id === 'new-name') updateCreation();
  }
  function change(el) {
    if (el.dataset.draft) {
      s.draft[el.dataset.draft] = el.value;
      ui.updateDraftControls();
    }
    if (el.dataset.widgetField === 'source') {
      const source = sourceOptions(s.draft, s.data).find((o) => o.key === el.value),
        widget = s.draft.widgets[s.widgetIndex],
        title = widget.title;
      delete widget.measurementId;
      Object.assign(widget, source, { title });
      ui.render();
      $('#widget-source')?.focus();
    }
    if (el.name === 'new-source') updateCreation();
    if (el.id.startsWith('report-'))
      ui.go(
        reportLink(
          $('#report-asset').value || parse(s.hash).query.asset,
          $('#report-type').value,
          $('#report-period').value,
        ),
      );
  }
  return { click, input, change };
}
function updateCreation() {
  const name = $('#new-name').value.trim(),
    checked = document.querySelector('[name="new-source"]:checked');
  $('[data-action="create-dashboard"]').disabled = !name || !checked;
  $('#new-error').hidden = !!checked;
  $('#new-error').textContent = checked ? '' : 'Select at least one asset source.';
}
function exportSample(s, ui) {
  const r = parse(s.hash),
    a = s.data.assets.find(
      (a) => a.id === (r.query.asset || inventory(s.role, s.data).assets.find((a) => a.state)?.id),
    );
  const report = sampleReport(a, r.query.type, r.query.period);
  if (!report) return;
  const csv = reportCsv(report);
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  const aTag = document.createElement('a');
  aTag.href = url;
  aTag.download = 'navigation-study-sample-report.csv';
  document.body.append(aTag);
  aTag.click();
  aTag.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  ui.closePicker();
  ui.toast('Sample CSV downloaded');
}
