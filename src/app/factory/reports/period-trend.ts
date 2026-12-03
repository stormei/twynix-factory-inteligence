import { observeChartSize } from '../../shared/ui/observe-chart-size';
import { reportPeriodSeries } from '../model/report-period-series';
import {
  Component,
  computed,
  DestroyRef,
  DOCUMENT,
  ElementRef,
  afterRenderEffect,
  effect,
  inject,
  input,
  signal,
  output,
  viewChild,
} from '@angular/core';
import type { EChartsType } from 'echarts/core';
import type { DailyAvailability } from '../model/daily-availability';

@Component({
  selector: 'factory-period-trend',
  template: `@if (hasValues()) {
      <header>
        <h2>Availability by day</h2>
        @if (reports().some(unavailable)) {
          <span>Gaps indicate unavailable results</span>
        }
      </header>
    }
    @if (!hasValues()) {
      <p role="status">{{ unavailableLabel() }}</p>
    }
    @if (rendererFailed()) {
      <p role="status">Chart unavailable · Report results are shown below</p>
    }
    <div
      [hidden]="!hasValues() || rendererFailed()"
      #plot
      role="img"
      aria-label="Daily availability trend. Exact daily values are in the table below; coverage is available in report details."
    ></div>`,
  styles: [
    `
      :host {
        display: block;
        padding: 16px;
        border-bottom: 1px solid var(--tx-border-default);
      }
      header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
      }
      h2 {
        font-size: 14px;
        margin: 0;
      }
      span {
        font-size: 12px;
        color: var(--tx-text-muted);
      }
      p {
        font-size: 12px;
        color: var(--tx-text-muted);
        margin: 8px 0 0;
      }
      div[hidden] {
        display: none;
      }
      div {
        height: 170px;
        width: 100%;
      }
    `,
  ],
})
export class PeriodTrend {
  readonly unavailable = (report: DailyAvailability) => !report.availabilityValid;
  readonly reports = input.required<DailyAvailability[]>();
  readonly days = input(7);
  readonly hasValues = computed(() =>
    reportPeriodSeries(this.reports(), this.days()).some((p) => p.value !== null),
  );
  readonly unavailableLabel = computed(() =>
    this.reports().length && this.reports().every((report) => report.status === 'NO_PLANNED_TIME')
      ? 'Reported days were not scheduled. No availability percentage applies.'
      : 'No complete availability percentages for this period. See coverage in the results below.',
  );
  readonly selected = output<DailyAvailability>();
  private readonly plot = viewChild.required<ElementRef<HTMLDivElement>>('plot');
  private readonly document = inject(DOCUMENT);
  readonly rendererFailed = signal(false);
  private chart?: EChartsType;
  private destroyed = false;
  private initializing = false;
  constructor() {
    const destroy = inject(DestroyRef);
    effect(() => {
      this.reports();
      this.days();
      this.render();
    });
    afterRenderEffect(() => {
      if (!this.hasValues() || this.chart || this.initializing) return;
      this.initializing = true;
      void (async () => {
        try {
          const [core, charts, components, renderer] = await Promise.all([
            import('echarts/core'),
            import('echarts/charts'),
            import('echarts/components'),
            import('echarts/renderers'),
          ]);
          if (this.destroyed || !this.hasValues() || this.plot().nativeElement.clientWidth <= 0)
            return;
          core.use([
            charts.LineChart,
            components.GridComponent,
            components.TooltipComponent,
            renderer.CanvasRenderer,
          ]);
          this.chart = core.init(this.plot().nativeElement);
          const stopResize = observeChartSize(this.plot().nativeElement, () =>
            this.chart?.resize(),
          );
          const theme = new MutationObserver(() => this.render());
          theme.observe(this.document.documentElement, {
            attributes: true,
            attributeFilter: ['data-theme', 'style'],
          });
          destroy.onDestroy(() => {
            stopResize();
            theme.disconnect();
          });
          this.chart.on('click', (event) => {
            const report = this.reports().find((r) => r.periodId === event.name);
            if (report) this.selected.emit(report);
          });
          this.render();
        } catch {
          if (!this.destroyed) this.rendererFailed.set(true);
        } finally {
          this.initializing = false;
        }
      })();
    });
    destroy.onDestroy(() => {
      this.destroyed = true;
      this.chart?.dispose();
    });
  }
  private render() {
    if (!this.chart) return;
    const reports = this.reports();
    const series = reportPeriodSeries(reports, this.days());
    const dates = series.map((point) => point.date);
    const style = getComputedStyle(this.plot().nativeElement);
    const color = (key: string) => style.getPropertyValue(key).trim();
    this.chart.setOption(
      {
        animation: false,
        grid: { left: 46, right: 16, top: 16, bottom: 28 },
        tooltip: {
          trigger: 'axis',
          renderMode: 'richText',
          valueFormatter: (v: unknown) =>
            typeof v === 'number' ? v.toFixed(1) + '%' : 'No valid result',
        },
        xAxis: {
          type: 'category',
          data: dates,
          axisLabel: { color: color('--tx-text-muted'), formatter: (v: string) => v.slice(5) },
          axisLine: { lineStyle: { color: color('--tx-border-default') } },
        },
        yAxis: {
          type: 'value',
          min: 0,
          max: 100,
          axisLabel: { formatter: '{value}%', color: color('--tx-text-muted') },
          splitLine: { lineStyle: { color: color('--tx-border-default') } },
        },
        series: [
          {
            type: 'line',
            connectNulls: false,
            symbolSize: 7,
            itemStyle: { color: color('--tx-model-measurement-accent') },
            data: series.map((point) => point.value),
          },
        ],
      },
      true,
    );
  }
}
