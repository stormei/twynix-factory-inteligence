import { Component, computed, input, signal } from '@angular/core';

/** One proportional image renderer for the live app and its branding previews. */
@Component({
  selector: 'factory-brand-logo',
  template: `<img
    [src]="src()"
    [alt]="alt()"
    [class.login]="context() === 'login'"
    [style.width.px]="displayWidth()"
    (load)="measure($event)"
  />`,
  styles: `
    :host {
      display: inline-flex;
      flex: 0 1 auto;
      min-width: 0;
      max-width: 100%;
    }
    img {
      display: block;
      min-width: 0;
      height: auto;
      max-width: 100%;
      object-fit: contain;
    }
    @media (max-width: 540px) {
      img:not(.login) {
        max-width: 80px;
        max-height: 40px;
      }
    }
  `,
})
export class BrandLogo {
  readonly src = input.required<string>();
  readonly scale = input(100);
  readonly context = input<'topbar' | 'login'>('topbar');
  readonly alt = input('');
  private readonly ratio = signal(1);
  protected readonly displayWidth = computed(() => {
    const login = this.context() === 'login';
    return (Math.min(login ? 140 : 80, (login ? 34 : 32) * this.ratio()) * this.scale()) / 100;
  });
  protected measure(event: Event): void {
    const image = event.target as HTMLImageElement;
    if (image.naturalWidth && image.naturalHeight)
      this.ratio.set(image.naturalWidth / image.naturalHeight);
  }
}
