import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { observeChartSize } from './observe-chart-size';
import { MatButtonModule } from '@angular/material/button';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
@Component({
  selector: 'factory-pdf-preview',
  imports: [MatButtonModule],
  template: ` <div class="pages">
      <button
        mat-icon-button
        aria-label="Previous PDF page"
        (click)="page.set(page() - 1)"
        [disabled]="page() <= 1 || loading()"
      >
        <i class="fa-solid fa-chevron-left" aria-hidden="true"></i></button
      ><span>{{ page() }} / {{ pages() }}</span
      ><button
        mat-icon-button
        aria-label="Next PDF page"
        (click)="page.set(page() + 1)"
        [disabled]="page() >= pages() || loading()"
      >
        <i class="fa-solid fa-chevron-right" aria-hidden="true"></i>
      </button>
      <span class="spacer"></span>
      <button
        mat-icon-button
        type="button"
        aria-label="Zoom PDF out"
        (click)="adjustZoom(-0.25)"
        [disabled]="zoom() <= 0.75 || loading()"
      >
        <i class="fa-solid fa-minus" aria-hidden="true"></i>
      </button>
      <span class="zoom-value" aria-live="polite">{{ Math.round(zoom() * 100) }}%</span>
      <button
        mat-icon-button
        type="button"
        aria-label="Zoom PDF in"
        (click)="adjustZoom(0.25)"
        [disabled]="zoom() >= 2 || loading()"
      >
        <i class="fa-solid fa-plus" aria-hidden="true"></i>
      </button>
      <button mat-button type="button" (click)="zoom.set(1)" [disabled]="zoom() === 1 || loading()">
        Fit width
      </button>
    </div>
    <div
      class="paper"
      tabindex="0"
      role="region"
      aria-label="PDF page preview, scroll to inspect zoomed pages"
    >
      @if (error()) {
        <p role="alert">{{ error() }}</p>
      }
      <canvas #canvas [hidden]="!!error()" aria-label="PDF report page" role="img"></canvas>
      @if (loading()) {
        <span role="status">Rendering PDF…</span>
      }
    </div>`,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    .pages {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      font-size: 12px;
      padding: 4px;
    }
    .spacer {
      flex: 1;
    }
    .zoom-value {
      min-width: 36px;
      text-align: center;
      font-variant-numeric: tabular-nums;
    }
    .paper {
      position: relative;
      background: var(--tx-surface-3, #cbd5e1);
      max-height: min(60vh, 720px);
      overflow: auto;
      padding: 18px;
      min-height: 300px;
    }
    canvas {
      display: block;
      background: white;
      max-width: none;
      height: auto;
      margin: auto;
      box-shadow: 0 2px 8px #0002;
    }
    canvas[hidden] {
      display: none;
    }
    .paper > span {
      position: absolute;
      top: 24px;
      right: 24px;
      padding: 8px;
      background: var(--tx-surface-1);
      font-size: 12px;
    }
    .paper p {
      color: var(--tx-text-danger);
      font-size: 12px;
    }
  `,
})
export class PdfPreview {
  readonly blob = input.required<Blob>();
  protected readonly Math = Math;
  readonly zoom = signal(1);
  private readonly width = signal(0);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroy = inject(DestroyRef);
  adjustZoom(delta: number) {
    this.zoom.update((value) => Math.max(0.75, Math.min(2, value + delta)));
  }
  readonly pages = signal(1);
  readonly page = signal(1);
  readonly loading = signal(false);
  readonly error = signal('');
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly document = signal<PDFDocumentProxy | null>(null);
  constructor() {
    afterNextRender(() => {
      const resize = () => this.width.set(Math.max(0, this.host.nativeElement.clientWidth - 36));
      resize();
      const stop = observeChartSize(this.host.nativeElement, resize);
      this.destroy.onDestroy(stop);
    });
    effect((onCleanup) => {
      const blob = this.blob();
      let cancelled = false;
      let task: import('pdfjs-dist').PDFDocumentLoadingTask | undefined;
      this.document.set(null);
      this.page.set(1);
      this.pages.set(1);
      const previous = this.canvas()?.nativeElement;
      if (previous) previous.getContext('2d')?.clearRect(0, 0, previous.width, previous.height);
      this.zoom.set(1);
      this.error.set('');
      this.loading.set(true);
      void (async () => {
        try {
          const pdf = await import('pdfjs-dist');
          if (cancelled) return;
          pdf.GlobalWorkerOptions.workerSrc = new URL(
            'pdf.worker.min.mjs',
            globalThis.document.baseURI,
          ).href;
          task = pdf.getDocument({
            data: new Uint8Array(await blob.arrayBuffer()),
          });
          const doc = await task.promise;
          if (cancelled) {
            await task.destroy();
            return;
          }
          this.pages.set(doc.numPages);
          this.document.set(doc);
        } catch (e) {
          if (!cancelled) {
            this.error.set('Could not display the PDF. Download it to inspect the report.');
            this.loading.set(false);
            void e;
          }
        }
      })();
      onCleanup(() => {
        cancelled = true;
        void task?.destroy();
      });
    });
    effect((onCleanup) => {
      const doc = this.document(),
        canvas = this.canvas()?.nativeElement,
        page = this.page(),
        baseWidth = this.width(),
        zoom = this.zoom();
      if (!doc || !canvas || baseWidth <= 0) return;
      let cancelled = false;
      let render: RenderTask | undefined;
      this.error.set('');
      this.loading.set(true);
      void (async () => {
        try {
          const pdfPage = await doc.getPage(page);
          if (cancelled) return;
          const scale = Math.min(2, globalThis.devicePixelRatio || 1);
          const width = Math.max(150, baseWidth) * zoom;
          const viewport = pdfPage.getViewport({
            scale: (width / pdfPage.getViewport({ scale: 1 }).width) * scale,
          });
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          canvas.style.width = width + 'px';
          render = pdfPage.render({ canvas, viewport });
          await render.promise;
        } catch (e) {
          if (!cancelled) {
            this.error.set('Could not render this page.');
            void e;
          }
        } finally {
          if (!cancelled) this.loading.set(false);
        }
      })();
      onCleanup(() => {
        cancelled = true;
        render?.cancel();
      });
    });
  }
}
