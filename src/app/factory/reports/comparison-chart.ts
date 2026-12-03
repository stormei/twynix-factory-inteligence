import {
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { EChartsType } from 'echarts/core';
import { observeChartSize } from '../../shared/ui/observe-chart-size';
import {
  comparisonChartRows,
  comparisonChartUnavailable,
  type AssetComparisonRow,
  type ComparisonMetric,
} from '../model/asset-comparison';
import { MatButtonModule } from '@angular/material/button';

@Component({
  selector: 'factory-comparison-chart',
  imports: [MatButtonModule],
  template: `
    <div class="chart-scroll" [hidden]="!plotted().length || rendererFailed()">
      <div #plot role="img" [attr.aria-label]="chartLabel()"></div>
    </div>
    @if (rendererFailed()) {
      <p class="empty" role="status">
        Chart unavailable.
        <button mat-button type="button" (click)="tableRequested.emit()">View results table</button>
      </p>
    } @else if (!plotted().length) {
      <p class="empty" role="status">
        {{
          metric() === 'availability'
            ? 'No complete availability results for this day.'
            : 'No scheduled-time results for this day.'
        }}
      </p>
    }
    @if (unavailable().length) {
      <section class="unavailable" aria-label="Results excluded from this chart">
        <h3>
          Other results <span>{{ unavailable().length }}</span>
        </h3>
        @for (row of unavailable(); track row.id) {
          <div class="result">
            <span>{{ row.name }}</span
            ><span class="status">{{ row.status }}</span>
            @if (row.report) {
              <button
                mat-button
                type="button"
                (click)="selected.emit(row)"
                [attr.aria-label]="'View daily report for ' + row.name"
              >
                View report
              </button>
            }
          </div>
        }
      </section>
    }
    @if (plotted().length && !rendererFailed()) {
      <p class="hint">
        Select a bar to open its daily report.
        <button mat-button type="button" (click)="tableRequested.emit()">Exact values</button>
      </p>
    }
  `,
  styles: `
    :host {
      display: block;
      background: var(--tx-surface-1);
      border: 1px solid var(--tx-border-default);
      border-radius: 4px;
    }
    .chart-scroll {
      max-height: 640px;
      overflow: auto;
    }
    .chart-scroll[hidden] {
      display: none;
    }
    [role='img'] {
      width: 100%;
      min-height: 160px;
    }
    .unavailable {
      padding: 16px 20px;
      border-top: 1px solid var(--tx-border-default);
    }
    h3 {
      margin: 0 0 12px;
      font-size: 12px;
      color: var(--tx-text-muted);
      font-weight: 600;
    }
    h3 span {
      margin-left: 8px;
      font-weight: 400;
    }
    .result {
      display: flex;
      align-items: center;
      gap: 12px;
      font-size: 13px;
      min-height: 40px;
    }
    .result > span:first-child {
      flex: 1;
      overflow-wrap: anywhere;
    }
    .status {
      color: var(--tx-text-muted);
      font-size: 12px;
    }
    .hint,
    .empty {
      margin: 0;
      padding: 12px 20px;
      font-size: 12px;
      color: var(--tx-text-muted);
    }
    .hint {
      border-top: 1px solid var(--tx-border-default);
    }
    .hint button {
      font-size: 12px;
    }
    @media (max-width: 480px) {
      .result {
        flex-wrap: wrap;
      }
      .result > span:first-child {
        flex-basis: 100%;
      }
    }
  `,
})
export class ComparisonChart {
  readonly rows = input.required<AssetComparisonRow[]>();
  readonly metric = input<ComparisonMetric>('availability');
  readonly selected = output<AssetComparisonRow>();
  readonly tableRequested = output();
  readonly plotted = computed(() => comparisonChartRows(this.rows(), this.metric()));
  readonly unavailable = computed(() => comparisonChartUnavailable(this.rows(), this.metric()));
  readonly chartLabel = computed(
    () =>
      `${this.metric() === 'availability' ? 'Finalized availability percentages' : 'Scheduled time by running, downtime and no data'} for ${this.plotted().length} assets. Use Exact values for the accessible results table.`,
  );
  readonly rendererFailed = signal(false);
  private readonly plot = viewChild.required<ElementRef<HTMLDivElement>>('plot');
  private readonly document = inject(DOCUMENT);
  private readonly destroy = inject(DestroyRef);
  private chart?: EChartsType;
  private readonly injector = inject(Injector);
  private resize?: () => void;
  private theme?: MutationObserver;
  private initializing = false;
  private mounted = false;
  private destroyed = false;
  constructor() {
    this.destroy.onDestroy(() => {
      this.destroyed = true;
      this.resize?.();
      this.theme?.disconnect();
      this.chart?.dispose();
    });
    afterNextRender(() => {
      this.mounted = true;
      void this.initialize();
    });
    effect(() => {
      this.rows();
      this.metric();
      if (this.chart) this.render();
      else if (this.mounted && this.plotted().length)
        afterNextRender(() => void this.initialize(), { injector: this.injector });
    });
  }
  private async initialize() {
    if (this.initializing || this.chart || this.destroyed || !this.plotted().length) return;
    this.initializing = true;
    try {
      const [core, charts, components, renderer] = await Promise.all([
        import('echarts/core'),
        import('echarts/charts'),
        import('echarts/components'),
        import('echarts/renderers'),
      ]);
      if (this.destroyed || !this.plotted().length || this.plot().nativeElement.clientWidth <= 0)
        return;
      core.use([
        charts.BarChart,
        components.GridComponent,
        components.TooltipComponent,
        components.LegendComponent,
        renderer.CanvasRenderer,
      ]);
      this.chart = core.init(this.plot().nativeElement);
      this.resize = observeChartSize(this.plot().nativeElement, () => this.render());
      this.theme = new MutationObserver(() => this.render());
      this.theme.observe(this.document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme', 'style'],
      });
      this.chart.on('click', (event) => {
        const row = this.plotted().find((item) => item.id === event.name);
        if (row) this.selected.emit(row);
      });
      this.render();
    } catch {
      if (!this.destroyed) this.rendererFailed.set(true);
    } finally {
      this.initializing = false;
    }
  }
  private render() {
    if (!this.chart) return;
    const rows = this.plotted();
    const availability = this.metric() === 'availability';
    this.plot().nativeElement.style.height = `${Math.max(160, 84 + rows.length * 46)}px`;
    this.chart.resize();
    const style = getComputedStyle(this.plot().nativeElement);
    const color = (token: string) => style.getPropertyValue(token).trim();
    const names = new Map(rows.map((row) => [row.id, row.name]));
    const labelWidth = Math.min(220, Math.max(88, this.plot().nativeElement.clientWidth * 0.28));
    const value = (seconds: number) => Math.round(seconds / 36) / 100;
    const series = availability
      ? [
          {
            name: 'Availability',
            type: 'bar',
            barMaxWidth: 22,
            itemStyle: {
              color: color('--tx-model-measurement-accent'),
              borderRadius: [0, 3, 3, 0],
            },
            label: {
              show: true,
              position: 'right',
              color: color('--tx-text-default'),
              formatter: (raw: { value: number }) => raw.value.toFixed(1) + '%',
            },
            data: rows.map((row) => row.report!.availabilityPercent),
          },
        ]
      : [
          {
            name: 'Running',
            field: 'uptimeSeconds' as const,
            color: color('--tx-availability-running'),
          },
          {
            name: 'Downtime',
            field: 'downtimeSeconds' as const,
            color: color('--tx-availability-downtime'),
          },
          {
            name: 'No data',
            field: 'unknownSeconds' as const,
            color: color('--tx-availability-unknown'),
          },
        ].map((part) => ({
          name: part.name,
          type: 'bar',
          stack: 'scheduled',
          barMaxWidth: 22,
          itemStyle: { color: part.color },
          data: rows.map((row) => value(row.report![part.field])),
        }));
    this.chart.setOption(
      {
        animation: false,
        grid: {
          left: labelWidth,
          right: availability ? 68 : 24,
          top: availability ? 20 : 44,
          bottom: 28,
        },
        legend: availability
          ? { show: false }
          : { top: 10, textStyle: { color: color('--tx-text-default') } },
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          renderMode: 'richText',
          formatter: (raw: unknown) => {
            const items = raw as { name: string; seriesName: string; value: number }[];
            const row = rows.find((row) => row.id === items[0]?.name);
            return `${names.get(items[0]?.name ?? '') ?? ''}\n${row?.report?.periodId ?? ''} · ${row?.report?.timezone ?? ''}\n${items.map((item) => `${item.seriesName}: ${item.value.toFixed(availability ? 1 : 2)}${availability ? '%' : ' h'}`).join('\n')}${row?.report?.coveragePercent !== undefined ? '\nCoverage: ' + row.report.coveragePercent.toFixed(1) + '%' : ''}`;
          },
        },
        xAxis: {
          type: 'value',
          min: 0,
          ...(availability ? { max: 100 } : {}),
          axisLabel: {
            color: color('--tx-text-muted'),
            formatter: availability ? '{value}%' : '{value} h',
          },
          splitLine: { lineStyle: { color: color('--tx-border-subtle') } },
        },
        yAxis: {
          type: 'category',
          inverse: true,
          data: rows.map((row) => row.id),
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: {
            color: color('--tx-text-default'),
            width: labelWidth - 20,
            overflow: 'truncate',
            formatter: (id: string) => names.get(id) ?? id,
          },
        },
        series,
      },
      true,
    );
  }
}
