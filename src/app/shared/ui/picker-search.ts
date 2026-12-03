import { Component, ElementRef, input, output, viewChild } from '@angular/core';
import { A11yModule } from '@angular/cdk/a11y';
import { MatButtonModule } from '@angular/material/button';

/** Shared picker search: clear first on Escape, then let the owning popup dismiss. */
@Component({
  selector: 'twx-picker-search',
  imports: [A11yModule, MatButtonModule],
  template: `
    <div class="search-field">
      <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
      <input
        #field
        type="search"
        cdkFocusInitial
        [attr.aria-label]="label()"
        [placeholder]="placeholder()"
        [attr.maxlength]="maxLength()"
        [disabled]="disabled()"
        [value]="value()"
        (input)="valueChange.emit($any($event.target).value)"
        (keydown.escape)="escape($event)"
        (keydown.enter)="submitted.emit($event)"
      />
      @if (value()) {
        <button
          mat-icon-button
          type="button"
          aria-label="Clear search"
          [disabled]="disabled()"
          (click)="clear()"
        >
          <i class="fa-solid fa-xmark" aria-hidden="true"></i>
        </button>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    .search-field {
      display: flex;
      align-items: center;
      gap: 8px;
      min-height: var(--tx-control-height);
      padding-left: 10px;
      border: 1px solid var(--tx-border-default);
      border-radius: var(--tx-radius-sm);
      background: var(--tx-surface-1);
    }
    .search-field:focus-within {
      border-color: var(--tx-border-focus);
      box-shadow: var(--tx-focus-ring-strong);
    }
    .search-field > i {
      color: var(--tx-text-subtle);
      font-size: 12px;
      flex: none;
    }
    input {
      flex: 1;
      width: 100%;
      min-width: 0;
      min-height: var(--tx-control-height);
      padding: 6px 10px 6px 0;
      border: 0;
      outline: none;
      background: transparent;
      color: var(--tx-text-default);
      font: inherit;
      font-size: var(--tx-font-size-md);
    }
    input::placeholder {
      color: var(--tx-text-subtle);
    }
    input::-webkit-search-cancel-button {
      appearance: none;
    }
    button {
      flex: none;
      width: 32px;
      height: 32px;
      padding: 0;
      color: var(--tx-text-muted);
    }
    button i {
      font-size: 12px;
    }
  `,
})
export class PickerSearch {
  readonly value = input('');
  readonly label = input('Search');
  readonly placeholder = input('Search');
  readonly maxLength = input(256);
  readonly disabled = input(false);
  readonly valueChange = output<string>();
  readonly submitted = output<Event>();
  private readonly field = viewChild<ElementRef<HTMLInputElement>>('field');
  clear() {
    this.valueChange.emit('');
    this.field()?.nativeElement.focus();
  }
  escape(event: Event) {
    if (!this.value()) return;
    event.preventDefault();
    event.stopPropagation();
    this.clear();
  }
}
