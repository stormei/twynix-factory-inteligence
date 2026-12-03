import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
@Component({
  selector: 'factory-overview-empty-state',
  imports: [RouterLink, MatButtonModule],
  templateUrl: './overview-empty-state.html',
  styleUrl: './overview-empty-state.scss',
})
export class OverviewEmptyState {
  readonly error = input.required<string | null>();
  readonly filtersActive = input.required<boolean>();
  readonly loading = input.required<boolean>();
  readonly locationSelected = input.required<string>();
  readonly operatorMode = input.required<boolean>();
  readonly canCreateAssets = input.required<boolean>();
  readonly connection = input.required<string>();
  readonly retryRequested = output<void>();
  readonly filtersCleared = output<void>();
  readonly locationCleared = output<void>();
}
