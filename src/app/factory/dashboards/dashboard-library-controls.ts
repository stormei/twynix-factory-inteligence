import { Component, input, output } from '@angular/core';
import { MatMenuModule } from '@angular/material/menu';
import { MatButtonModule } from '@angular/material/button';
import { PickerSearch } from '../../shared/ui/picker-search';

/** Catalogue control intents; filtering, refresh and preferences remain page-owned. */
@Component({
  selector: 'factory-dashboard-library-controls',
  imports: [MatButtonModule, MatMenuModule, PickerSearch],
  templateUrl: './dashboard-library-controls.html',
  styleUrl: './dashboard-library-controls.scss',
})
export class DashboardLibraryControls {
  readonly query = input.required<string>();
  readonly favoritesOnly = input.required<boolean>();
  readonly busy = input.required<boolean>();
  readonly queryChanged = output<string>();
  readonly favoritesToggled = output<void>();
  readonly refreshRequested = output<void>();
}
