import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { PickerSearch } from '../../shared/ui/picker-search';
import { SavedMachineViews, type MachineView } from '../../shared/ui/saved-machine-views';
import { EquipmentOrganizationFilter } from '../../shared/ui/equipment-organization-filter';
import type { EquipmentContext, OrganizationFilter } from '../model/equipment-context';
import { MACHINE_STATES } from '../model/factory-model';
import { overviewStateName } from './overview-presentation';

@Component({
  selector: 'factory-overview-controls',
  imports: [
    PickerSearch,
    MatButtonModule,
    MatInputModule,
    SavedMachineViews,
    EquipmentOrganizationFilter,
  ],
  templateUrl: './overview-controls.html',
  styleUrl: './overview-controls.scss',
})
export class OverviewControls {
  readonly showSearch = input(true);
  readonly filtersOpen = input.required<boolean>();
  readonly optionsOpen = input.required<boolean>();
  readonly search = input.required<string>();
  readonly focus = input.required<string>();
  readonly overviewMode = input.required<'tiles' | 'list' | 'layout'>();
  readonly sortOrder = input.required<'name' | 'attention'>();
  readonly tileSize = input.required<string>();
  readonly countsOpen = input.required<boolean>();
  readonly hasOrganizationOptions = input.required<boolean>();
  readonly organizationContexts = input.required<(EquipmentContext | undefined)[]>();
  readonly organizationFilter = input.required<OrganizationFilter>();
  readonly closed = output<void>();
  readonly searchChanged = output<string>();
  readonly focusChanged = output<string>();
  readonly sortChanged = output<'name' | 'attention'>();
  readonly tileSizeChanged = output<string>();
  readonly countsChanged = output<boolean>();
  readonly organizationChanged = output<OrganizationFilter>();
  readonly savedViewApplied = output<MachineView>();
  readonly states = MACHINE_STATES;
  readonly stateName = overviewStateName;
}
