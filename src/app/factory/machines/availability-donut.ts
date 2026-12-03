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
  viewChild,
} from '@angular/core';
import type { EChartsType } from 'echarts/core';

export interface AvailabilitySlice {
  label: string;
  seconds: number;
  kind: string;
}

/** Presentation of authoritative duration totals, never an availability calculator. */
@Component({
  selector: 'factory-availability-donut',
  template: '<div #chart class="chart" aria-hidden="true"></div>',
  styles: [
    ':host { display: block; width: 100%; height: 100%; } .chart { width: 100%; height: 100%; }',
  ],
})
export class AvailabilityDonut implements OnDestroy {
  readonly slices = input<AvailabilitySlice[]>([]);
  readonly highlighted = input<string | null>(null);
  private readonly element = viewChild.required<ElementRef<HTMLDivElement>>('chart');
  private readonly document = inject(DOCUMENT);
  private chart?: EChartsType;
  private resizeObserver?: () => void;
  private themeObserver?: MutationObserver;
  private destroyed = false;
  constructor() {
    afterNextRender(async () => {
      try {
        const [core, charts, renderers] = await Promise.all([
          import('echarts/core'),
          import('echarts/charts'),
          import('echarts/renderers'),
        ]);
        if (this.destroyed) return;
        core.use([charts.PieChart, renderers.CanvasRenderer]);
        this.chart = core.init(this.element().nativeElement);
        this.resizeObserver = observeChartSize(this.element().nativeElement, () =>
          this.chart?.resize(),
        );
        this.themeObserver = new MutationObserver(() => this.render());
        this.themeObserver.observe(this.document.documentElement, {
          attributes: true,
          attributeFilter: ['data-theme', 'style'],
        });
        this.render();
      } catch {
        /* The owning availability widget retains authoritative values. */
      }
    });
    effect(() => {
      this.slices();
      this.highlighted();
      this.render();
    });
  }
  private render(): void {
    if (!this.chart) return;
    const style = getComputedStyle(this.element().nativeElement);
    const color = (token: string) => style.getPropertyValue(token).trim();
    const tokens: Record<string, string> = {
      uptime: '--tx-availability-running',
      downtime: '--tx-availability-downtime',
      unknown: '--tx-availability-unknown',
      pending: '--tx-availability-pending',
    };
    const slices = this.slices().filter((s) => s.seconds > 0);
    this.chart.setOption(
      {
        animation: false,
        series: [
          {
            type: 'pie',
            radius: ['76%', '95%'],
            center: ['50%', '50%'],
            startAngle: 90,
            clockwise: true,
            silent: true,
            label: { show: false },
            labelLine: { show: false },
            data: slices.length
              ? slices.map((s) => ({
                  name: s.label,
                  value: s.seconds,
                  itemStyle: {
                    color: color(tokens[s.kind]),
                    borderColor: color('--tx-surface-1'),
                    borderWidth: 3,
                    borderRadius: 4,
                    opacity: this.highlighted() && this.highlighted() !== s.kind ? 0.28 : 1,
                    ...(s.kind === 'unknown' || s.kind === 'pending'
                      ? {
                          decal: {
                            symbol: 'rect',
                            dashArrayX: [1, 0],
                            dashArrayY: [3, 4],
                            rotation: s.kind === 'unknown' ? -Math.PI / 4 : 0,
                            color: 'rgba(255,255,255,0.25)',
                          },
                        }
                      : {}),
                  },
                }))
              : [{ value: 1, itemStyle: { color: color('--tx-border-subtle') } }],
          },
        ],
      },
      true,
    );
  }
  ngOnDestroy(): void {
    this.destroyed = true;
    this.resizeObserver?.();
    this.themeObserver?.disconnect();
    this.chart?.dispose();
  }
}
