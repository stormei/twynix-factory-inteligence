import { Component, input } from '@angular/core';

/** Decorative equipment illustration; it carries no operational data or interaction. */
@Component({
  selector: 'factory-asset-glyph',
  template: `<svg
    viewBox="0 0 150 145"
    fill="none"
    stroke="currentColor"
    stroke-width="1.5"
    aria-hidden="true"
    focusable="false"
  >
    @switch (kind()) {
      @case ('Tank') {
        <ellipse cx="70" cy="32" rx="38" ry="12" />
        <path
          d="M32 32v78c0 16 76 16 76 0V32M32 70c12 8 26-8 38 0s26-8 38 0M43 121v10m54-10v10M108 93h16v24"
        />
      }
      @case ('Environmental monitoring point') {
        <path d="M25 122V28h94v94H25Zm14-79h27v23H39Zm39 0h27v23H78ZM42 122V83h26v39" />
        <path d="M96 83v22a10 10 0 1 1-12 0V83a6 6 0 0 1 12 0ZM90 90v22" />
      }
      @case ('Meter') {
        <rect x="29" y="24" width="84" height="100" rx="8" />
        <rect x="42" y="39" width="58" height="29" rx="3" />
        <path d="m78 79-18 22h13l-8 15 23-24H75l3-13ZM44 49h8m6 0h8m6 0h8m6 0h8" />
      }
      @case ('General asset') {
        <rect x="29" y="25" width="84" height="97" rx="8" />
        <path d="M43 83h12l8-19 15 34 10-25h12M43 43h55M43 52h32" />
      }
      @default {
        <path d="M20 122V27h95v95Zm10-85h52v72H30ZM57 37v72M89 43h18v25H89Z" />
        <path d="M28 122v7h20v-7m44 0v7h20v-7M95 78h11m-11 8h11M37 97h37M47 56h18v19H47Z" />
        <path d="m47 57 9-13 9 13M56 75v11m-19 1h37" />
        <circle cx="99" cy="102" r="5" />
      }
    }
  </svg>`,
  styles: [
    ':host { display:block; pointer-events:none; } svg { display:block; width:100%; height:100%; }',
  ],
})
export class AssetGlyph {
  readonly kind = input<string | undefined>();
}
