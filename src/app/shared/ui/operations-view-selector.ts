import { Component, input, output } from '@angular/core';
export interface OperationsViewOption {
  id: string;
  name: string;
}
@Component({
  selector: 'factory-operations-view-selector',
  template: `
    @if (quickSwitch() && views().length > 0 && views().length <= 4) {
      <div class="quick-views">
        @if (views().length === 1 && views()[0]!.id === value()) {
          <span class="current-view">{{ views()[0]!.name }}</span>
        } @else {
          <nav aria-label="Asset dashboards">
            @for (v of views(); track v.id) {
              <button
                type="button"
                [disabled]="disabled()"
                [attr.aria-current]="v.id === value() ? 'page' : null"
                [title]="v.name"
                (click)="choose(v.id)"
              >
                {{ v.name }}
              </button>
            }
          </nav>
        }
      </div>
    } @else {
      <label
        ><span>{{ label() }}</span
        ><select
          class="twx-input"
          [attr.aria-label]="label()"
          [value]="value()"
          [disabled]="disabled()"
          (change)="pick($event)"
        >
          @if (!hasSelection()) {
            <option value="" disabled>Select dashboard</option>
          }
          @for (v of views(); track v.id) {
            <option [value]="v.id" [selected]="v.id === value()">{{ v.name }}</option>
          }
        </select></label
      >
    }
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
      min-width: 0;
      max-width: 100%;
    }
    label,
    .quick-views {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 12px;
      min-width: 0;
    }
    label > span {
      color: var(--tx-text-muted);
      font-size: 11px;
    }
    select {
      width: min(280px, 100%);
      min-width: 170px;
      font-size: 13px;
    }
    nav {
      display: flex;
      min-width: 0;
      overflow-x: auto;
      scrollbar-width: thin;
    }
    button {
      font: inherit;
      font-size: 13px;
      min-height: 40px;
      padding: 8px 14px;
      border: 0;
      border-bottom: 2px solid transparent;
      background: transparent;
      color: var(--tx-text-muted);
      white-space: nowrap;
      cursor: pointer;
    }
    nav button[aria-current='page'] {
      color: var(--tx-color-link);
      border-bottom-color: var(--tx-color-link);
      font-weight: 600;
    }
    button:hover:not(:disabled) {
      background: var(--tx-surface-selected);
      color: var(--tx-color-link);
    }
    button:focus-visible {
      outline: 2px solid var(--tx-border-focus);
      outline-offset: -2px;
    }
    button:disabled {
      opacity: 0.55;
      cursor: default;
    }
    .current-view {
      font-size: 13px;
      font-weight: 600;
      color: var(--tx-text-default);
      padding: 8px 0;
      margin-right: 10px;
    }
    .browse {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
      border-left: 1px solid var(--tx-border-subtle);
      min-height: 32px;
      padding: 4px 12px;
      color: var(--tx-color-link);
    }
    .browse i {
      font-size: 12px;
    }
    @media (max-width: 480px) {
      button {
        padding-inline: 10px;
      }
      .browse span {
        display: none;
      }
      .quick-views {
        gap: 4px;
      }
    }
  `,
})
export class OperationsViewSelector {
  readonly label = input('Dashboard');
  hasSelection() {
    return this.views().some((v) => v.id === this.value());
  }
  readonly views = input<OperationsViewOption[]>([]);
  readonly value = input('');
  readonly disabled = input(false);
  readonly quickSwitch = input(false);
  readonly selected = output<string>();
  readonly browse = output<void>();
  choose(id: string) {
    if (!this.disabled() && id !== this.value() && this.views().some((v) => v.id === id))
      this.selected.emit(id);
  }
  pick(event: Event) {
    const select = event.target as HTMLSelectElement;
    const id = select.value;
    select.value = this.value();
    if (id === '__browse' && !this.disabled()) this.browse.emit();
    else this.choose(id);
  }
}
