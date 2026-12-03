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
import { stateHistorySegments, type HistoricalStatePoint } from '../model/state-history.js';
import type { EChartsType } from 'echarts/core';
import type { CustomSeriesOption } from 'echarts/charts';

@Component({
  selector: 'factory-state-history-chart',
  template: `@if (rendererFailed()) {
      <p role="status">Timeline unavailable</p>
    }
    <div
      #chart
      [hidden]="rendererFailed()"
      class="state-history-chart"
      role="img"
      aria-label="Asset state timeline. Select a segment to zoom in; use the controls to zoom out or reset."
    ></div>`,
  styles: [
    `
      :host {
        display: block;
        width: 100%;
        min-width: 0;
      }
      [hidden] {
        display: none;
      }
      p {
        font-size: 12px;
        color: var(--tx-text-muted);
      }
      .state-history-chart {
        width: 100%;
        height: 92px;
        min-height: 92px;
        cursor: zoom-in;
      }
    `,
  ],
})
export class StateHistoryChart implements OnDestroy {
  readonly rendererFailed = signal(false);
  private readonly document = inject(DOCUMENT);
  readonly samples = input<HistoricalStatePoint[]>([]);
  readonly start = input(0);
  readonly end = input(0);
  readonly zoomed = signal(false);
  private readonly chartElement = viewChild.required<ElementRef<HTMLDivElement>>('chart');
  private chart?: EChartsType;
  private observer?: () => void;
  private themeObserver?: MutationObserver;
  private destroyed = false;
  private viewStart: number | null = null;
  private viewEnd: number | null = null;
  private baseStart = 0;
  private readonly clickListener = (event: MouseEvent) => this.focusAtPointer(event);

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
          components.GridComponent,
          components.TooltipComponent,
          renderers.CanvasRenderer,
        ]);
        const element = this.chartElement().nativeElement;
        element.addEventListener('click', this.clickListener, { capture: true });
        this.chart = core.init(element);
        this.observer = observeChartSize(this.chartElement().nativeElement, () =>
          this.chart?.resize(),
        );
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
      this.samples();
      this.start();
      this.end();
      this.render();
    });
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    if (this.chart)
      this.chartElement().nativeElement.removeEventListener('click', this.clickListener, {
        capture: true,
      });
    this.observer?.();
    this.themeObserver?.disconnect();
    this.chart?.dispose();
  }

  zoomIn(): void {
    this.zoom(0.5);
  }
  zoomOut(): void {
    this.zoom(2);
  }

  focusAtPointer(event: MouseEvent): void {
    if (!this.chart) return;
    const bounds = this.chartElement().nativeElement.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    if (x < 8 || x > bounds.width - 8 || y < 18 || y > 52) return;
    const start = this.viewStart ?? this.start();
    const end = this.viewEnd ?? this.end();
    this.focus(start + ((x - 8) / (bounds.width - 16)) * (end - start));
  }

  resetZoom(): void {
    this.viewStart = null;
    this.viewEnd = null;
    this.zoomed.set(false);
    this.render();
  }

  private zoom(factor: number): void {
    if (!this.chart || this.end() <= this.start()) return;
    const start = this.viewStart ?? this.start();
    const end = this.viewEnd ?? this.end();
    const span = Math.min(this.end() - this.start(), Math.max(1_000, (end - start) * factor));
    const nextEnd = Math.min(this.end(), end);
    const nextStart = Math.max(this.start(), nextEnd - span);
    this.applyZoom(nextStart, nextStart + span);
  }

  private applyZoom(start: number, end: number): void {
    this.viewStart = start;
    this.viewEnd = end;
    this.zoomed.set(start > this.start() || end < this.end());
    this.render();
  }

  private focus(timestamp: number): void {
    const currentSpan = (this.viewEnd ?? this.end()) - (this.viewStart ?? this.start());
    const span = Math.max(1_000, currentSpan / 4);
    const start = Math.max(this.start(), Math.min(timestamp - span / 2, this.end() - span));
    this.applyZoom(start, start + span);
  }

  private render(): void {
    if (!this.chart || this.end() <= this.start()) return;
    if (this.baseStart !== this.start()) {
      this.baseStart = this.start();
      this.viewStart = null;
      this.viewEnd = null;
      this.zoomed.set(false);
    }
    const segments = stateHistorySegments(this.samples(), this.start(), this.end());
    const palette = getComputedStyle(this.chartElement().nativeElement);
    const color = (token: string) => palette.getPropertyValue(token).trim();
    const surface = color('--tx-surface-1');
    const muted = color('--tx-text-subtle');
    const border = color('--tx-border-default');
    const visibleSpan = (this.viewEnd ?? this.end()) - (this.viewStart ?? this.start());
    const series: CustomSeriesOption = {
      type: 'custom',
      data: segments.map((segment) => [segment.start, segment.end, 0.5]),
      encode: { x: [0, 1], y: 2 },
      renderItem: (params, api) => {
        const segment = segments[params.dataIndex];
        if (!segment) return null;
        const left = api.coord([segment.start, 0.5]);
        const right = api.coord([segment.end, 0.5]);
        const grid = params.coordSys as unknown as { x: number; width: number };
        const clippedLeft = Math.max(left[0]!, grid.x);
        const clippedRight = Math.min(right[0]!, grid.x + grid.width);
        const width = Math.max(0, clippedRight - clippedLeft);
        if (width < 0.5) return null;
        const fill = segment.state
          ? color(`--tx-floor-${segment.state.toLowerCase()}-header`)
          : color('--tx-surface-3');
        const children = [
          {
            type: 'rect' as const,
            shape: { x: clippedLeft, y: left[1]! - 17, width, height: 34 },
            style: { fill, stroke: surface, lineWidth: 1 },
          },
          ...(width > 70
            ? [
                {
                  type: 'text' as const,
                  style: {
                    x: clippedLeft + width / 2,
                    y: left[1]!,
                    text: segment.state ?? 'No data',
                    fill: segment.state ? color(segment.state === 'IDLE' ? '--tx-floor-idle-label' : '--tx-floor-label') : muted,
                    font: '600 10px Inter, sans-serif',
                    align: 'center' as const,
                    verticalAlign: 'middle' as const,
                  },
                  silent: true,
                },
              ]
            : []),
        ];
        return { type: 'group', children };
      },
    };
    this.chart.setOption(
      {
        animation: false,
        grid: { left: 8, right: 8, top: 5, bottom: 27 },
        xAxis: {
          type: 'time',
          min: this.viewStart ?? this.start(),
          max: this.viewEnd ?? this.end(),
          axisLine: { lineStyle: { color: border } },
          axisTick: { show: false },
          splitLine: { show: false },
          axisLabel: {
            color: muted,
            fontSize: 10,
            hideOverlap: true,
            formatter: (value: number) =>
              new Date(value).toLocaleTimeString(undefined, {
                hour: '2-digit',
                minute: '2-digit',
                ...(visibleSpan <= 120_000 ? { second: '2-digit' } : {}),
              }),
          },
        },
        yAxis: { type: 'value', min: 0, max: 1, show: false },
        tooltip: {
          backgroundColor: surface,
          borderColor: border,
          textStyle: { color: color('--tx-text-default') },
          trigger: 'item',
          formatter: (item: { dataIndex?: number }) => {
            const segment = segments[item.dataIndex ?? -1];
            if (!segment) return '';
            const time = (value: number) =>
              new Date(value).toLocaleTimeString(undefined, {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              });
            return `${segment.state ?? 'No data'}<br>${time(segment.start)}–${time(segment.end)}`;
          },
        },
        series: [series],
      },
      true,
    );
  }
}
