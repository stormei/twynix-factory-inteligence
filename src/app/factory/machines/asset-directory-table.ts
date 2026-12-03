import { DatePipe } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { RouterLink, type Params } from '@angular/router';
import type { MachineOverviewValue } from '../../core/realtime/thingsboard-entity-data';
import { StateBadge } from '../../shared/ui/state-badge';
import { AssetDirectoryPresentation } from './asset-directory-presentation';

/** Read-only rows and intent outputs. Native access checks and writes belong to the page. */
@Component({
  selector: 'factory-asset-directory-table',
  imports: [DatePipe, MatButtonModule, MatMenuModule, RouterLink, StateBadge],
  templateUrl: './asset-directory-table.html',
  styleUrl: './asset-directory-table.scss',
})
export class AssetDirectoryTable {
  readonly machines = input.required<MachineOverviewValue[]>();
  readonly embedded = input.required<boolean>();
  readonly now = input.required<number>();
  readonly sortDescending = input.required<boolean>();
  readonly editorQuery = input.required<Params>();
  readonly canEngineerAssets = input.required<boolean>();
  readonly canDeleteAssets = input.required<boolean>();
  readonly canConfigure = input.required<boolean>();
  readonly canCreateAssets = input.required<boolean>();
  readonly editableAssets = input.required<Record<string, boolean>>();
  readonly actionChecks = input.required<Record<string, boolean>>();
  readonly sortToggled = output<void>();
  readonly actionsOpened = output<string>();
  readonly moveRequested = output<string>();
  readonly exportRequested = output<string>();
  readonly templateRequested = output<string>();
  readonly deleteRequested = output<MachineOverviewValue>();
  private readonly presentation = new AssetDirectoryPresentation(this.now);
  protected readonly displayName = this.presentation.displayName;
  protected readonly stateLabel = this.presentation.stateLabel;
  protected readonly freshnessLabel = this.presentation.freshnessLabel;
  protected readonly stateTimestamp = this.presentation.stateTimestamp;
}
