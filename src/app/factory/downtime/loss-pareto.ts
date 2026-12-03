import { observeChartSize } from '../../shared/ui/observe-chart-size';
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
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { EChartsType } from 'echarts/core';
import { lossPareto, type LossGroup } from '../model/loss-pareto';

@Component({
  selector: 'factory-loss-pareto',
  template: `@if (rendererFailed()) {
      <p role="status">Chart unavailable · Use the reason list below</p>
    }
    <div
      [hidden]="rendererFailed()"
      #plot
      role="img"
      aria-label="Downtime Pareto: reasons ranked by duration, with cumulative share. Select a duration bar to investigate. Exact durations and reason links follow below."
    ></div>`,
  styles: [
    ':host { display:block; } div { height:300px; width:100%; } [hidden] { display:none; } p { font-size:12px; color:var(--tx-text-muted); }',
  ],
})
export class LossPareto {
  readonly groups = input.required<LossGroup[]>();
  readonly selected = output<string | null>();
  private readonly ranked = computed(() => lossPareto(this.groups()));
  private readonly plot = viewChild.required<ElementRef<HTMLDivElement>>('plot');
  private readonly document = inject(DOCUMENT);
  readonly rendererFailed = signal(false);
  private chart?: EChartsType;
  private destroyed = false;
  private initializing = false;
  private resize?: () => void;
  private theme?: MutationObserver;
  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.resize?.();
      this.theme?.disconnect();
      this.chart?.dispose();
    });
    effect(() => {
      this.ranked();
      this.render();
    });
    afterRenderEffect(() => {
      if (this.chart || this.initializing) return;
      this.initializing = true;
      void (async () => {
        try {
          const [core, charts, components, renderer] = await Promise.all([
            import('echarts/core'),
            import('echarts/charts'),
            import('echarts/components'),
            import('echarts/renderers'),
          ]);
          if (this.destroyed) return;
          core.use([
            charts.BarChart,
            charts.LineChart,
            components.GridComponent,
            components.TooltipComponent,
            components.LegendComponent,
            renderer.CanvasRenderer,
          ]);
          this.chart = core.init(this.plot().nativeElement);
          this.resize = observeChartSize(this.plot().nativeElement, () => this.chart?.resize());
          this.theme = new MutationObserver(() => this.render());
          this.theme.observe(this.document.documentElement, {
            attributes: true,
            attributeFilter: ['data-theme', 'style'],
          });
          this.chart.on('click', (event) => {
            if (event.seriesIndex === 0 && typeof event.dataIndex === 'number') {
              const row = this.ranked()[event.dataIndex];
              if (row) this.selected.emit(row.reasonId);
            }
          });
          this.render();
        } catch {
          if (!this.destroyed) this.rendererFailed.set(true);
        }
      })();
    });
  }
  private render() {
    if (!this.chart) return;
    const rows = this.ranked();
    const style = getComputedStyle(this.plot().nativeElement);
    const color = (key: string) => style.getPropertyValue(key).trim();
    this.chart.setOption(
      {
        animation: false,
        grid: { left: 56, right: 52, top: 44, bottom: 56 },
        legend: {
          data: ['Duration', 'Cumulative share'],
          textStyle: { color: color('--tx-text-muted') },
        },
        tooltip: {
          trigger: 'axis',
          renderMode: 'richText',
        },
        xAxis: {
          type: 'category',
          data: rows.map((row) => row.label),
          axisLabel: {
            color: color('--tx-text-muted'),
            width: 90,
            overflow: 'truncate',
            interval: 0,
          },
          axisLine: { lineStyle: { color: color('--tx-border-default') } },
        },
        yAxis: [
          {
            type: 'value',
            name: 'Minutes',
            nameTextStyle: { color: color('--tx-text-muted') },
            axisLabel: { color: color('--tx-text-muted') },
            splitLine: { lineStyle: { color: color('--tx-border-default') } },
          },
          {
            type: 'value',
            min: 0,
            max: 100,
            axisLabel: { formatter: '{value}%', color: color('--tx-text-muted') },
            splitLine: { show: false },
          },
        ],
        series: [
          {
            name: 'Duration',
            type: 'bar',
            tooltip: {
              valueFormatter: (value: unknown) =>
                typeof value === 'number' ? value.toFixed(1) + ' min' : '—',
            },
            barMaxWidth: 64,
            data: rows.map((row) => ({
              value: row.seconds / 60,
              itemStyle: {
                color: color(row.reasonId ? '--tx-model-measurement-accent' : '--tx-text-muted'),
                borderRadius: [3, 3, 0, 0],
              },
            })),
          },
          {
            name: 'Cumulative share',
            type: 'line',
            tooltip: {
              valueFormatter: (value: unknown) =>
                typeof value === 'number' ? value.toFixed(1) + '%' : '—',
            },
            yAxisIndex: 1,
            symbolSize: 7,
            lineStyle: { width: 2, color: color('--tx-color-warning') || '#e59a20' },
            itemStyle: { color: color('--tx-color-warning') || '#e59a20' },
            data: rows.map((row) => row.cumulativePercent),
          },
        ],
      },
      true,
    );
  }
}
