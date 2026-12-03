import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
/** Viewing intent only. The asset page retains permissions, source bindings and unsaved-change guards. */
@Component({
  selector: 'factory-asset-view-navigation',
  imports: [MatButtonModule, MatMenuModule],
  template: `<div class="navigation">
    <nav class="fi-tabs fi-tabs--scrollable" aria-label="Asset sections">
      <button
        mat-button
        [attr.aria-current]="view() === 'dashboard' ? 'page' : null"
        (click)="choose('dashboard')"
      >
        Dashboard
      </button>
      @if (monitoring()) {
        <button
          mat-button
          [attr.aria-current]="view() === 'timeline' ? 'page' : null"
          (click)="choose('timeline')"
        >
          Timeline
        </button>
      }
      @for (section of ['trends', 'alarms', 'notes']; track section) {
        <button
          mat-button
          [attr.aria-current]="view() === section ? 'page' : null"
          (click)="choose(section)"
        >
          {{ section === 'trends' ? 'Trends' : section === 'alarms' ? 'Alarms' : 'Notes' }}
        </button>
      }
      @if (monitoring()) {
        <button
          mat-button
          [matMenuTriggerFor]="more"
          [attr.aria-label]="
            view() === 'shift'
              ? 'Shift summary — more asset sections'
              : view() === 'downtime'
                ? 'Downtime reasons — more asset sections'
                : 'More asset sections'
          "
          [attr.aria-current]="view() === 'shift' || view() === 'downtime' ? 'page' : null"
        >
          {{
            view() === 'shift'
              ? 'Shift summary'
              : view() === 'downtime'
                ? 'Downtime reasons'
                : 'More'
          }}
          <i class="fa-solid fa-chevron-down" aria-hidden="true"></i>
        </button>
        <mat-menu #more="matMenu"
          ><button
            mat-menu-item
            [attr.aria-current]="view() === 'shift' ? 'page' : null"
            (click)="choose('shift')"
          >
            Shift summary</button
          ><button
            mat-menu-item
            [attr.aria-current]="view() === 'downtime' ? 'page' : null"
            (click)="choose('downtime')"
          >
            Downtime reasons
          </button></mat-menu
        >
      }
    </nav>
    @if (view() === 'dashboard') {
      <div class="dashboard-tools">
        <ng-content select="[dashboard-menu]" /><ng-content select="[dashboard-edit]" />
      </div>
    }
  </div>`,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    .navigation {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      border-bottom: 1px solid var(--tx-border-subtle);
      margin-bottom: 20px;
    }
    .fi-tabs {
      border: 0;
      margin: 0;
      min-width: 0;
      max-width: 100%;
    }
    .fi-tabs button {
      white-space: nowrap;
      min-height: 44px;
    }
    .dashboard-tools {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-left: auto;
      max-width: 100%;
      min-width: 0;
    }
    nav > button[aria-label] {
      font-size: 12px;
    }
    nav > button[aria-label][aria-current='page'] {
      color: var(--tx-color-link);
      background: var(--tx-surface-selected);
    }
    i {
      font-size: 10px;
      margin-left: 6px;
    }
    @media (max-width: 650px) {
      .dashboard-tools {
        width: 100%;
        margin-left: 0;
        padding-bottom: 8px;
      }
      .fi-tabs {
        flex: 1 1 100%;
      }
    }
  `,
})
export class AssetViewNavigation {
  readonly view = input('dashboard');
  readonly monitoring = input(false);
  readonly selected = output<string>();
  choose(section: string) {
    if (section !== this.view()) this.selected.emit(section);
  }
}
