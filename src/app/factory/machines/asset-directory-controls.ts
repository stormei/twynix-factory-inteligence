import { Component, computed, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { NgTemplateOutlet } from '@angular/common';
import { PickerSearch } from '../../shared/ui/picker-search';
import { EquipmentOrganizationFilter } from '../../shared/ui/equipment-organization-filter';
import { SavedMachineViews, type MachineView } from '../../shared/ui/saved-machine-views';
import type { EquipmentContext, OrganizationFilter } from '../model/equipment-context';
import { MACHINE_STATES } from '../model/factory-model';

/** Presentation controls. Scope, filtering and saved-view validation stay in the page. */
@Component({
  selector: 'factory-asset-directory-controls',
  imports: [
    PickerSearch,
    NgTemplateOutlet,
    MatButtonModule,
    MatInputModule,
    EquipmentOrganizationFilter,
    SavedMachineViews,
  ],
  templateUrl: './asset-directory-controls.html',
  styleUrl: './asset-directory-controls.scss',
})
export class AssetDirectoryControls {
  readonly compact = input(false);
  readonly search = input.required<string>();
  readonly selectedState = input.required<string>();
  readonly viewOptionsOpen = input.required<boolean>();
  readonly hasStateMonitoring = input.required<boolean>();
  readonly hasOrganization = input.required<boolean>();
  readonly filtersActive = input.required<boolean>();
  readonly organizationFilterActive = input.required<boolean>();
  readonly organizationContexts = input.required<(EquipmentContext | undefined)[]>();
  readonly organizationFilter = input.required<OrganizationFilter>();
  readonly filteredCount = input.required<number>();
  readonly totalCount = input.required<number>();
  readonly searchChanged = output<string>();
  readonly stateChanged = output<string>();
  readonly optionsToggled = output<void>();
  readonly organizationChanged = output<OrganizationFilter>();
  readonly savedViewChanged = output<MachineView>();
  readonly filtersCleared = output<void>();
  protected readonly stateOptions = MACHINE_STATES;
  protected readonly organizationEntries = computed(() =>
    Object.entries(this.organizationFilter()).filter(([, value]) => !!value),
  );
}
