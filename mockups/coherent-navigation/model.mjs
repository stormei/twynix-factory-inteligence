/** Navigation fixtures only. These functions never grant access to the running app. */
export const roles = {
  admin: {
    label: 'Tenant administrator',
    edit: true,
    settings: true,
    assets: ['m10', 'm11', 'm12', 'room'],
    dashboards: ['workshop', 'm10', 'm11', 'room'],
  },
  engineer: {
    label: 'Engineer',
    edit: true,
    settings: false,
    assets: ['m10', 'm11', 'm12', 'room'],
    dashboards: ['workshop', 'm10', 'm11', 'room'],
  },
  management: {
    label: 'Management',
    edit: false,
    settings: false,
    assets: ['m10', 'm11', 'm12', 'room'],
    dashboards: ['workshop', 'm10', 'm11', 'room'],
  },
  viewer: {
    label: 'Viewer',
    edit: false,
    settings: false,
    assets: ['m10', 'm11'],
    dashboards: ['m10', 'm11'],
  },
};
export function fixtures() {
  const data = {
    assets: [
      {
        id: 'm10',
        name: 'Maskinsenter M10',
        type: 'Machining centre',
        location: 'Machining',
        state: 'RUNNING',
        availability: '86.4%',
        dashboard: 'm10',
        measurement: 'Spindle speed',
        value: '4,200',
        unit: 'rpm',
      },
      {
        id: 'm11',
        name: 'Maskinsenter M11',
        type: 'Machining centre',
        location: 'Machining',
        state: 'FAULT',
        availability: '71.2%',
        dashboard: 'm11',
        measurement: 'Power',
        value: '1.8',
        unit: 'kW',
      },
      {
        id: 'm12',
        name: 'Maskinsenter M12',
        type: 'Lathe',
        location: 'Machining',
        state: 'IDLE',
        availability: '79.6%',
        dashboard: '',
        measurement: 'Temperature',
        value: '38.6',
        unit: '°C',
      },
      {
        id: 'room',
        name: 'Compressor room',
        type: 'Environmental monitoring',
        location: 'Utilities',
        state: '',
        availability: '',
        dashboard: 'room',
        measurement: 'Temperature',
        value: '22.4',
        unit: '°C',
      },
    ],
    dashboards: [
      {
        id: 'workshop',
        name: 'Workshop overview',
        assets: ['m10', 'm11', 'm12'],
        description: 'Machine states and measurements',
        widgets: ['State', 'Availability', 'Power'],
      },
      {
        id: 'm10',
        name: 'M10 · Production',
        assets: ['m10'],
        description: 'Machine availability and condition',
        widgets: ['State', 'Availability', 'Spindle speed'],
      },
      {
        id: 'm11',
        name: 'M11 · Production',
        assets: ['m11'],
        description: 'Machine availability and condition',
        widgets: ['State', 'Availability', 'Power'],
      },
      {
        id: 'room',
        name: 'Room conditions',
        assets: ['room'],
        description: 'Temperature and humidity',
        widgets: ['Temperature', 'Humidity'],
      },
    ],
  };
  return enrichFixtures(data);
}
export const assetSections = ['dashboard', 'timeline', 'trends', 'alarms', 'notes'];
export const reportTypes = ['availability', 'downtime', 'comparison'];
export function route(path, params = {}) {
  const query = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value !== '' && value != null),
  );
  return '#' + path + (query.size ? '?' + query : '');
}
export function parse(hash = '#/monitor') {
  const url = new URL(hash.replace(/^#/, '') || '/monitor', 'https://preview.invalid');
  return {
    path: url.pathname,
    query: Object.fromEntries(url.searchParams),
    parts: url.pathname.split('/').filter(Boolean),
  };
}
export function inventory(role, data) {
  return {
    assets: data.assets.filter((a) => roles[role].assets.includes(a.id)),
    dashboards: data.dashboards.filter(
      (d) =>
        (roles[role].dashboards.includes(d.id) ||
          d.createdBy === role ||
          (d.createdBy && roles[role].settings)) &&
        d.assets.every((id) => roles[role].assets.includes(id)),
    ),
  };
}
export function authorize(hash, role, data) {
  const r = parse(hash),
    access = roles[role],
    visible = inventory(role, data);
  if (r.parts[0] === 'dashboards' && r.parts[1] === 'new')
    return (
      access.edit &&
      (r.query.assets || '').split(',').every((id) => visible.assets.some((a) => a.id === id))
    );
  if (r.parts[0] === 'settings') return access.settings;
  if (r.parts[0] === 'configure' && !access.edit) return false;
  if (r.parts[0] === 'configure' && r.parts[1] === 'locations') return access.settings;
  const assetId =
    r.parts[0] === 'assets'
      ? r.parts[1]
      : r.parts[0] === 'configure' && r.parts[1] === 'assets'
        ? r.parts[2]
        : r.parts[0] === 'reports'
          ? r.query.asset
          : null;
  if (assetId && !visible.assets.some((a) => a.id === assetId)) return false;
  if (r.parts[0] === 'dashboards' && r.parts[1]) {
    if (!visible.dashboards.some((d) => d.id === r.parts[1])) return false;
    if (r.parts[2] === 'edit' && !access.edit) return false;
  }
  return true;
}
export function activeDestination(hash) {
  const { parts } = parse(hash);
  if (parts[0] === 'dashboards') return 'dashboards';
  if (parts[0] === 'reports') return 'reports';
  if (parts[0] === 'configure' || parts[0] === 'settings') return 'configure';
  return 'monitor';
}
export function assetLink(id, section = 'dashboard') {
  return route(
    '/assets/' + id,
    section === 'dashboard'
      ? {}
      : { section: assetSections.includes(section) ? section : 'dashboard' },
  );
}
export function switchAsset(hash, id) {
  const { query } = parse(hash);
  const target = parse(assetLink(id, query.section || 'dashboard'));
  return route(target.path, {
    ...target.query,
    ...(safeReportReturn(query.return) ? { return: query.return } : {}),
  });
}
export function reportLink(asset, type = 'availability', period = '7') {
  return route('/reports', {
    asset,
    type: reportTypes.includes(type) ? type : 'availability',
    period,
  });
}
export function investigationLink(reportHash, interval = '10:14–10:32') {
  const { query } = parse(reportHash);
  return route('/assets/' + query.asset, { section: 'trends', interval, return: reportHash });
}
export function editorLink(kind, id, origin) {
  return route(kind === 'asset' ? '/configure/assets/' + id : '/dashboards/' + id + '/edit', {
    return: origin,
  });
}
export function returnTarget(value, fallback = '#/monitor') {
  return typeof value === 'string' &&
    /^#\/(monitor|assets|dashboards|reports|configure)(?:[/?]|$)/.test(value) &&
    !value.includes('/edit') &&
    !/[\\\u0000-\u001f]/.test(value) &&
    value.length < 3000
    ? value
    : fallback;
}

/** Local context changes never mutate an asset or a dashboard. */
export function assetSectionLink(hash, section) {
  const r = parse(hash);
  return route('/assets/' + r.parts[1], {
    ...(section === 'dashboard' ? {} : { section }),
    ...(r.query.dashboard ? { dashboard: r.query.dashboard } : {}),
    ...(r.query.interval && ['trends', 'timeline'].includes(section)
      ? { interval: r.query.interval }
      : {}),
    ...(safeReportReturn(r.query.return) ? { return: r.query.return } : {}),
  });
}
export function safeReportReturn(value) {
  return (
    typeof value === 'string' && value.startsWith('#/reports?') && returnTarget(value) === value
  );
}
export function chooseAssetDashboard(hash, dashboard) {
  const r = parse(assetSectionLink(hash, 'dashboard'));
  return route(r.path, { ...r.query, dashboard });
}
export function dashboardForAsset(hash, role, data) {
  const r = parse(hash),
    a = data.assets.find((a) => a.id === r.parts[1]);
  return inventory(role, data).dashboards.find((d) => d.id === (r.query.dashboard ?? a?.dashboard));
}
export function sectionsFor(asset) {
  return asset.state ? [...assetSections] : assetSections.filter((s) => s !== 'timeline');
}
export function sourceOptions(dashboard, data) {
  return dashboard.assets.flatMap((id) => {
    const asset = data.assets.find((a) => a.id === id);
    if (!asset) return [];
    return [
      ...(asset.state
        ? [
            { key: id + ':state', kind: 'state', assetId: id, title: 'Machine state', unit: '' },
            {
              key: id + ':availability',
              kind: 'availability',
              assetId: id,
              title: 'Availability',
              unit: '%',
            },
          ]
        : []),
      ...asset.measurements.map((m) => ({
        key: id + ':' + m.id,
        kind: 'measurement',
        assetId: id,
        measurementId: m.id,
        title: m.name,
        unit: m.unit,
      })),
    ];
  });
}
export function widgetReading(widget, data) {
  const a = data.assets.find((a) => a.id === widget.assetId);
  if (!a) return { value: 'Unavailable', unit: '' };
  if (widget.kind === 'state')
    return { value: a.state || 'Not configured', unit: '', state: a.state };
  if (widget.kind === 'availability')
    return {
      value: a.availability?.replace('%', '') || '—',
      unit: '%',
      detail: 'Today · scheduled time',
    };
  const m = a.measurements.find((m) => m.id === widget.measurementId);
  return m
    ? { value: m.value, unit: m.unit, detail: 'Updated 10:32' }
    : { value: 'Source unavailable', unit: '' };
}
function enrichFixtures(data) {
  for (const a of data.assets) {
    const primaryId = a.id === 'm10' ? 'spindleSpeed' : a.id === 'm11' ? 'power' : 'temperature';
    a.measurements = [
      {
        id: primaryId,
        name: a.measurement,
        value: a.value,
        unit: a.unit,
        max: a.id === 'm10' ? 6000 : a.id === 'm11' ? 8 : 60,
      },
    ];
    if (a.id === 'room')
      a.measurements.push({ id: 'humidity', name: 'Humidity', value: '46', unit: '%', max: 100 });
    else if (a.id === 'm10')
      a.measurements.push({ id: 'power', name: 'Power', value: '5.8', unit: 'kW', max: 10 });
    a.description = '';
  }
  for (const d of data.dashboards) {
    const options = sourceOptions(d, data);
    d.widgets = d.widgets.map((title, i) => {
      const candidate =
        options.find((o) => o.title === title || (title === 'State' && o.kind === 'state')) ||
        options.find((o) => o.kind === 'measurement');
      return { ...candidate, id: d.id + '-widget-' + i, title: candidate.title };
    });
  }
  const workshop = data.dashboards.find((d) => d.id === 'workshop');
  workshop.widgets = workshop.assets.map((assetId, i) => ({
    ...sourceOptions(workshop, data).find((o) => o.assetId === assetId && o.kind === 'state'),
    id: 'workshop-state-' + i,
    title: data.assets.find((a) => a.id === assetId).name,
  }));
  return data;
}
