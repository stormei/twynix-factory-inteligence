import { inventory, sourceOptions, chooseAssetDashboard, switchAsset, route } from './model.mjs';
import { escape as e, button, link, search } from './ui.js';
export function locationDialog(s) {
  return {
    title: 'Location',
    body: `<div class="picker-list">${['', ...new Set(inventory(s.role, s.data).assets.map((a) => a.location))].map((l) => button('choose-location', `<span>${e(l || 'All locations')}</span><span>${s.location === l ? '✓' : ''}</span>`, 'picker-row', `data-value="${e(l)}"`)).join('')}</div>`,
  };
}
export function viewDialog(s) {
  return {
    title: 'Monitor view',
    body: `<div class="picker-list">${['tiles', 'list'].map((v) => button(v, `<span>${v === 'tiles' ? 'Asset tiles' : 'Asset list'}</span><span>${s.layout === v ? '✓' : ''}</span>`, 'picker-row')).join('')}${button('display', 'Display mode', 'picker-row')}</div>`,
  };
}
export function switchDialog(s) {
  const id = s.hash.split('/')[2]?.split('?')[0];
  return {
    title: 'Switch asset',
    body:
      search('picker-search', 'Find an asset') +
      `<div class="picker-list">${inventory(s.role, s.data)
        .assets.map((a) =>
          link(
            switchAsset(s.hash, a.id),
            `<strong>${e(a.name)}</strong><span>${a.id === id ? 'Current' : e(a.state || a.type)}</span>`,
            'picker-row',
            `data-name="${e(a.name.toLowerCase())}"`,
          ),
        )
        .join('')}</div><p id="picker-empty" class="picker-empty" hidden>No matching assets</p>`,
  };
}
export function dashboardDialog(s, id) {
  const a = s.data.assets.find((a) => a.id === id);
  return {
    title: 'Choose dashboard',
    body: `<div class="picker-list">${inventory(s.role, s.data)
      .dashboards.filter((d) => d.assets.includes(id) || d.id === a.dashboard)
      .map((d) =>
        link(
          chooseAssetDashboard(s.hash, d.id),
          `<strong>${e(d.name)}</strong><span>${d.assets.length === 1 ? '1 asset' : d.assets.length + ' assets'}</span>`,
          'picker-row',
        ),
      )
      .join('')}</div><footer>${link('#/dashboards', 'All dashboards →')}</footer>`,
  };
}
export function newDashboardDialog(s) {
  return {
    title: 'New dashboard',
    body: `<label class="modal-field">Name<input id="new-name" maxlength="100" placeholder="e.g. Workshop condition" required aria-describedby="new-error"></label><fieldset class="asset-source-list"><legend>Asset sources</legend>${inventory(
      s.role,
      s.data,
    )
      .assets.map(
        (a, i) =>
          `<label class="checkbox-row"><input type="checkbox" name="new-source" value="${a.id}" ${i === 0 ? 'checked' : ''}><span>${e(a.name)}</span></label>`,
      )
      .join(
        '',
      )}</fieldset><p class="field-error" id="new-error" role="alert" hidden></p><footer>${button('close-picker', 'Cancel', 'quiet')}${button('create-dashboard', 'Continue to editor', 'primary', 'disabled')}</footer>`,
  };
}
export function widgetDialog(s) {
  const options = sourceOptions(s.draft, s.data);
  return {
    title: 'Add widget',
    body:
      search('widget-search', 'Find a registered measurement') +
      `<div class="picker-list">${options.map((o) => button('choose-widget', `<span><strong>${e(o.title)}</strong><small>${e(s.data.assets.find((a) => a.id === o.assetId).name)}</small></span><span>${e(o.unit || 'State')}</span>`, 'picker-row', `data-source="${e(o.key)}" data-name="${e(o.title.toLowerCase() + ' ' + s.data.assets.find((a) => a.id === o.assetId).name.toLowerCase())}"`)).join('')}</div><p id="picker-empty" class="picker-empty" hidden>No matching registered sources</p>`,
  };
}
