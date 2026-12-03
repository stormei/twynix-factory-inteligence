import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
/** Shared editor context and navigation. Callers retain validation, guards and persistence. */
@Component({
  selector: 'factory-engineering-editor-header',
  imports: [RouterLink, MatButtonModule],
  template: `<header>
    <div class="identity">
      <div class="context">
        {{ context() }}
        @if (owner()) {
          <span>·</span>{{ owner() }}
        }
      </div>
      @if (editableTitle()) {
        <h1 class="sr-only">Edit {{ title() || 'dashboard' }}</h1>
        <label
          ><span class="sr-only">Dashboard name</span
          ><input
            class="editor-title"
            aria-label="Dashboard name"
            maxlength="80"
            required
            [value]="title()"
            [readOnly]="busy()"
            [attr.aria-invalid]="!title().trim()"
            [attr.aria-describedby]="!title().trim() ? 'editor-title-error' : null"
            (input)="titleChange.emit($any($event.target).value)"
        /></label>
        @if (!title().trim()) {
          <small id="editor-title-error" role="alert">Enter a name</small>
        }
      } @else {
        <h1>{{ title() }}</h1>
      }
    </div>
    <div class="actions">
      @if (openHref()) {
        <a mat-button [routerLink]="openHref()" [disabled]="busy()"
          ><i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i
          >{{ openLabel() }}</a
        >
      }
      <button mat-stroked-button type="button" [disabled]="busy()" (click)="closed.emit()">
        {{ dirty() || newItem() ? 'Cancel' : 'Done' }}
      </button>
    </div>
  </header>`,
  styles: `
    :host {
      display: block;
      min-width: 0;
      color: var(--tx-text-default);
    }
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 20px;
      margin-bottom: 18px;
      min-width: 0;
    }
    .identity {
      min-width: 0;
      flex: 1;
    }
    .context {
      display: flex;
      gap: 8px;
      align-items: center;
      font-size: 12px;
      color: var(--tx-text-muted);
      margin-bottom: 4px;
      overflow-wrap: anywhere;
    }
    h1 {
      font-size: 26px;
      font-weight: 600;
      letter-spacing: -0.025em;
      margin: 0;
      overflow-wrap: anywhere;
    }
    label {
      display: block;
      max-width: 620px;
    }
    .editor-title {
      box-sizing: border-box;
      width: 100%;
      padding: 4px 8px;
      margin-left: -8px;
      border: 1px solid transparent;
      border-radius: var(--tx-radius-sm);
      font: inherit;
      font-size: 26px;
      line-height: 1.3;
      font-weight: 600;
      letter-spacing: -0.025em;
      color: var(--tx-text-strong);
      background: transparent;
    }
    .editor-title:hover:not(:read-only) {
      border-color: var(--tx-border-subtle);
    }
    .editor-title:focus {
      outline: 2px solid var(--tx-border-focus);
      outline-offset: 1px;
      background: var(--tx-surface-1);
    }
    .editor-title[aria-invalid='true'] {
      border-color: var(--tx-text-danger);
    }
    small {
      color: var(--tx-text-danger);
      font-size: 12px;
    }
    .actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
    }
    .actions i {
      margin-right: 8px;
      font-size: 12px;
    }
    @media (max-width: 640px) {
      header {
        gap: 12px;
        flex-wrap: wrap;
      }
      .identity {
        flex-basis: 100%;
      }
      .actions {
        margin-left: auto;
      }
      h1,
      .editor-title {
        font-size: 23px;
      }
    }
  `,
})
export class EngineeringEditorHeader {
  readonly context = input('Editor');
  readonly owner = input('');
  readonly title = input('');
  readonly editableTitle = input(false);
  readonly busy = input(false);
  readonly dirty = input(false);
  readonly newItem = input(false);
  readonly openHref = input('');
  readonly openLabel = input('View live');
  readonly titleChange = output<string>();
  readonly closed = output<void>();
}
