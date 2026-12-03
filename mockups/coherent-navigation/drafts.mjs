/** Transactional in-memory editor behavior for the navigation study. No persistence or API. */
import { parse, inventory, sourceOptions, authorize, roles } from './model.mjs';
export function beginDraft(hash, data) {
  const r = parse(hash),
    dashboard = r.parts[0] === 'dashboards',
    isNew = dashboard && r.parts[1] === 'new';
  let item;
  if (isNew) {
    const assets = (r.query.assets || '').split(',').filter(Boolean);
    const options = sourceOptions({ assets }, data);
    item = {
      id: 'preview-' + Date.now(),
      name: r.query.name || 'Untitled dashboard',
      description: '',
      assets,
      widgets: options.slice(0, 3).map((o, i) => ({ ...o, id: 'new-widget-' + i, title: o.title })),
    };
  } else
    item = dashboard
      ? data.dashboards.find((d) => d.id === r.parts[1])
      : data.assets.find((a) => a.id === r.parts[2]);
  if (!item) return undefined;
  return {
    ...structuredClone(item),
    key: r.path + '?' + (r.query.section || ''),
    kind: dashboard ? 'dashboard' : 'asset',
    section: r.query.section || 'details',
    isNew,
    baseline: JSON.stringify(item),
  };
}
export function draftChanged(draft) {
  if (!draft) return false;
  if (draft.isNew) return true;
  const original = JSON.parse(draft.baseline);
  const keys =
    draft.kind === 'dashboard'
      ? ['name', 'widgets']
      : draft.section === 'dashboard'
        ? ['dashboard']
        : draft.section === 'measurements'
          ? ['measurement']
          : ['name', 'description'];
  return keys.some((k) => JSON.stringify(draft[k] ?? '') !== JSON.stringify(original[k] ?? ''));
}
export function validateDraft(draft, role, data) {
  if (!draft || !roles[role].edit) return 'Editing is unavailable for this account.';
  if (!draft.name.trim()) return 'Enter a name.';
  if (draft.name.trim().length > 100) return 'Use 100 characters or fewer.';
  const visible = inventory(role, data);
  if (draft.kind === 'asset') {
    if (!visible.assets.some((a) => a.id === draft.id)) return 'This asset is unavailable.';
    if (draft.section === 'measurements' && !draft.measurement.trim())
      return 'Enter a measurement name.';
    if (
      draft.section === 'dashboard' &&
      draft.dashboard &&
      !visible.dashboards.some((d) => d.id === draft.dashboard)
    )
      return 'Choose an available dashboard.';
  } else {
    if (!draft.assets.length || draft.assets.some((id) => !visible.assets.some((a) => a.id === id)))
      return 'Choose available asset sources.';
    if (!draft.isNew && !visible.dashboards.some((d) => d.id === draft.id))
      return 'This dashboard is unavailable.';
    const options = sourceOptions(draft, data);
    if (
      draft.widgets.some(
        (w) =>
          !w.title.trim() ||
          !options.some(
            (o) =>
              o.kind === w.kind &&
              o.assetId === w.assetId &&
              (o.measurementId || '') === (w.measurementId || ''),
          ),
      )
    )
      return 'Choose a registered source and title for each widget.';
  }
  return '';
}
export function commitDraft(data, draft, role) {
  const error = validateDraft(draft, role, data);
  if (error) return { ok: false, error };
  if (!draftChanged(draft)) return { ok: false, error: 'No changes to save.' };
  if (draft.kind === 'dashboard') {
    const saved = {
      id: draft.id,
      name: draft.name.trim(),
      description: draft.description || '',
      assets: [...draft.assets],
      widgets: structuredClone(draft.widgets),
    };
    if (draft.isNew) data.dashboards.push({ ...saved, createdBy: role });
    else
      Object.assign(
        data.dashboards.find((d) => d.id === draft.id),
        saved,
      );
  } else {
    const a = data.assets.find((a) => a.id === draft.id);
    if (draft.section === 'details') {
      a.name = draft.name.trim();
      a.description = draft.description || '';
    }
    if (draft.section === 'dashboard') a.dashboard = draft.dashboard;
    if (draft.section === 'measurements') {
      a.measurement = draft.measurement.trim();
      a.measurements[0].name = a.measurement;
    }
  }
  return { ok: true, id: draft.id, isNew: draft.isNew };
}
export function moveWidget(draft, from, to) {
  if (from < 0 || to < 0 || from >= draft.widgets.length || to >= draft.widgets.length) return;
  const [widget] = draft.widgets.splice(from, 1);
  draft.widgets.splice(to, 0, widget);
}
