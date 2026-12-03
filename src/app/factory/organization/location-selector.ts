import { PickerPanel } from '../../shared/ui/picker-panel';
import { Component, inject, input, signal, viewChild, ElementRef } from '@angular/core';
import { OverlayModule } from '@angular/cdk/overlay';
import { A11yModule } from '@angular/cdk/a11y';
import { MatButtonModule } from '@angular/material/button';
import { LocationNavigation } from './location-navigation';
import { LocationNavigationState } from './location-navigation-state';

@Component({
  selector: 'factory-location-selector',
  imports: [OverlayModule, A11yModule, MatButtonModule, LocationNavigation, PickerPanel],
  template: `
    <button
      mat-button
      cdkOverlayOrigin
      #origin="cdkOverlayOrigin"
      #trigger
      type="button"
      class="scope-trigger"
      [class.scope-trigger--header]="inHeader()"
      [class.scope-active]="!!state.selected()"
      (click)="open.set(!open())"
      [attr.aria-expanded]="open()"
      aria-haspopup="dialog"
      [attr.aria-label]="'Filter by location: ' + state.selectedPath()"
      [title]="state.selectedPath()"
    >
      <i class="fa-solid fa-location-dot" aria-hidden="true"></i>
      <span>{{ state.selected() ? 'Location: ' + state.selectedPath() : 'Location' }}</span>
      <i class="fa-solid fa-chevron-down" aria-hidden="true"></i>
    </button>
    <ng-template
      cdkConnectedOverlay
      [cdkConnectedOverlayOrigin]="origin"
      [cdkConnectedOverlayOpen]="open()"
      [cdkConnectedOverlayHasBackdrop]="true"
      cdkConnectedOverlayBackdropClass="cdk-overlay-transparent-backdrop"
      [cdkConnectedOverlayPush]="true"
      [cdkConnectedOverlayViewportMargin]="12"
      [cdkConnectedOverlayOffsetY]="6"
      (backdropClick)="close()"
      (overlayKeydown)="onKey($event)"
    >
      <twx-picker-panel
        title="Filter by location"
        (closed)="close()"
        cdkTrapFocus
        [cdkTrapFocusAutoCapture]="true"
      >
        <factory-location-navigation
          [showActions]="false"
          [filterOnly]="true"
          (selected)="close()"
        />
        <div pickerActions class="location-actions">
          <button
            mat-icon-button
            type="button"
            aria-label="Refresh locations"
            title="Refresh locations"
            [disabled]="state.loading()"
            (click)="state.refresh()"
          >
            <i class="fa-solid fa-rotate-right" aria-hidden="true"></i>
          </button>
          <button mat-button type="button" [disabled]="!state.selected()" (click)="clear()">
            Clear location filter
          </button>
        </div>
      </twx-picker-panel>
    </ng-template>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    .scope-trigger {
      max-width: 100%;
      min-height: var(--tx-control-height);
      padding: 0 10px;
      border: 1px solid var(--tx-border-default);
      border-radius: var(--tx-radius-sm);
      background: var(--tx-surface-1);
      color: var(--tx-text-secondary);
    }
    .scope-trigger--header {
      border-color: transparent;
      background: transparent;
      color: var(--tx-header-muted);
      font-size: 12px;
    }
    .scope-trigger--header:hover,
    .scope-trigger--header[aria-expanded='true'] {
      border-color: var(--tx-header-accent);
      background: var(--tx-header-hover);
      color: var(--tx-header-text);
    }
    .scope-trigger[aria-expanded='true'] {
      border-color: var(--tx-border-focus);
      background: var(--tx-surface-selected);
    }
    .scope-trigger span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .scope-trigger i {
      margin: 0 7px;
      font-size: 11px;
    }
    .scope-trigger--header.scope-active {
      border-color: var(--tx-header-divider);
      color: var(--tx-header-text);
      background: var(--tx-header-hover);
    }
    @media (max-width: 540px) {
      .scope-trigger--header {
        width: 36px;
        min-width: 36px;
        padding: 0;
      }
      .scope-trigger--header span,
      .scope-trigger--header .fa-chevron-down {
        display: none;
      }
      .scope-trigger--header i {
        margin: 0;
      }
      .scope-trigger--header.scope-active {
        box-shadow: inset 0 -2px var(--tx-header-accent);
      }
    }
    .location-actions {
      display: flex;
      align-items: center;
      gap: 2px;
      flex-wrap: wrap;
    }
    .location-actions > button[mat-icon-button] {
      width: 32px;
      height: 32px;
      padding: 0;
    }
    .location-actions i {
      font-size: 12px;
    }
  `,
})
export class LocationSelector {
  readonly inHeader = input(false);
  readonly state = inject(LocationNavigationState);
  readonly open = signal(false);
  private readonly trigger = viewChild('trigger', {
    read: ElementRef<HTMLButtonElement>,
  });
  close() {
    this.open.set(false);
    this.trigger()?.nativeElement.focus();
  }
  clear() {
    this.state.select('');
    this.close();
  }
  onKey(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.close();
    }
  }
}
