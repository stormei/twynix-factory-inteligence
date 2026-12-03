import { OverviewEmptyState } from './overview-empty-state';
import { Component, input, output } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import type { MachineOverviewValue } from '../../core/realtime/thingsboard-entity-data';
import { OverviewPresentation } from './overview-presentation';

/** Pure tile/recovery presentation. Native scope, permissions, subscriptions and preferences remain in OverviewPage. */
@Component({
  selector: 'factory-overview-asset-tiles',
  imports: [
    DatePipe,
    DecimalPipe,
    RouterLink,
    MatButtonModule,
    MatTooltipModule,
    OverviewEmptyState,
  ],
  templateUrl: './overview-asset-tiles.html',
  styleUrl: './overview-asset-tiles.scss',
})
export class OverviewAssetTiles {
  readonly machines = input.required<MachineOverviewValue[]>();
  readonly visibleMachines = input.required<MachineOverviewValue[]>();
  readonly error = input.required<string | null>();
  readonly filtersActive = input.required<boolean>();
  readonly loading = input.required<boolean>();
  readonly locationSelected = input.required<string>();
  readonly operatorMode = input.required<boolean>();
  readonly canCreateAssets = input.required<boolean>();
  readonly connection = input.required<string>();
  readonly tileSize = input.required<string>();
  readonly now = input.required<number>();
  readonly retryRequested = output<void>();
  readonly filtersCleared = output<void>();
  readonly locationCleared = output<void>();
  private readonly presentation = new OverviewPresentation(() => this.now());
  readonly measurementOnly = this.presentation.measurementOnly;
  readonly availability = this.presentation.availability;
  readonly displayName = this.presentation.displayName;
  readonly stateLabel = this.presentation.stateLabel;
  readonly isFresh = this.presentation.isFresh;
  readonly machineStateClass = this.presentation.machineStateClass;
  readonly timestamp = this.presentation.timestamp;
  readonly freshness = this.presentation.freshness;
  readonly stateIcon = this.presentation.stateIcon;
}
