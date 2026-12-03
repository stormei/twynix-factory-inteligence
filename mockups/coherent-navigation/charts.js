/** Synthetic recordings for the isolated UX study; production reuses the existing Trends tool. */
let chart,
  observer,
  resizeFrame,
  playback,
  recording = [],
  unit = '';
const css = (name) => getComputedStyle(document.body).getPropertyValue(name).trim();
export function disposeChart() {
  clearInterval(playback);
  playback = null;
  if (resizeFrame) cancelAnimationFrame(resizeFrame);
  observer?.disconnect();
  observer = null;
  chart?.dispose();
  chart = null;
}
export function mountChart(s, r) {
  const element = document.querySelector('#trend-chart');
  if (!element) return;
  const asset = s.data.assets.find((a) => a.id === r.parts[1]);
  const m = asset.measurements.find((m) => m.id === s.signals[asset.id]) || asset.measurements[0];
  unit = m.unit;
  const base = Date.UTC(2026, r.query.interval ? 10 : 11, r.query.interval ? 30 : 1, 7, 0); // UTC+1 sample clock, not a live machine time.
  const current = Number(m.value.replace(',', ''));
  recording = Array.from({ length: 77 }, (_, i) => [
    base + i * 120000,
    i === 28
      ? null
      : Math.round(current * (0.9 + 0.06 * Math.sin(i / 3)) * (m.unit === 'rpm' ? 1 : 10)) /
        (m.unit === 'rpm' ? 1 : 10),
  ]);
  if (!window.echarts) {
    element.innerHTML = '<p class="field-error">Chart unavailable. Reload the local preview.</p>';
    return;
  }
  chart = window.echarts.init(element, null, { renderer: 'canvas' });
  chart.setOption({
    animation: false,
    textStyle: { fontFamily: 'Inter', color: css('--muted') },
    grid: { left: 52, right: 18, top: 18, bottom: 50 },
    tooltip: { trigger: 'axis', valueFormatter: (v) => (v == null ? 'No data' : v + ' ' + unit) },
    xAxis: {
      type: 'time',
      axisLabel: {
        color: css('--muted'),
        formatter: (value) =>
          new Intl.DateTimeFormat('en-GB', {
            hour: '2-digit',
            minute: '2-digit',
            timeZone: 'Europe/Oslo',
          }).format(value),
      },
      splitLine: { show: false },
      axisLine: { lineStyle: { color: css('--border') } },
    },
    yAxis: {
      type: 'value',
      name: unit,
      max: m.max,
      axisLabel: { color: css('--muted') },
      splitLine: { lineStyle: { color: css('--border') } },
    },
    dataZoom: [
      { type: 'inside', filterMode: 'none' },
      {
        type: 'slider',
        height: 15,
        bottom: 0,
        borderColor: css('--border'),
        textStyle: { color: css('--muted') },
        dataBackground: { lineStyle: { color: '#3c8ec6' } },
      },
    ],
    series: [
      {
        type: 'line',
        showSymbol: false,
        connectNulls: false,
        data: recording,
        lineStyle: { width: 2, color: '#3c8ec6' },
        itemStyle: { color: '#3c8ec6' },
        areaStyle: { opacity: 0.05 },
      },
    ],
  });
  if (r.query.interval) {
    const [start, end] = r.query.interval.split('–').map((t) => {
      const [h, m] = t.split(':').map(Number);
      return base + ((h - 8) * 60 + m) * 60000;
    });
    chart.dispatchAction({
      type: 'dataZoom',
      startValue: start - 5 * 60000,
      endValue: end + 5 * 60000,
    });
  }
  observer = new ResizeObserver(() => {
    if (resizeFrame) cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => {
      if (chart && element.clientWidth) chart.resize();
    });
  });
  observer.observe(element);
}
export function resetZoom() {
  chart?.dispatchAction({ type: 'dataZoom', start: 0, end: 100 });
}
export function seekReplay(percent) {
  const index = Math.round((Number(percent) / 100) * (recording.length - 1)),
    point = recording[index];
  if (!point) return;
  const panel = document.querySelector('#replay-panel');
  if (!panel) return;
  panel.querySelector('output').textContent = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Oslo',
  }).format(point[0]);
  document.querySelector('#replay-reading').textContent =
    point[1] == null ? 'No data' : point[1] + ' ' + unit;
  chart?.setOption({
    series: [
      {
        markLine: {
          silent: true,
          symbol: ['none', 'none'],
          label: { show: false },
          lineStyle: { color: '#e96032', width: 1 },
          data: [{ xAxis: point[0] }],
        },
      },
    ],
  });
}
export function pauseReplay() {
  clearInterval(playback);
  playback = null;
  const button = document.querySelector('[data-action="play-replay"]');
  if (button) {
    button.textContent = '▶';
    button.setAttribute('aria-label', 'Play sample replay');
  }
}
export function togglePlayback() {
  if (playback) {
    pauseReplay();
    return;
  }
  const button = document.querySelector('[data-action="play-replay"]'),
    slider = document.querySelector('#replay-panel input');
  if (Number(slider.value) >= 100) slider.value = 0;
  button.textContent = 'Ⅱ';
  button.setAttribute('aria-label', 'Pause sample replay');
  playback = setInterval(() => {
    slider.value = Math.min(100, Number(slider.value) + 1);
    seekReplay(slider.value);
    if (Number(slider.value) >= 100) pauseReplay();
  }, 160);
}
export function closeReplay() {
  pauseReplay();
  chart?.setOption({ series: [{ markLine: { data: [] } }] });
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseReplay();
});
