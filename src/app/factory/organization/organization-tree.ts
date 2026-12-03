import { Component, input, output } from '@angular/core';
import { MatTreeModule } from '@angular/material/tree';
import { MatButtonModule } from '@angular/material/button';
import type { HierarchyNode } from '../model/equipment-hierarchy';

/** Native hierarchy presentation only; selection does not grant access or change placement. */
@Component({
  selector: 'factory-organization-tree',
  imports: [MatTreeModule, MatButtonModule],
  templateUrl: './organization-tree.html',
  styleUrl: './organization-tree.scss',
})
export class OrganizationTree {
  readonly roots = input.required<HierarchyNode[]>();
  readonly selected = input.required<string>();
  readonly selectedChanged = output<string>();
  protected readonly children = (n: HierarchyNode) => n.children;
  protected readonly key = (n: HierarchyNode) => n.id;
}
