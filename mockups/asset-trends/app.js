'use strict';
const $ = (s) => document.querySelector(s);
const paths = {
  pin: 'M12 21v-7m-5-4 2-6h6l2 6 3 3H4l3-3Z',
  chevron: 'm6 9 6 6 6-6',
  'chevron-up': 'm6 15 6-6 6 6',
  user: 'M20 21v-2a7 7 0 0 0-14 0v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  gear: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm-2-5h4l1 3 3-1 2 3-2 3 2 3-2 3-3-1-1 3h-4l-1-3-3 1-2-3 2-3-2-3 2-3 3 1 1-3Z',
  calendar: 'M5 5h14v15H5V5Zm3-3v6m8-6v6M5 10h14',
  reset: 'M3 11a9 9 0 1 1 2 7M3 4v7h7',
  layers: 'm12 3 10 5-10 5L2 8l10-5Zm-9 9 9 5 9-5M3 16l9 5 9-5',
  play: 'm8 4 12 8-12 8V4Z',
  pause: 'M8 4v16M16 4v16',
  link: 'm10 13 4-4m-7 8-1 1a4 4 0 0 1-6-6l5-5a4 4 0 0 1 6 0m2 0 1-1a4 4 0 0 1 6 6l-5 5a4 4 0 0 1-6 0',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  focus: 'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M8 12h8m-4-4v8',
  search: 'm20 20-5-5M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
  moon: 'M20 14A9 9 0 0 1 10 4a9 9 0 1 0 10 10Z',
};
const icon = (name) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name] || paths.layers}"/></svg>`;
document.querySelectorAll('[data-icon]').forEach((e) => (e.innerHTML = icon(e.dataset.icon)));
const baseEnd = Date.parse('2026-11-02T10:00:00+01:00'),
  baseStart = baseEnd - 4 * 3600000;
let end = baseEnd,
  windowStart = end - 3600000,
  windowEnd = end,
  following = false,
  pinned = null,
  draft = [],
  updating = false;
const HH = (t) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Oslo',
    hour: '2-digit',
    minute: '2-digit',
  }).format(t);
const HMS = (t) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Oslo',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(t);
const definitions = [
  {
    id: 'speed',
    name: 'Spindle speed',
    unit: 'rev/min',
    key: 'spindleSpeed',
    color: '--speed',
    max: 9000,
    min: 0,
    precision: 0,
  },
  {
    id: 'power',
    name: 'Power',
    unit: 'kW',
    key: 'powerKw',
    color: '--power',
    max: 35,
    min: 0,
    precision: 1,
  },
  {
    id: 'vibration',
    name: 'Vibration',
    unit: 'mm/s',
    key: 'vibration',
    color: '--vibration',
    max: 8,
    min: 0,
    precision: 2,
  },
  {
    id: 'temperature',
    name: 'Bearing temperature',
    unit: '°C',
    key: 'bearingTemperature',
    color: '--alarm',
    max: 65,
    min: 30,
    precision: 1,
  },
  {
    id: 'pressure',
    name: 'Air pressure',
    unit: 'bar',
    key: 'airPressure',
    color: '--speed',
    max: 8,
    min: 4,
    precision: 1,
  },
];
let selected = ['speed', 'power', 'vibration'];
const params = new URLSearchParams(location.search);
const requested = (params.get('signals') || '')
  .split(',')
  .filter((id) => definitions.some((d) => d.id === id));
if (requested.length) selected = [...new Set(requested)].slice(0, 5);
const requestedStart = Number(params.get('from')),
  requestedEnd = Number(params.get('to'));
