import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { PickerSearch } from '../../shared/ui/picker-search';
import { LocationSelector } from '../organization/location-selector';

export type MonitoringView = 'tiles' | 'list' | 'layout';
/** Local viewing controls. The owning page keeps its existing authorized inventory and drafts. */
@Component({
  selector: 'factory-monitoring-toolbar',
  imports: [MatButtonModule, MatMenuModule, PickerSearch, LocationSelector],
  template: `
    <header>
      <h1>Monitor</h1>
      <twx-picker-search
        [value]="search()"
        label="Search assets"
        placeholder="Find an asset…"
        (valueChange)="searchChanged.emit($event)"
      />
      <factory-location-selector />
      <button
        mat-stroked-button
        class="enter-display"
        [matMenuTriggerFor]="views"
        aria-label="View options and actions"
      >
        View <i class="fa-solid fa-chevron-down" aria-hidden="true"></i>
      </button>
      <mat-menu #views="matMenu">
        <button
          mat-menu-item
          [attr.aria-current]="mode() === 'tiles' ? 'true' : null"
          (click)="viewChanged.emit('tiles')"
        >
          Tiles
        </button>
        <button
          mat-menu-item
          [attr.aria-current]="mode() === 'list' ? 'true' : null"
          (click)="viewChanged.emit('list')"
        >
          List
        </button>
        @if (floor()) {
          <button
            mat-menu-item
            [attr.aria-current]="mode() === 'layout' ? 'true' : null"
            (click)="viewChanged.emit('layout')"
          >
            Floor layout
          </button>
        }
        @if (options()) {
          <button mat-menu-item (click)="filtersRequested.emit()">Filter assets</button>
          <button mat-menu-item (click)="optionsRequested.emit()">View options</button>
          <button mat-menu-item (click)="displayRequested.emit()">Fullscreen display</button>
        }
        <button mat-menu-item (click)="refreshRequested.emit()">Refresh</button>
      </mat-menu>
    </header>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    header {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      margin: 0 0 20px;
    }
    h1 {
      font-size: 24px;
      line-height: 1.3;
      margin: 0 auto 0 0;
      font-weight: 650;
      letter-spacing: -0.025em;
    }
    twx-picker-search {
      width: 240px;
      max-width: 100%;
    }
    factory-location-selector {
      max-width: 280px;
    }
    button i {
      margin-left: 8px;
      font-size: 10px;
    }
    @media (max-width: 640px) {
      h1 {
        flex: 1 0 100%;
      }
      twx-picker-search {
        flex: 1 1 180px;
      }
      factory-location-selector {
        max-width: calc(100% - 90px);
      }
    }
  `,
})
export class MonitoringToolbar {
  readonly search = input('');
  readonly mode = input<MonitoringView>('tiles');
  readonly floor = input(false);
  readonly options = input(false);
  readonly searchChanged = output<string>();
  readonly viewChanged = output<MonitoringView>();
  readonly filtersRequested = output<void>();
  readonly optionsRequested = output<void>();
  readonly displayRequested = output<void>();
  readonly refreshRequested = output<void>();
}
