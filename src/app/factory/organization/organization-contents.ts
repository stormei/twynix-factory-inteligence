import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import type { HierarchyAsset, HierarchyNode } from '../model/equipment-hierarchy';

/** Displays page-owned contents and action intents; native checks and writes remain outside. */
@Component({
  selector: 'factory-organization-contents',
  imports: [MatButtonModule, RouterLink],
  templateUrl: './organization-contents.html',
  styleUrl: './organization-contents.scss',
})
export class OrganizationContents {
  readonly current = input.required<HierarchyAsset | undefined>();
  readonly selected = input.required<string>();
  readonly contents = input.required<HierarchyNode[]>();
  readonly unassigned = input.required<HierarchyNode[]>();
  readonly machineCount = input.required<number>();
  readonly noAssets = input.required<boolean>();
  readonly busy = input.required<boolean>();
  readonly error = input.required<string>();
  readonly canConfigure = input.required<boolean>();
  readonly canCreateAssets = input.required<boolean>();
  readonly selectedChanged = output<string>();
  readonly areaRequested = output<void>();
  readonly editRequested = output<HierarchyAsset>();
  readonly moveRequested = output<HierarchyAsset>();
}
