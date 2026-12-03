import { standaloneDashboardHref } from '../../core/layout/navigation-model';
import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatMenuModule } from '@angular/material/menu';
import { MatButtonModule } from '@angular/material/button';
import { dashboardScopeContext, type DashboardEntry } from '../model/dashboard-library';
import { locationPath, type EquipmentHierarchy } from '../model/equipment-hierarchy';

/** Renders already-authorized entries; this view neither loads nor saves dashboards. */
@Component({
  selector: 'factory-dashboard-library-table',
  imports: [RouterLink, MatButtonModule, MatMenuModule],
  templateUrl: './dashboard-library-table.html',
  styleUrl: './dashboard-library-table.scss',
})
export class DashboardLibraryTable {
  protected readonly readHref = standaloneDashboardHref;
  readonly rows = input.required<DashboardEntry[]>();
  readonly hierarchy = input.required<EquipmentHierarchy>();
  readonly favorites = input.required<string[]>();
  readonly designActions = input.required<boolean>();
  readonly editableKeys = input.required<string[]>();
  readonly editorQuery = input.required<{ returnTo: string }>();
  readonly favoriteToggled = output<DashboardEntry>();
  protected scope(d: DashboardEntry): string {
    return dashboardScopeContext(d, this.hierarchy());
  }
  protected path(d: DashboardEntry): string {
    return locationPath(this.hierarchy(), d.ownerId) || d.ownerName;
  }
}
