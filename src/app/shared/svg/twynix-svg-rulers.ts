import {
  afterNextRender,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { drawRuler } from './ruler.util';
import { editorViewportTransform } from './editor-viewport';

/** Studio's native SVG rulers, adapted to Factory's viewBox-based floor canvas. */
@Component({
  selector: 'twx-svg-rulers',
  template: `<svg
    #overlay
    aria-hidden="true"
    focusable="false"
    [style.visibility]="enabled() ? 'visible' : 'hidden'"
  >
    <g #top />
    <g #left />
  </svg>`,
  styles: `
    :host {
      position: absolute;
      inset: 0;
      pointer-events: none;
    }
    svg {
      display: block;
      width: 100%;
      height: 100%;
      pointer-events: none;
    }
  `,
})
export class TwynixSvgRulers {
  readonly view = input.required<{ x: number; y: number; w: number; h: number }>();
  readonly enabled = input(false);
  private readonly overlay = viewChild<ElementRef<SVGSVGElement>>('overlay');
  private readonly top = viewChild<ElementRef<SVGGElement>>('top');
  private readonly left = viewChild<ElementRef<SVGGElement>>('left');
  private readonly size = signal({ width: 0, height: 0 });
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    afterNextRender(() => {
      const svg = this.overlay()?.nativeElement;
      if (!svg) return;
      const observer = new ResizeObserver(() =>
        this.size.set({ width: svg.clientWidth, height: svg.clientHeight }),
      );
      observer.observe(svg);
      this.destroyRef.onDestroy(() => observer.disconnect());
    });
    effect(() => {
      const root = this.overlay()?.nativeElement;
      const top = this.top()?.nativeElement;
      const left = this.left()?.nativeElement;
      const { width, height } = this.size();
      const view = this.view();
      const transform = editorViewportTransform(view, width, height);
      if (!this.enabled() || !root || !top || !left || !transform) return;
      const dims = { ...transform, rootW: width, rootH: height, pageW: view.w, pageH: view.h };
      const colors = {
        bg: 'var(--tx-surface-2)',
        stroke: 'var(--tx-border-muted)',
        text: 'var(--tx-text-muted)',
      };
      drawRuler(root, top, colors, dims, 'top');
      drawRuler(root, left, colors, dims, 'left');
    });
  }
}