if (requestedStart >= baseStart && requestedEnd > requestedStart && requestedEnd <= baseEnd) {
  windowStart = requestedStart;
  windowEnd = requestedEnd;
}
const alarm = baseEnd - 17 * 60000 - 42000;
const events = [
  {
    at: baseEnd - 37 * 60000,
    type: 'Data gap',
    name: 'Telemetry unavailable for 1 min',
    color: '#8b98a7',
  },
  { at: alarm, type: 'Alarm', name: 'Spindle overload', color: '#c84a53' },
  { at: baseEnd - 16 * 60000, type: 'State', name: 'Machine stopped', color: '#637787' },
];
let selectedEvent = events[1];
const data = {};
definitions.forEach((d) => (data[d.id] = []));
function values(t) {
  const seconds = (t - baseStart) / 1000,
    stop = t >= alarm,
    idle = t >= baseEnd - 46 * 60000 && t < baseEnd - 42 * 60000,
    gap = t >= baseEnd - 37 * 60000 && t < baseEnd - 36 * 60000,
    spike = Math.exp(-Math.pow((t - (alarm - 55000)) / 32000, 2)),
    wave = Math.sin(seconds / 32),
    load = stop || idle ? 0 : 1;
  return {
    speed: gap ? null : Math.round(load * (4850 + 800 * wave + 220 * Math.sin(seconds / 9))),
    power: gap ? null : +(load * (17.5 + 4 * wave + 5 * spike) + 2.4).toFixed(2),
    vibration: gap
      ? null
      : +(load * (1.3 + 0.24 * Math.sin(seconds / 17) + 4.6 * spike) + 0.12).toFixed(3),
    temperature: gap ? null : +(42 + 5 * Math.sin(seconds / 2200) + 3 * spike).toFixed(2),
    pressure: gap ? null : +(6.2 + 0.12 * Math.sin(seconds / 45) - 0.3 * spike).toFixed(2),
  };
}
for (let t = baseStart; t <= end; t += 10000) {
  const v = values(t);
  definitions.forEach((d) => data[d.id].push([t, v[d.id]]));
}
const stateRanges = [
  { from: baseStart, to: baseEnd - 46 * 60000, name: 'Running', color: '#18865b' },
  { from: baseEnd - 46 * 60000, to: baseEnd - 42 * 60000, name: 'Idle', color: '#e4b849' },
  { from: baseEnd - 42 * 60000, to: baseEnd - 37 * 60000, name: 'Running', color: '#18865b' },
  { from: baseEnd - 37 * 60000, to: baseEnd - 36 * 60000, name: 'No data', color: '#ccd3db' },
  { from: baseEnd - 36 * 60000, to: alarm, name: 'Running', color: '#18865b' },
  { from: alarm, to: baseEnd - 16 * 60000, name: 'Fault', color: '#c84a53' },
  { from: baseEnd - 16 * 60000, to: end, name: 'Stopped', color: '#637787' },
];
const chart = echarts.init($('#chart'), null, { renderer: 'canvas' });
let chartMobile = false;
const css = (k) => getComputedStyle(document.documentElement).getPropertyValue(k).trim();
function nearest(id, t) {
  const points = data[id];
  const i = Math.min(points.length - 1, Math.max(0, Math.round((t - baseStart) / 10000)));
  return points[i]?.[1] ?? null;
}
function readouts(t) {
  t = Math.max(baseStart, Math.min(end, baseStart + Math.floor((t - baseStart) / 10000) * 10000));
  const graphics = selected.map((id) => {
    const d = definitions.find((d) => d.id === id),
      v = nearest(id, t);
    return {
      id: 'reading-' + id,
      style: { text: v === null ? 'No data' : v.toFixed(d.precision) + ' ' + d.unit },
    };
  });
  chart.setOption({ graphic: graphics });
  const el = $('#cursor-status');
  if (el) el.textContent = `Values at ${HMS(t)}`;
}
function render() {
  updating = true;
  const mobile = $('#chart').clientWidth < 700,
    left = mobile ? 126 : 182,
    rowHeight = 106,
    height = 96 + selected.length * rowHeight;
  chartMobile = mobile;
  $('#chart').style.height = height + 'px';
  chart.resize();
  const grid = [
    { left, right: 24, top: 20, height: 24 },
    ...selected.map((id, i) => ({ left, right: 24, top: 76 + i * rowHeight, height: 74 })),
  ];
  const axes = grid.map((g, i) => ({
    type: 'time',
    gridIndex: i,
    min: baseStart,
    max: end,
    axisLine: { show: false },
    axisTick: { show: false },
    axisLabel: {
      show: i === grid.length - 1,
      color: css('--muted'),
      fontSize: 10,
      formatter: (v) => HH(v),
    },
    splitLine: { show: true, lineStyle: { color: css('--chart-grid'), type: 'solid' } },
    axisPointer: {
      show: true,
      label: {
        show: i === grid.length - 1,
        formatter: (p) => HMS(p.value),
        backgroundColor: css('--strong'),
        color: css('--surface'),
      },
    },
  }));
  const ys = grid.map((g, i) =>
    i === 0
      ? { type: 'value', gridIndex: i, min: -0.5, max: 0.5, show: false }
      : {
          type: 'value',
          gridIndex: i,
          min: definitions.find((d) => d.id === selected[i - 1]).min,
          max: definitions.find((d) => d.id === selected[i - 1]).max,
          splitNumber: 3,
          axisLabel: { color: css('--muted'), fontSize: 9 },
          axisLine: { show: false },
          axisTick: { show: false },
          splitLine: { lineStyle: { color: css('--chart-grid') } },
        },
  );
  const series = [
    {
      name: 'Machine state',
      type: 'custom',
      xAxisIndex: 0,
      yAxisIndex: 0,
      silent: false,
      renderItem: (params, api) => {
        const range = stateRanges[params.dataIndex],
          a = api.coord([range.from, 0]),
          b = api.coord([range.to, 0]),
          rect = echarts.graphic.clipRectByRect(
            { x: a[0], y: a[1] - 10, width: b[0] - a[0], height: 20 },
            params.coordSys,
          );
        return rect
          ? {
              type: 'rect',
              shape: rect,
              style: { fill: range.color, opacity: range.name === 'No data' ? 0.65 : 1 },
            }
          : null;
      },
      data: stateRanges.map((r) => [r.from, r.to]),
      tooltip: {
        formatter: (p) => {
          const r = stateRanges[p.dataIndex];
          return `${r.name}<br>${HH(r.from)}–${HH(r.to)}`;
        },
      },
    },
    ...selected.map((id, i) => {
      const d = definitions.find((d) => d.id === id);
      return {
        name: d.name,
        type: 'line',
        xAxisIndex: i + 1,
        yAxisIndex: i + 1,
        showSymbol: false,
        connectNulls: false,
        lineStyle: { width: 1.7, color: css(d.color) },
        itemStyle: { color: css(d.color) },
        data: data[id],
        markLine: {
          silent: true,
          symbol: 'none',
          animation: false,
          label: { show: false },
          lineStyle: { color: css('--alarm'), width: 1, type: 'dashed', opacity: 0.65 },
          data: [{ xAxis: selectedEvent.at }],
        },
      };
    }),
    {
      name: 'Alarm',
      type: 'scatter',
      xAxisIndex: 0,
      yAxisIndex: 0,
      symbol: 'triangle',
      symbolSize: 10,
      itemStyle: { color: css('--alarm') },
      data: [[selectedEvent.at, 0]],
      z: 8,
    },
  ];
  const graphic = [
    {
      id: 'state-label',
      type: 'text',
      left: 16,
      top: 23,
      style: { text: 'Machine state', font: '500 11px Inter', fill: css('--muted') },
    },
    ...selected.flatMap((id, i) => {
      const d = definitions.find((d) => d.id === id);
      return [
        {
          id: 'label-' + id,
          type: 'text',
          left: 16,
          top: 81 + i * rowHeight,
          style: {
            text: d.name,
            font: '500 ' + (mobile ? 10 : 12) + 'px Inter',
            fill: css('--ink'),
          },
        },
        {
          id: 'reading-' + id,
          type: 'text',
          left: 16,
          top: 105 + i * rowHeight,
          style: { text: '—', font: '500 ' + (mobile ? 11 : 15) + 'px Inter', fill: css(d.color) },
        },
      ];
    }),
  ];
  chart.setOption(
    {
      animation: false,
      textStyle: { fontFamily: 'Inter' },
      grid,
      xAxis: axes,
      yAxis: ys,
      axisPointer: {
        link: [{ xAxisIndex: 'all' }],
        lineStyle: { color: css('--muted'), width: 1 },
      },
      tooltip: {
        trigger: 'axis',
        confine: true,
        backgroundColor: css('--surface'),
        borderColor: css('--line'),
        textStyle: { color: css('--ink'), fontSize: 11 },
        formatter: (ps) => {
          const p = ps.find((p) => p.seriesType === 'line');
          if (!p) return '';
          const t = p.value[0];
          return (
            `<strong>${HMS(t)}</strong><br>` +
            selected
              .map((id) => {
                const d = definitions.find((d) => d.id === id),
                  v = nearest(id, t);
                return `${d.name}: <b>${v === null ? 'No data' : v.toFixed(d.precision) + ' ' + d.unit}</b>`;
              })
              .join('<br>')
          );
        },
      },
      toolbox: { show: false, feature: { dataZoom: { yAxisIndex: 'none' } } },
      dataZoom: [
        {
          type: 'inside',
          xAxisIndex: grid.map((_, i) => i),
          filterMode: 'none',
          startValue: windowStart,
          endValue: windowEnd,
          zoomOnMouseWheel: 'ctrl',
          moveOnMouseWheel: false,
          preventDefaultMouseMove: true,
        },
      ],
      series,
      graphic,
    },
    true,
  );
  chart.dispatchAction({
    type: 'takeGlobalCursor',
    key: 'dataZoomSelect',
    dataZoomSelectActive: true,
  });
  readouts(pinned ?? windowEnd);
  updateRange();
  updating = false;
}
function updateRange() {
  $('#range-label').textContent = `${HH(windowStart)}–${HH(windowEnd)}`;
  renderEvents();
}
function setWindow(from, to) {
  windowStart = Math.max(baseStart, from);
  windowEnd = Math.min(end, to);
  if (windowEnd - windowStart < 30000) return;
  updating = true;
  chart.dispatchAction({ type: 'dataZoom', startValue: windowStart, endValue: windowEnd });
  updating = false;
  readouts(pinned ?? windowEnd);
  updateRange();
}
function pause() {
  following = false;
  $('#follow').classList.remove('following');
  $('#follow-label').textContent = 'Follow live';
  $('#follow').querySelector('[data-icon]').innerHTML = icon('play');
}
chart.on('datazoom', () => {
  if (updating) return;
  const z = chart.getOption().dataZoom[0];
  windowStart = z.startValue ?? baseStart + ((end - baseStart) * z.start) / 100;
  windowEnd = z.endValue ?? baseStart + ((end - baseStart) * z.end) / 100;
  pause();
  readouts(pinned ?? windowEnd);
  updateRange();
});
chart.on('updateAxisPointer', (event) => {
  if (pinned) return;
  const a = event.axesInfo?.find((a) => a.axisDim === 'x');
  if (a) readouts(a.value);
});
chart.getZr().on('click', (event) => {
  if (!chart.containPixel({ gridIndex: 1 }, [event.offsetX, event.offsetY])) return;
  const point = chart.convertFromPixel({ gridIndex: 1 }, [event.offsetX, event.offsetY]);
  if (!point) return;
  pinned = Math.round(point[0] / 10000) * 10000;
  readouts(pinned);
  $('#pin-hint').hidden = false;
  $('#pin-text').textContent = `Cursor pinned ${HMS(pinned)}`;
});
$('#unpin').onclick = () => {
  pinned = null;
  $('#pin-hint').hidden = true;
  readouts(end);
};
$('#period').onchange = () => {
  pause();
  setWindow(end - Number($('#period').value) * 60000, end);
};
$('#reset').onclick = () => {
  pause();
  setWindow(end - Number($('#period').value) * 60000, end);
  pinned = null;
  $('#pin-hint').hidden = true;
  readouts(end);
};
function focusEvent(e) {
  pause();
  selectedEvent = e;
  $('.investigation-context strong').textContent = e.name;
  $('.investigation-context .muted').textContent = HMS(e.at);
  render();
  setWindow(e.at - 5 * 60000, e.at + 5 * 60000);
}
$('#focus-event').onclick = () => focusEvent(selectedEvent);
function renderEvents() {
  const shown = events.filter((e) => e.at >= windowStart && e.at <= windowEnd);
  $('#event-count').textContent = shown.length;
  $('#event-rows').replaceChildren();
  $('#no-events').hidden = shown.length > 0;
  shown.forEach((e) => {
    const tr = document.createElement('tr');
    tr.className = e === selectedEvent ? 'current' : '';
    const time = document.createElement('td');
    time.textContent = HMS(e.at);
    const type = document.createElement('td');
    const tag = document.createElement('span');
    tag.className = 'event-type';
    const dot = document.createElement('i');
    dot.style.setProperty('--event-color', e.color);
    tag.append(dot, document.createTextNode(e.type));
    type.append(tag);
    const name = document.createElement('td');
    name.textContent = e.name;
    const action = document.createElement('td');
    const button = document.createElement('button');
    button.textContent = 'Focus';
    button.setAttribute('aria-label', 'Focus on ' + e.name);
    button.onclick = () => focusEvent(e);
    action.append(button);
    tr.append(time, type, name, action);
    $('#event-rows').append(tr);
  });
}
$('#follow').onclick = () => {
  if (following) {
    pause();
    return;
  }
  following = true;
  pinned = null;
  $('#pin-hint').hidden = true;
  $('#follow').classList.add('following');
  $('#follow-label').textContent = 'Pause';
  $('#follow').querySelector('[data-icon]').innerHTML = icon('pause');
  setWindow(end - Number($('#period').value) * 60000, end);
};
setInterval(() => {
  if (!following || document.hidden) return;
  const duration = windowEnd - windowStart;
  end += 10000;
  const v = values(end);
  definitions.forEach((d) => data[d.id].push([end, v[d.id]]));
  stateRanges.at(-1).to = end;
  windowStart = end - duration;
  windowEnd = end;
  render();
}, 1500);
function renderSignalList() {
  const q = $('#signal-search').value.toLocaleLowerCase();
  $('#signal-list').replaceChildren();
  definitions
    .filter((d) => (d.name + ' ' + d.unit).toLocaleLowerCase().includes(q))
    .forEach((d) => {
      const label = document.createElement('label');
      label.className = 'signal-option';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = draft.includes(d.id);
      checkbox.onchange = () => {
        draft = checkbox.checked ? [...draft, d.id] : draft.filter((id) => id !== d.id);
        $('#draft-count').textContent = draft.length + ' selected';
        $('#picker button[value=apply]').disabled = !draft.length;
      };
      const copy = document.createElement('span');
      const name = document.createElement('strong');
      name.textContent = d.name;
      const source = document.createElement('small');
      source.textContent = 'M10 controller · ' + d.key;
      copy.append(name, source);
      const unit = document.createElement('em');
      unit.textContent = d.unit;
      label.append(checkbox, copy, unit);
      $('#signal-list').append(label);
    });
  $('#draft-count').textContent = draft.length + ' selected';
  $('#picker button[value=apply]').disabled = !draft.length;
}
$('#measurements').onclick = () => {
  draft = [...selected];
  $('#signal-search').value = '';
  renderSignalList();
  $('#picker').returnValue = 'cancel';
  $('#picker').showModal();
  $('#signal-search').focus();
};
$('#signal-search').oninput = renderSignalList;
$('#picker').addEventListener('close', () => {
  if ($('#picker').returnValue === 'apply' && draft.length) {
    selected = [...draft];
    $('#signal-count').textContent = selected.length;
    render();
  }
});
$('#toggle-events').onclick = () => {
  const open = $('#event-table').hidden;
  $('#event-table').hidden = !open;
  $('#toggle-events').setAttribute('aria-expanded', String(open));
  $('#toggle-events').innerHTML =
    (open ? 'Hide events' : 'Show events') + icon(open ? 'chevron-up' : 'chevron');
};
let toastTimer;
function toast(message) {
  $('#toast').textContent = message;
  $('#toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($('#toast').hidden = true), 3000);
}
$('#share').onclick = async () => {
  const url = new URL(location.href);
  url.search = new URLSearchParams({
    from: Math.round(windowStart),
    to: Math.round(windowEnd),
    signals: selected.join(','),
  });
  try {
    await navigator.clipboard.writeText(url.href);
    toast('Sample investigation link copied');
  } catch {
    toast('Clipboard unavailable in this preview');
  }
};
$('#export').onclick = () => {
  const csv = [
    [
      'Timestamp (ISO 8601)',
      ...selected.map((id) => {
        const d = definitions.find((d) => d.id === id);
        return `${d.name} (${d.unit})`;
      }),
    ].join(','),
    ...data.speed
      .filter((p) => p[0] >= windowStart && p[0] <= windowEnd)
      .map((p) =>
        [new Date(p[0]).toISOString(), ...selected.map((id) => nearest(id, p[0]) ?? '')].join(','),
      ),
  ].join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'M10-trends-SAMPLE.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('Sample CSV exported');
};
$('#account').onclick = () => {
  const open = $('#account-menu').hidden;
  $('#account-menu').hidden = !open;
  $('#account').setAttribute('aria-expanded', String(open));
};
$('#theme').onclick = () => {
  const dark = document.documentElement.dataset.theme !== 'dark';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('#theme').innerHTML = icon('moon') + (dark ? 'Switch to light theme' : 'Switch to dark theme');
  $('#account-menu').hidden = true;
  $('#account').setAttribute('aria-expanded', 'false');
  render();
};
document.addEventListener('click', (e) => {
  if (!e.target.closest('.account')) {
    $('#account-menu').hidden = true;
    $('#account').setAttribute('aria-expanded', 'false');
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    $('#account-menu').hidden = true;
    $('#account').setAttribute('aria-expanded', 'false');
  }
});
document.querySelectorAll('[data-static]').forEach((e) =>
  e.addEventListener('click', (event) => {
    event.preventDefault();
    toast('Navigation is illustrative in this mockup');
  }),
);
new ResizeObserver(() => {
  if ($('#chart').clientWidth < 700 !== chartMobile) render();
  else chart.resize();
}).observe($('#chart'));
$('.sampling').innerHTML =
  '<span id="cursor-status">Values at 10:00:00</span> · 10 s samples · No aggregation';
render();
