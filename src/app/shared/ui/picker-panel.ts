import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';

/** Presentation shell; the owning CDK overlay manages focus, positioning and dismissal. */
@Component({
  selector: 'twx-picker-panel',
  imports: [MatButtonModule],
  host: { role: 'dialog', 'aria-modal': 'true', '[attr.aria-label]': 'title()' },
  template: `
    <header>
      <h2>{{ title() }}</h2>
      <button
        mat-icon-button
        type="button"
        [attr.aria-label]="'Close ' + title().toLowerCase()"
        (click)="closed.emit()"
      >
        <i class="fa-solid fa-xmark" aria-hidden="true"></i>
      </button>
    </header>
    <div class="picker-body"><ng-content /></div>
    <footer><ng-content select="[pickerActions]" /></footer>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      width: min(420px, calc(100vw - 24px));
      max-height: min(620px, calc(100dvh - 32px));
      min-width: 0;
      overflow: hidden;
      background: var(--tx-surface-1);
      color: var(--tx-text-default);
      border: 1px solid var(--tx-border-muted);
      border-radius: var(--tx-radius-lg);
      box-shadow: var(--tx-shadow-overlay);
    }
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      min-height: 48px;
      padding: 6px 10px 6px 16px;
      border-bottom: 1px solid var(--tx-border-muted);
    }
    h2 {
      margin: 0;
      font-size: var(--tx-font-size-lg);
      font-weight: 600;
    }
    header button {
      width: 32px;
      height: 32px;
      padding: 0;
      color: var(--tx-text-muted);
    }
    header i {
      font-size: 13px;
    }
    .picker-body {
      min-height: 0;
      overflow: auto;
      padding: 12px;
    }
    footer {
      flex: none;
      padding: 8px 10px;
      border-top: 1px solid var(--tx-border-muted);
      background: var(--tx-surface-2);
    }
  `,
})
export class PickerPanel {
  readonly title = input.required<string>();
  readonly closed = output<void>();
}
