import {
  afterNextRender,
  Component,
  DestroyRef,
  ElementRef,
  effect,
  inject,
  untracked,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import type { DataSet } from 'vis-data';
import type { DataItem, Timeline } from 'vis-timeline/standalone';
import {
  liveStateHistorySegments,
  type HistoricalStatePoint,
  type StateHistorySegment,
} from '../model/state-history.js';

/** Presentation of recorded canonical observations, never a scheduled-duration calculator. */
@Component({
  selector: 'factory-vis-state-timeline',
  imports: [DatePipe],
  template: `<div
      #canvas
      class="vis-state-canvas"
      role="region"
      aria-label="Recorded asset states. Drag to pan; Ctrl and scroll to zoom. Use the zoom buttons for keyboard navigation."
    ></div>
    @if (selected(); as item) {
      <div class="selection" role="status">
        {{ item.state ?? 'No data' }} · {{ item.start | date: 'HH:mm:ss' }}–{{
          item.end | date: 'HH:mm:ss'
        }}
      </div>
    } @else {
      <div class="selection">Drag to pan · Ctrl + scroll to zoom</div>
    }
    @if (displayedCurrent(); as current) {
      <div class="source-update" [class.stale]="stale()">
        {{ stale() ? 'Last known state' : 'Last update' }} ·
        {{ current.timestamp | date: 'HH:mm:ss' }}
      </div>
    }`,
  styles: [
    `
      :host {
        display: block;
        min-width: 0;
      }
      .vis-state-canvas {
        min-height: 110px;
      }
      .source-update {
        color: var(--tx-text-muted);
        font-size: 11px;
        padding-top: 4px;
      }
      .source-update.stale {
        color: var(--tx-text-warning, #d29b37);
      }
      .selection {
        color: var(--tx-text-muted);
        font-size: 11px;
        padding-top: 8px;
      }
    `,
  ],
})
export class VisStateTimeline {
  readonly currentState = input<HistoricalStatePoint | null>(null);
  protected readonly displayedCurrent = signal<HistoricalStatePoint | null>(null);
  protected readonly stale = signal(false);
  readonly samples = input<HistoricalStatePoint[]>([]);
  readonly start = input(0);
  readonly end = input(0);
  readonly paused = signal(false);
  protected readonly selected = signal<StateHistorySegment | null>(null);
  private readonly canvas = viewChild.required<ElementRef<HTMLElement>>('canvas');
  private timeline?: Timeline;
  private items?: DataSet<DataItem>;
  private segments: StateHistorySegment[] = [];
  private baseStart = 0;
  private destroyed = false;
  private followSpan = 0;
  private visible = false;
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  constructor() {
    const destroyRef = inject(DestroyRef);
    const injectObserverCleanup = (observer: IntersectionObserver) =>
      destroyRef.onDestroy(() => observer.disconnect());
    const followTimer = setInterval(() => this.follow(), 250);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(followTimer);
      this.destroyed = true;
      this.timeline?.destroy();
    });
    afterNextRender(async () => {
      const [{ Timeline }, { DataSet }] = await Promise.all([
        import('vis-timeline/standalone'),
        import('vis-data'),
      ]);
      if (this.destroyed) return;
      this.items = new DataSet<DataItem>();
      this.timeline = new Timeline(this.canvas().nativeElement, this.items, {
        height: '110px',
        stack: false,
        editable: false,
        selectable: true,
        showCurrentTime: false,
        zoomKey: 'ctrlKey',
        zoomMin: 1000,
        orientation: 'top',
        margin: { item: 12, axis: 12 },
      });
      const observer = new IntersectionObserver((entries) => {
        this.visible = entries.some((entry) => entry.isIntersecting);
      });
      observer.observe(this.canvas().nativeElement);
      injectObserverCleanup(observer);
      this.timeline.on('rangechange', (event: { byUser?: boolean }) => {
        if (event.byUser) this.pause();
      });
      this.timeline.on('select', (event: { items: (string | number)[] }) => {
        this.selected.set(this.segments[Number(event.items[0])] ?? null);
      });
      this.render();
    });
    effect(() => {
      this.currentState();
      this.samples();
      this.start();
      this.end();
      this.paused();
      untracked(() => this.render());
    });
  }
  togglePaused(): void {
    if (this.paused()) {
      this.paused.set(false);
      this.render();
      this.follow();
    } else this.pause();
  }
  private pause(): void {
    if (this.paused()) return;
    this.paused.set(true);
    const window = this.timeline?.getWindow();
    if (window) this.timeline?.setWindow(window.start, window.end, { animation: false });
  }
  private follow(): void {
    if (!this.timeline || this.paused() || !this.visible || document.hidden || !this.followSpan)
      return;
    const right = Math.max(this.end(), Date.now());
    const tail = this.segments.at(-1);
    if (tail && this.displayedCurrent()) {
      tail.end = right;
      this.items?.update({ id: this.segments.length - 1, end: right });
      this.stale.set(right - this.displayedCurrent()!.timestamp > 300_000);
    }
    this.timeline.setOptions({ max: right });
    this.timeline.setWindow(Math.max(this.start(), right - this.followSpan), right, {
      animation: this.reducedMotion.matches ? false : { duration: 250, easingFunction: 'linear' },
    });
  }
  zoom(factor: number): void {
    this.pause();
    if (factor < 1) this.timeline?.zoomIn(1 - factor, { animation: false });
    else this.timeline?.zoomOut(1 - 1 / factor, { animation: false });
  }
  resetZoom(): void {
    this.pause();
    if (this.end() > this.start())
      this.timeline?.setWindow(this.start(), this.end(), { animation: false });
  }
  private render(): void {
    if (!this.timeline || this.end() <= this.start()) return;
    const newRange = this.baseStart !== this.start();
    if (this.paused() && !newRange) return;
    const right = Math.max(this.end(), Date.now());
    const latestHistory = this.samples().at(-1);
    const current = this.currentState();
    const latest =
      current && (!latestHistory || current.timestamp >= latestHistory.timestamp)
        ? current
        : (latestHistory ?? null);
    this.displayedCurrent.set(latest);
    this.stale.set(!!latest && right - latest.timestamp > 300_000);
    this.segments = liveStateHistorySegments(this.samples(), this.start(), right, latest);
    this.timeline.setOptions({
      min: this.start(),
      max: Math.max(this.end(), Date.now()),
      zoomMax: this.end() - this.start(),
    });
    const ids = this.items?.getIds() ?? [];
    this.items?.remove(ids.filter((id) => Number(id) >= this.segments.length));
    this.items?.update(
      this.segments.map((item, id) => ({
        id,
        start: item.start,
        end: item.end,
        type: 'range',
        content: item.state ?? 'No data',
        className: `factory-state-${item.state?.toLowerCase() ?? 'unknown'}`,
        title: `${item.state ?? 'No data'} · ${new Date(item.start).toLocaleTimeString()}–${new Date(item.end).toLocaleTimeString()}`,
      })),
    );
    if (this.baseStart !== this.start()) {
      this.baseStart = this.start();
      this.followSpan = this.end() - this.start();
      this.paused.set(false);
      this.timeline.setWindow(this.start(), this.end(), { animation: false });
      this.selected.set(null);
    }
  }
}
