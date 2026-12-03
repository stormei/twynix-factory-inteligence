import { observeChartSize } from '../../shared/ui/observe-chart-size';
import {
  afterNextRender,
  Component,
  DOCUMENT,
  effect,
  ElementRef,
  inject,
  input,
  OnDestroy,
  signal,
  viewChild,
} from '@angular/core';
import type { EChartsType, EChartsCoreOption } from 'echarts/core';
import { Subscription } from 'rxjs';
import {
  ThingsBoardFactoryApi,
  type TelemetryPoint,
} from '../../core/api/thingsboard-factory-api.js';
import { QudtCatalog } from '../../shared/qudt/qudt-catalog.js';
import type { MachineDashboardWidget, TelemetryDefinition } from '../model/factory-model.js';
import { numericTrendBounds, type NumericHistoryPoint } from '../model/numeric-history.js';

@Component({
  selector: 'factory-numeric-widget',
  template: `
    @if (isHistory() && !preview() && !compact()) {
      <div class="chart-tools">
        <select
          aria-label="Measurement history range"
          [value]="minutes()"
          (change)="minutes.set(+$any($event.target).value)"
        >
          <option value="15">15 minutes</option>
          <option value="60">1 hour</option>
          <option value="480">8 hours</option>
          <option value="1440">24 hours</option>
        </select>
        <button
          type="button"
          aria-label="Refresh measurement history"
          [disabled]="loading()"
          (click)="refresh.update((value) => value + 1)"
        >
          <i class="fa-solid fa-rotate-right" aria-hidden="true"></i>
        </button>
      </div>
    }
    <div
      #chart
      class="numeric-chart"
      [hidden]="rendererFailed()"
      [class.sparkline]="compact()"
      role="img"
      [attr.aria-label]="description()"
    ></div>
    @if (rendererFailed() && !compact()) {
      <div class="chart-fallback" role="status">
        <strong>{{ fallbackValue() }}</strong
        ><span>Chart unavailable</span>
      </div>
    }
    @if (scaleNotice() && !compact()) {
      <span class="chart-note">{{ scaleNotice() }}</span>
    }
    @if (definition()?.operatingBand && !compact()) {
      <span class="chart-note"
        >Operating band {{ definition()!.operatingBand!.min }}–{{
          definition()!.operatingBand!.max
        }}
        {{ unitSymbol() }}</span
      >
    }
    @if (preview()) {
      <span class="chart-note">Preview</span>
    } @else if (error()) {
      <span class="chart-note chart-error" role="alert">{{ error() }}</span>
    } @else if (loading()) {
      <span class="chart-note" role="status">Loading history…</span>
    } @else if (isHistory() && limited()) {
      <span class="chart-note">Newest 1,000 samples · Choose a shorter range</span>
    } @else if (isHistory() && !samples().length) {
      <span class="chart-note">No recorded measurements</span>
    } @else if (!isHistory() && numericValue() === null) {
      <span class="chart-note">No current value</span>
    }
  `,
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        flex: 1 1 auto;
        width: 100%;
        min-width: 0;
        min-height: 0;
      }
      .numeric-chart {
        width: 100%;
        flex: 1 1 auto;
        min-height: 80px;
      }
      .numeric-chart[hidden] {
        display: none;
      }
      .chart-fallback {
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 8px;
        justify-content: center;
        align-items: center;
        min-height: 80px;
      }
      .chart-fallback strong {
        font-size: 28px;
      }
      .chart-fallback span {
        font-size: 11px;
        color: var(--tx-text-muted);
      }
      button:disabled {
        opacity: 0.5;
        cursor: default;
      }
      .numeric-chart.sparkline {
        min-height: 48px;
        height: 48px;
        flex: none;
      }
      .chart-tools {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        align-items: center;
      }
      select,
      button {
        background: var(--tx-surface-1);
        color: var(--tx-text-default);
        border: 1px solid var(--tx-border-default);
        border-radius: 4px;
        padding: 5px;
        font: inherit;
        font-size: 11px;
      }
      button {
        cursor: pointer;
      }
      .chart-note {
        display: block;
        color: var(--tx-text-subtle);
        font-size: 11px;
        text-align: center;
        min-height: 14px;
      }
      .chart-error {
        color: var(--tx-state-fault-text);
      }
    `,
  ],
})
export class NumericWidget implements OnDestroy {
  readonly widget = input.required<MachineDashboardWidget>();
  readonly definition = input<TelemetryDefinition | null>(null);
  readonly machineId = input('');
  readonly point = input<TelemetryPoint | null>(null);
  readonly preview = input(false);
  readonly compact = input(false);
  protected readonly minutes = signal(15);
  protected readonly refresh = signal(0);
  protected readonly rendererFailed = signal(false);
  protected fallbackValue() {
    const value = this.numericValue();
    return this.preview()
      ? 'Preview unavailable'
      : value === null
        ? 'No current value'
        : this.format(value);
  }
  protected readonly samples = signal<NumericHistoryPoint[]>([]);
  protected readonly loading = signal(false);
  protected readonly limited = signal(false);
  protected readonly error = signal('');
  private readonly api = inject(ThingsBoardFactoryApi);
  private readonly units = inject(QudtCatalog);
  private readonly document = inject(DOCUMENT);
  private readonly element = viewChild.required<ElementRef<HTMLDivElement>>('chart');
  private chart?: EChartsType;
  private observer?: () => void;
  private themeObserver?: MutationObserver;
  private request?: Subscription;
  private destroyed = false;
  private from = 0;
  private to = 0;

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
          charts.GaugeChart,
          charts.LineChart,
          charts.BarChart,
          components.GridComponent,
          components.GraphicComponent,
          components.TooltipComponent,
          components.DataZoomComponent,
          components.MarkAreaComponent,
          renderers.CanvasRenderer,
        ]);
        this.chart = core.init(this.element().nativeElement);
        this.observer = observeChartSize(this.element().nativeElement, () => {
          this.chart?.resize();
          this.render();
        });
        this.themeObserver = new MutationObserver(() => this.render());
        this.themeObserver.observe(this.document.documentElement, {
          attributes: true,
          attributeFilter: ['data-theme', 'style'],
        });
        this.render();
      } catch {
        if (!this.destroyed) this.rendererFailed.set(true);
      }
    });
    effect(() => {
      const definition = this.definition();
      const id = this.machineId();
      const type = this.widget().type;
      const minutes = this.minutes();
      this.refresh();
      const preview = this.preview();
      this.request?.unsubscribe();
      this.samples.set([]);
      this.error.set('');
      this.limited.set(false);
      this.loading.set(false);
      if (!definition || !id || preview || !['trend', 'areaTrend', 'barChart'].includes(type))
        return;
      this.to = Date.now();
      this.from = this.to - minutes * 60_000;
      this.loading.set(true);
      this.request = this.api.loadMeasurementHistory(definition, id, this.from, this.to).subscribe({
        next: (history) => {
          this.samples.set(history.samples);
          this.limited.set(history.limited);
          this.loading.set(false);
        },
        error: () => {
          this.error.set('Could not load history');
          this.loading.set(false);
        },
      });
    });
    effect(() => {
      this.widget();
      this.definition();
      this.point();
      this.preview();
      this.samples();
      this.units.units();
      this.render();
    });
  }
  protected isHistory(): boolean {
    return ['trend', 'areaTrend', 'barChart'].includes(this.widget().type);
  }
  protected numericValue(): number | null {
    const value = this.point()?.value;
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
  }
  protected scaleNotice(): string {
    if (this.preview() || this.isHistory()) return '';
    const value = this.numericValue();
    const min = this.widget().min ?? this.definition()?.range?.min ?? 0;
    const max = this.widget().max ?? this.definition()?.range?.max ?? 100;
    if (value === null || !Number.isFinite(min) || !Number.isFinite(max) || max <= min) return '';
    if (value >= min && value <= max) return '';
    // This describes the gauge's presentation scale, never an industrial alarm or state.
    return `${value > max ? 'Above' : 'Below'} display scale · ${min}–${max} ${this.unitSymbol()}`.trim();
  }
  protected description(): string {
    const value = this.numericValue();
    return `${this.widget().title || this.definition()?.name || 'Measurement'}: ${this.preview() ? 'sample preview' : value === null ? 'No current value' : this.format(value)}${this.isHistory() ? (this.compact() ? '. Recent measurement trend.' : '. History supports zoom with the slider.') : ''}${this.scaleNotice() ? `. ${this.scaleNotice()}.` : ''}`;
  }
  protected unitSymbol() {
    return this.units.symbol(this.definition()?.quantity?.unit);
  }
  private format(value: number): string {
    const decimals = Math.max(0, Math.min(10, this.definition()?.decimals ?? 1));
    return `${value.toFixed(decimals)} ${this.units.symbol(this.definition()?.quantity?.unit)}`.trim();
  }
  private render(): void {
    if (!this.chart) return;
    const widget = this.widget();
    const definition = this.definition();
    const style = getComputedStyle(this.element().nativeElement);
    const color = (token: string) => style.getPropertyValue(token).trim();
    const accent = color('--tx-model-measurement-accent');
    const text = color('--tx-text-default');
    const muted = color('--tx-text-subtle');
    const border = color('--tx-border-default');
    const min = widget.min ?? definition?.range?.min ?? 0;
    const max = widget.max ?? definition?.range?.max ?? 100;
    const validRange = max > min;
    const value = this.preview() ? min + (max - min) * 0.62 : this.numericValue();
    const option: EChartsCoreOption = {
      animation: false,
      textStyle: { fontFamily: 'Inter, sans-serif', color: text },
    };
    if (this.isHistory()) {
      const end = this.preview() ? Date.now() : Math.max(this.to, this.point()?.timestamp ?? 0);
      const start = this.preview() ? end - 900_000 : this.from;
      const samples = this.preview()
        ? Array.from({ length: 30 }, (_, index) => ({
            timestamp: start + index * 30_000,
            value: min + (max - min) * (0.5 + Math.sin(index / 3) * 0.2),
          }))
        : [...this.samples()];
      const live = this.point();
      if (
        !this.preview() &&
        live &&
        typeof live.value === 'number' &&
        live.timestamp > (samples.at(-1)?.timestamp ?? this.to)
      )
        samples.push({ timestamp: live.timestamp, value: live.value });
      const data: Array<[number, number | null]> = [];
      samples.forEach((sample, index) => {
        const previous = samples[index - 1];
        // Break the visual line across long sample gaps instead of implying continuous readings.
        if (previous && sample.timestamp - previous.timestamp > 60_000)
          data.push([previous.timestamp + 1, null]);
        data.push([sample.timestamp, sample.value]);
      });
      Object.assign(option, {
        grid: this.compact()
          ? { left: 2, right: 2, top: 6, bottom: 6 }
          : { left: 46, right: 14, top: 18, bottom: 48 },
        tooltip: {
          trigger: 'axis',
          renderMode: 'richText',
          backgroundColor: color('--tx-surface-1'),
          borderColor: border,
          textStyle: { color: text },
          valueFormatter: (value: unknown) =>
            typeof value === 'number' ? this.format(value) : 'No data',
        },
        xAxis: {
          type: 'time',
          show: !this.compact(),
          min: start,
          max: end,
          axisLabel: { color: muted, hideOverlap: true },
          axisLine: { lineStyle: { color: border } },
          splitLine: { show: false },
        },
        yAxis: {
          type: 'value',
          show: !this.compact(),
          name: this.units.symbol(definition?.quantity?.unit),
          nameTextStyle: { color: muted },
          axisLabel: { color: muted },
          splitLine: { lineStyle: { color: border } },
          ...numericTrendBounds(samples, definition?.range),
        },
        dataZoom: this.compact()
          ? []
          : [
              { type: 'inside', filterMode: 'none' },
              {
                type: 'slider',
                height: 16,
                bottom: 4,
                showDetail: false,
                borderColor: border,
                textStyle: { color: muted },
              },
            ],
        series: [
          {
            type: widget.type === 'barChart' ? 'bar' : 'line',
            ...(definition?.operatingBand
              ? {
                  markArea: {
                    silent: true,
                    itemStyle: { color: accent, opacity: 0.08 },
                    data: [
                      [
                        { yAxis: definition.operatingBand.min },
                        { yAxis: definition.operatingBand.max },
                      ],
                    ],
                  },
                }
              : {}),
            data,
            connectNulls: false,
            showSymbol: samples.length < 2,
            smooth: false,
            lineStyle: { width: 2 },
            itemStyle: { color: accent },
            ...(widget.type === 'areaTrend' ? { areaStyle: { opacity: 0.15 } } : {}),
          },
        ],
      });
    } else if (widget.type === 'linearGauge') {
      Object.assign(option, {
        grid: { left: 14, right: 14, top: 68, bottom: 40 },
        xAxis: {
          type: 'value',
          min: 0,
          max: validRange ? max - min : 1,
          axisLabel: { color: muted, formatter: (value: number) => String(value + min) },
          splitLine: { show: false },
        },
        yAxis: { type: 'category', data: [''], show: false },
        series: [
          {
            type: 'bar',
            data:
              value === null || !validRange ? [] : [Math.max(0, Math.min(max - min, value - min))],
            barWidth: 22,
            showBackground: true,
            backgroundStyle: { color: color('--tx-surface-3') },
            itemStyle: { color: accent, borderRadius: 4 },
          },
        ],
        graphic: [
          {
            type: 'text',
            left: 'center',
            top: 24,
            style: {
              text: value === null ? '—' : this.format(value),
              fill: text,
              font: '600 24px Inter',
            },
          },
        ],
      });
    } else {
      const ring = widget.type === 'ringGauge';
      const height = this.element().nativeElement.clientHeight;
      const compact = height < 140;
      const sparseLabels = height < 220;
      Object.assign(option, {
        series: [
          {
            type: 'gauge',
            min,
            max: validRange ? max : min + 1,
            startAngle: ring ? 90 : 210,
            endAngle: ring ? -270 : -30,
            radius: '85%',
            splitNumber: 4,
            center: ['50%', '52%'],
            axisLine: {
              lineStyle: {
                width: ring ? 14 : 10,
                color:
                  definition?.operatingBand && validRange
                    ? [
                        [
                          Math.max(
                            0,
                            Math.min(1, (definition.operatingBand.min! - min) / (max - min)),
                          ),
                          color('--tx-surface-3'),
                        ],
                        [
                          Math.max(
                            0,
                            Math.min(1, (definition.operatingBand.max! - min) / (max - min)),
                          ),
                          accent,
                        ],
                        [1, color('--tx-surface-3')],
                      ]
                    : [[1, color('--tx-surface-3')]],
              },
            },
            progress: {
              show: value !== null && validRange,
              roundCap: true,
              width: ring ? 14 : 10,
              itemStyle: { color: accent },
            },
            pointer: {
              show: !ring && value !== null && validRange,
              length: '52%',
              width: 4,
              itemStyle: { color: accent },
            },
            axisTick: { show: !ring, splitNumber: 3, length: 3, lineStyle: { color: muted } },
            splitLine: { show: !ring, length: 10, lineStyle: { color: muted } },
            axisLabel: {
              show: !ring,
              distance: 12,
              color: muted,
              fontSize: 10,
              // Small dials prioritize endpoints and midpoint over crowded scale labels.
              formatter: (tick: number) =>
                sparseLabels &&
                tick !== min &&
                tick !== max &&
                Math.abs(tick - (min + max) / 2) > (max - min) * 1e-8
                  ? ''
                  : String(tick),
            },
            title: { show: false },
            detail: {
              offsetCenter: [0, ring ? '0%' : '65%'],
              fontSize: compact ? 16 : 22,
              color: text,
              formatter: () => (value === null ? '—' : this.format(value)),
            },
            data: [
              { value: value === null || !validRange ? min : Math.max(min, Math.min(max, value)) },
            ],
          },
        ],
      });
    }
    this.chart.setOption(option, { notMerge: false, replaceMerge: ['series'], lazyUpdate: true });
  }
  ngOnDestroy(): void {
    this.destroyed = true;
    this.request?.unsubscribe();
    this.observer?.();
    this.themeObserver?.disconnect();
    this.chart?.dispose();
  }
}
