import { observeChartSize } from '../../shared/ui/observe-chart-size';
import {
  afterNextRender,
  Component,
  DOCUMENT,
  effect,
  untracked,
  ElementRef,
  inject,
  input,
  output,
  signal,
  OnDestroy,
  viewChild,
} from '@angular/core';
import type { EChartsCoreOption, EChartsType } from 'echarts/core';
import type { CustomSeriesOption } from 'echarts/charts';
import type { TelemetryDefinition } from '../model/factory-model.js';
import { stateHistorySegments, type HistoricalStatePoint } from '../model/state-history.js';
import type { NumericHistoryPoint } from '../model/numeric-history.js';
import {
  numericTimelineSeries,
  timelineFocusWindow,
  type ScheduleBand,
} from '../model/synchronized-timeline.js';
import type { MachineAlarm } from '../model/machine-alarms';
import { QudtCatalog } from '../../shared/qudt/qudt-catalog.js';
export interface TimelineMeasurementLane {
  signal: TelemetryDefinition;
  samples: NumericHistoryPoint[];
  loading: boolean;
  limited: boolean;
  error: string;
}
@Component({
  selector: 'factory-synchronized-timeline-chart',
  template: `@if (rendererFailed()) {
      <p role="status">Timeline unavailable</p>
    }
    <div
      #chart
      [hidden]="rendererFailed()"
      role="img"
      [attr.aria-label]="
        diagnostic()
          ? 'Synchronized measurement trends and recorded asset state. Drag to pan; use zoom controls or Control and mouse wheel to zoom.'
          : 'Synchronized asset state, schedule, measurements and optional recorded alarms. Drag to pan; use zoom controls or Control and mouse wheel to zoom.'
      "
    ></div>`,
  styles:
    ':host { display: block; width: 100%; min-width: 0; } div { width: 100%; min-height: 190px; } [hidden] { display: none; } p { font-size: 12px; color: var(--tx-text-muted); }',
})
export class SynchronizedTimelineChart implements OnDestroy {
  readonly diagnostic = input(false);
  readonly eventTime = input(0);
  readonly replayTime = input<number | null>(null);
  readonly replaySeek = output<number>();
  readonly rangeChanged = output<{ start: number; end: number }>();
  readonly showAlarms = input(false);
  readonly alarms = input<MachineAlarm[]>([]);
  readonly alarmLoading = input(false);
  readonly alarmError = input('');
  readonly alarmSelected = output<MachineAlarm>();
  readonly states = input<HistoricalStatePoint[]>([]);
  readonly stateLoading = input(false);
  readonly stateError = input('');
  readonly lanes = input<TimelineMeasurementLane[]>([]);
  readonly schedule = input<ScheduleBand[]>([]);
  readonly hasCalendar = input(false);
  readonly start = input(0);
  readonly end = input(0);
  readonly timezone = input('UTC');
  private readonly element = viewChild.required<ElementRef<HTMLElement>>('chart');
  readonly rendererFailed = signal(false);
  private readonly document = inject(DOCUMENT);
  private readonly catalog = inject(QudtCatalog);
  private chart?: EChartsType;
  private resize?: () => void;
  private theme?: MutationObserver;
  private destroyed = false;
  private zoomStart = 0;
  private zoomEnd = 100;
  private rangeKey = '';
  constructor() {
    afterNextRender(async () => {
      try {
        const [core, charts, components, renderers] = await Promise.all([
          import('echarts/core'),
          import('echarts/charts'),
          import('echarts/components'),
          import('echarts/renderers'),
        ]);
        if (this.destroyed) return;
        core.use([
          charts.CustomChart,
          charts.LineChart,
          charts.ScatterChart,
          components.GridComponent,
          components.TooltipComponent,
          components.AxisPointerComponent,
          components.DataZoomComponent,
          components.GraphicComponent,
          components.MarkLineComponent,
          renderers.CanvasRenderer,
        ]);
        this.chart = core.init(this.element().nativeElement);
        this.chart.on('datazoom', (raw: unknown) => {
          const event = raw as {
            start?: number;
            end?: number;
            batch?: { start?: number; end?: number }[];
          };
          const value = event.batch?.[0] ?? event;
          if (typeof value.start === 'number') this.zoomStart = value.start;
          if (typeof value.end === 'number') this.zoomEnd = value.end;
          this.rangeChanged.emit(this.visibleRange());
          this.updatePlayhead();
        });
        this.chart.on('click', (event) => {
          if (event.seriesName !== 'Recorded alarms') return;
          const alarm = this.alarms()[event.dataIndex];
          if (alarm) this.alarmSelected.emit(alarm);
        });
        this.chart.getZr().on('click', (event) => {
          if (
            this.replayTime() === null ||
            !this.chart ||
            event.offsetY < 28 ||
            event.offsetY > this.chart.getHeight() - 40
          )
            return;
          const at = this.chart.convertFromPixel({ xAxisIndex: 0 }, event.offsetX) as number;
          const range = this.visibleRange();
          if (Number.isFinite(at) && at >= range.start && at <= range.end)
            this.replaySeek.emit(Math.round(at));
        });
        this.resize = observeChartSize(this.element().nativeElement, () => {
          this.chart?.resize();
          this.updatePlayhead();
        });
        this.theme = new MutationObserver(() => this.render());
        this.theme.observe(this.document.documentElement, {
          attributes: true,
          attributeFilter: ['data-theme', 'style'],
        });
        this.render();
      } catch {
        if (!this.destroyed) this.rendererFailed.set(true);
      }
    });
    effect(() => {
      this.replayTime();
      this.updatePlayhead();
    });
    effect(() => {
      this.diagnostic();
      this.eventTime();
      this.showAlarms();
      this.alarms();
      this.alarmLoading();
      this.alarmError();
      this.states();
      this.stateLoading();
      this.stateError();
      this.schedule();
      this.hasCalendar();
      this.start();
      this.end();
      this.timezone();
      this.lanes().forEach((lane) => this.catalog.symbol(lane.signal.quantity?.unit));
      this.render();
    });
  }
  ngOnDestroy(): void {
    this.destroyed = true;
    this.resize?.();
    this.theme?.disconnect();
    this.chart?.dispose();
  }
  /** Update only a lightweight overlay; playback never rebuilds chart series or refetches history. */
  private updatePlayhead(): void {
    if (!this.chart || this.end() <= this.start()) return;
    const at = this.replayTime();
    const range = this.visibleRange();
    const x = at === null ? 0 : (this.chart.convertToPixel({ xAxisIndex: 0 }, at) as number);
    this.chart.setOption(
      {
        graphic: [
          {
            id: 'machine-replay-playhead',
            type: 'line',
            silent: true,
            z: 100,
            invisible: at === null || !Number.isFinite(x) || at < range.start || at > range.end,
            shape: { x1: x || 0, y1: 28, x2: x || 0, y2: this.chart.getHeight() - 40 },
            style: {
              stroke: getComputedStyle(this.element().nativeElement)
                .getPropertyValue('--tx-text-default')
                .trim(),
              lineWidth: 2,
              lineDash: [4, 3],
            },
          },
        ],
      },
      { lazyUpdate: true },
    );
  }
  visibleRange(): { start: number; end: number } {
    const span = this.end() - this.start();
    return {
      start: Math.round(this.start() + (span * this.zoomStart) / 100),
      end: Math.round(this.start() + (span * this.zoomEnd) / 100),
    };
  }
  zoomIn(): void {
    this.zoom(0.5);
  }
  zoomOut(): void {
    this.zoom(2);
  }
  focusInterval(interval: { start: number; end: number }): void {
    const window = timelineFocusWindow(interval, this.start(), this.end());
    if (!window) return;
    const span = this.end() - this.start();
    this.setZoom(
      (100 * (window.start - this.start())) / span,
      (100 * (window.end - this.start())) / span,
    );
  }
  resetZoom(): void {
    this.setZoom(0, 100);
  }
  private zoom(factor: number): void {
    const minimum =
      this.end() > this.start() ? Math.min(100, 100000 / (this.end() - this.start())) : 1;
    const span = Math.min(100, Math.max(minimum, (this.zoomEnd - this.zoomStart) * factor));
    const left = Math.max(0, Math.min(100 - span, (this.zoomStart + this.zoomEnd - span) / 2));
    this.setZoom(left, left + span);
  }
  private setZoom(start: number, end: number): void {
    this.zoomStart = start;
    this.zoomEnd = end;
    this.chart?.dispatchAction({ type: 'dataZoom', start, end });
  }
  private time(ts: number): string {
    return new Intl.DateTimeFormat(undefined, {
      timeZone: this.timezone(),
      hourCycle: 'h23',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(ts);
  }
  private render(): void {
    if (!this.chart || this.end() <= this.start()) return;
    const key = `${this.start()}:${this.end()}`;
    if (key !== this.rangeKey) {
      this.rangeKey = key;
      this.zoomStart = 0;
      this.zoomEnd = 100;
    }
    const palette = getComputedStyle(this.element().nativeElement);
    const color = (token: string) => palette.getPropertyValue(token).trim();
    const muted = color('--tx-text-muted'),
      surface = color('--tx-surface-1'),
      border = color('--tx-border-subtle');
    const stateSegments = stateHistorySegments(this.states(), this.start(), this.end());
    const lanes = this.lanes();
    const compact = this.diagnostic();
    const step = compact ? 120 : 150;
    const top = compact ? 96 : 176;
    const alarmAxis = 2 + lanes.length;
    const axes = [
      0,
      1,
      ...lanes.map((_, index) => index + 2),
      ...(this.showAlarms() ? [alarmAxis] : []),
    ];
    const height = (compact ? 110 : 190) + lanes.length * step + (this.showAlarms() ? 90 : 0);
    this.element().nativeElement.style.height = `${height}px`;
    this.chart.resize();
    const grids = [
      { left: 64, right: 18, top: 28, height: 34 },
      { left: 64, right: 18, top: compact ? 65 : 98, height: compact ? 0 : 24 },
      ...lanes.map((_, i) => ({
        left: 64,
        right: 18,
        top: top + i * step,
        height: compact ? 72 : 94,
      })),
      ...(this.showAlarms()
        ? [{ left: 64, right: 18, top: top + lanes.length * step, height: 30 }]
        : []),
    ];
    const bands = (
      name: string,
      axis: number,
      data: Array<{ start: number; end: number; label: string; fill: string; textColor: string }>,
    ): CustomSeriesOption => ({
      name,
      type: 'custom',
      xAxisIndex: axis,
      yAxisIndex: axis,
      data: data.map((b) => [b.start, b.end, 0.5]),
      encode: { x: [0, 1], y: 2 },
      renderItem: (params, api) => {
        const band = data[params.dataIndex];
        if (!band) return null;
        const left = api.coord([band.start, 0.5]),
          right = api.coord([band.end, 0.5]);
        const grid = params.coordSys as unknown as { x: number; width: number; height: number };
        const x = Math.max(grid.x, left[0]!);
        const width = Math.max(0, Math.min(grid.x + grid.width, right[0]!) - x);
        if (width < 0.5) return null;
        return {
          type: 'group',
          children: [
            {
              type: 'rect',
              shape: { x, y: left[1]! - grid.height / 2, width, height: grid.height },
              style: { fill: band.fill, stroke: surface, lineWidth: 1 },
            },
            ...(width > 90
              ? [
                  {
                    type: 'text' as const,
                    style: {
                      x: x + width / 2,
                      y: left[1]!,
                      text: band.label,
                      fill: band.textColor,
                      font: '500 10px Inter, sans-serif',
                      align: 'center' as const,
                      verticalAlign: 'middle' as const,
                    },
                    silent: true,
                  },
                ]
              : []),
          ],
        };
      },
    });
    const alarmSeries = this.showAlarms()
      ? [
          {
            name: 'Recorded alarms',
            type: 'scatter',
            xAxisIndex: alarmAxis,
            yAxisIndex: alarmAxis,
            symbol: 'diamond',
            symbolSize: 14,
            data: this.alarms().map((alarm) => ({
              value: [alarm.createdTime, 0.5],
              itemStyle: {
                color: ['CRITICAL', 'MAJOR'].includes(alarm.severity)
                  ? color('--tx-text-danger')
                  : color('--tx-text-warning'),
              },
            })),
            tooltip: {
              trigger: 'item',
              renderMode: 'richText',
              formatter: (raw: { dataIndex: number }) => {
                const alarm = this.alarms()[raw.dataIndex];
                return alarm
                  ? `${this.time(alarm.createdTime)} · Recorded\n${alarm.type}\n${alarm.severity} · ${alarm.status}`
                  : '';
              },
            },
          },
        ]
      : [];
    const series = [
      bands(
        'State',
        0,
        stateSegments.map((s) => ({
          ...s,
          label: this.stateLoading()
            ? 'Loading…'
            : this.stateError()
              ? 'Unavailable'
              : (s.state ?? 'No data'),
          fill: s.state
            ? color(`--tx-floor-${s.state.toLowerCase()}-header`)
            : color('--tx-surface-3'),
          textColor: s.state
            ? color(s.state === 'IDLE' ? '--tx-floor-idle-label' : '--tx-floor-label')
            : muted,
        })),
      ),
      bands(
        'Schedule',
        1,
        compact
          ? []
          : [
              {
                start: this.start(),
                end: this.end(),
                label: this.hasCalendar() ? 'Outside planned windows' : 'No calendar configured',
                fill: color('--tx-surface-2'),
                textColor: muted,
              },
              ...this.schedule().map((s) => ({
                ...s,
                fill: color('--tx-color-primary-strong'),
                textColor: color('--tx-text-inverse'),
              })),
            ],
      ),
      ...lanes.map((lane, i) => ({
        name: lane.signal.name,
        type: 'line' as const,
        xAxisIndex: i + 2,
        yAxisIndex: i + 2,
        showSymbol: false,
        connectNulls: false,
        smooth: false,
        ...(compact ? {} : { sampling: 'lttb' as const }),
        ...(compact && this.eventTime()
          ? {
              markLine: {
                silent: true,
                symbol: 'none',
                label: { show: false },
                lineStyle: { color: color('--tx-text-warning'), type: 'dashed' },
                data: [{ xAxis: this.eventTime() }],
              },
            }
          : {}),
        data: numericTimelineSeries(lane.samples),
        lineStyle: {
          color: compact
            ? [
                color('--tx-color-primary'),
                color('--tx-model-measurement-accent'),
                color('--tx-text-warning'),
              ][i % 3]
            : color('--tx-model-measurement-accent'),
          width: 2,
        },
        itemStyle: {
          color: compact
            ? [
                color('--tx-color-primary'),
                color('--tx-model-measurement-accent'),
                color('--tx-text-warning'),
              ][i % 3]
            : color('--tx-model-measurement-accent'),
        },
        emphasis: { disabled: true },
      })),
      ...alarmSeries,
    ];
    this.chart.setOption(
      {
        animation: false,
        grid: grids,
        graphic: [
          ...(this.showAlarms()
            ? [
                {
                  type: 'text',
                  left: 8,
                  top: top - 26 + lanes.length * step,
                  style: {
                    text: `Recorded alarms${this.alarmLoading() ? ' · Loading…' : this.alarmError() ? ' · Unavailable' : !this.alarms().length ? ' · None in range' : ''}`,
                    fill: muted,
                    font: '600 12px Inter, sans-serif',
                  },
                },
              ]
            : []),
          {
            type: 'text',
            left: 8,
            top: 8,
            style: { text: 'Asset state', fill: muted, font: '600 12px Inter, sans-serif' },
          },
          {
            type: 'text',
            left: 8,
            top: 78,
            style: {
              text: compact ? '' : 'Shift schedule',
              fill: muted,
              font: '600 12px Inter, sans-serif',
            },
          },
          ...(compact && this.element().nativeElement.clientWidth > 550
            ? lanes
                .filter((lane) => lane.samples.length)
                .map((lane) => ({
                  type: 'text',
                  right: 18,
                  top: top - 26 + lanes.indexOf(lane) * step,
                  style: {
                    text: `Last sample ${this.time(lane.samples.at(-1)!.timestamp)}`,
                    fill: muted,
                    font: '11px Inter, sans-serif',
                  },
                }))
            : []),
          ...lanes.map((lane, i) => ({
            type: 'text',
            left: 8,
            top: top - 26 + i * step,
            style: {
              text: `${lane.signal.name}${this.catalog.symbol(lane.signal.quantity?.unit) ? ' · ' + this.catalog.symbol(lane.signal.quantity?.unit) : ''}${lane.loading ? ' · Loading…' : lane.error ? ' · Unavailable' : !lane.samples.length ? ' · No data' : ''}`,
              fill: muted,
              font: '600 12px Inter, sans-serif',
            },
          })),
        ],
        xAxis: axes.map((index) => ({
          type: 'time',
          gridIndex: index,
          min: this.start(),
          max: this.end(),
          axisLine: { show: index === axes.length - 1, lineStyle: { color: border } },
          axisTick: { show: false },
          axisLabel: {
            show: index === axes.length - 1,
            color: muted,
            hideOverlap: true,
            fontSize: 10,
            formatter: (value: number) =>
              ((this.end() - this.start()) * (this.zoomEnd - this.zoomStart)) / 100 <= 120000
                ? this.time(value)
                : this.time(value).slice(0, 5),
          },
          splitLine: { show: index >= 2, lineStyle: { color: border } },
          axisPointer: {
            show: true,
            snap: false,
            label: {
              show: index === axes.length - 1,
              formatter: (p: { value: number }) => this.time(p.value),
            },
          },
        })),
        yAxis: axes.map((index) => ({
          type: 'value',
          gridIndex: index,
          ...(index < 2 || (this.showAlarms() && index === alarmAxis)
            ? { min: 0, max: 1, show: false }
            : {
                scale: true,
                axisLabel: { color: muted, fontSize: 10 },
                splitLine: { lineStyle: { color: border } },
              }),
        })),
        axisPointer: { link: [{ xAxisIndex: 'all' }] },
        dataZoom: [
          {
            type: 'slider',
            xAxisIndex: axes,
            filterMode: 'none',
            start: this.zoomStart,
            end: this.zoomEnd,
            bottom: 8,
            height: 20,
            showDetail: false,
            showDataShadow: false,
            borderColor: border,
          },
          {
            type: 'inside',
            xAxisIndex: axes,
            filterMode: 'none',
            start: this.zoomStart,
            end: this.zoomEnd,
            zoomOnMouseWheel: 'ctrl',
            moveOnMouseMove: true,
          },
        ],
        tooltip: {
          trigger: 'axis',
          renderMode: 'richText',
          backgroundColor: surface,
          borderColor: border,
          textStyle: { color: color('--tx-text-default') },
          formatter: (raw: unknown) => {
            const params = raw as Array<{
              axisValue?: number;
              seriesIndex?: number;
              data?: [number, number | null];
            }>;
            const ts = Number(params[0]?.axisValue);
            if (!Number.isFinite(ts)) return '';
            const state = stateSegments.find((s) => s.start <= ts && s.end > ts);
            const shift = this.schedule().find((s) => s.start <= ts && s.end > ts);
            const details = lanes.map((lane, i) => {
              const point = params.find((p) => p.seriesIndex === i + 2)?.data;
              const plotted = numericTimelineSeries(lane.samples);
              let preceding: [number, number | null] | undefined;
              for (const candidate of plotted) {
                if (candidate[0] > ts) break;
                preceding = candidate;
              }
              const inside =
                ts >= (plotted[0]?.[0] ?? Infinity) && ts <= (plotted.at(-1)?.[0] ?? -Infinity);
              const available = inside && preceding?.[1] !== null && typeof point?.[1] === 'number';
              const value = available ? point![1]!.toFixed(lane.signal.decimals ?? 2) : '—';
              const sampledAt = available ? ` · Sample ${this.time(point![0])}` : '';
              return `${lane.signal.name}: ${value} ${this.catalog.symbol(lane.signal.quantity?.unit)}${sampledAt}`;
            });
            return [
              this.time(ts),
              `State: ${this.stateLoading() ? 'Loading…' : this.stateError() ? 'Unavailable' : (state?.state ?? 'No data')}`,
              ...(compact
                ? []
                : [
                    `Schedule: ${shift?.label ?? (this.hasCalendar() ? 'Outside planned windows' : 'Not configured')}`,
                  ]),
              ...details,
            ].join('\n');
          },
        },
        series,
      } as EChartsCoreOption,
      true,
    );
    untracked(() => this.updatePlayhead());
  }
}
