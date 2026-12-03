import {
  afterNextRender,
  Component,
  effect,
  inject,
  Injector,
  input,
  output,
  viewChild,
} from '@angular/core';
import { TwynixTreeRowComponent } from '../../shared/ui/twynix-tree-row/twynix-tree-row.component.js';
import { MatButtonModule } from '@angular/material/button';
import { MatTree, MatTreeModule } from '@angular/material/tree';

export interface MachinePropertyNode {
  id: string;
  label: string;
  icon: string;
  tab: number;
  dirty?: boolean;
  children?: MachinePropertyNode[];
  add?: 'attribute' | 'measurement' | 'camera';
}

@Component({
  selector: 'factory-machine-property-tree',
  imports: [MatTreeModule, MatButtonModule, TwynixTreeRowComponent],
  template: `
    <mat-tree
      #tree
      [dataSource]="nodes()"
      [childrenAccessor]="childrenAccessor"
      [expansionKey]="expansionKey"
      aria-label="Asset properties"
    >
      <mat-tree-node
        matTreeNodePadding
        [matTreeNodePaddingIndent]="14"
        *matTreeNodeDef="let node"
        [isExpandable]="!!node.children?.length"
        [isDisabled]="disabled()"
        [attr.aria-label]="node.label"
        [attr.aria-selected]="selectedId() === node.id"
        [cdkTreeNodeTypeaheadLabel]="node.label"
        (activation)="selectNode(node)"
      >
        <twx-tree-row
          class="node-row"
          density="comfortable"
          [selected]="selectedId() === node.id"
          [activePath]="!!node.children?.some(isSelected)"
          (click)="$event.stopPropagation()"
          (keydown)="$event.stopPropagation()"
        >
          @if (node.children?.length) {
            <button
              class="toggle"
              mat-icon-button
              type="button"
              matTreeNodeToggle
              [disabled]="disabled()"
              [attr.aria-label]="(tree.isExpanded(node) ? 'Collapse ' : 'Expand ') + node.label"
            >
              <i
                class="fa-solid"
                [class.fa-chevron-right]="!tree.isExpanded(node)"
                [class.fa-chevron-down]="tree.isExpanded(node)"
                aria-hidden="true"
              ></i>
            </button>
          } @else {
            <span class="toggle-space"></span>
          }
          <button
            class="node-label"
            mat-button
            type="button"
            [disabled]="disabled()"
            [attr.aria-current]="selectedId() === node.id ? 'page' : null"
            (click)="selectNode(node)"
          >
            <i [class]="'fa-solid ' + node.icon" aria-hidden="true"></i>
            <span>{{ node.label }}</span>
            @if (node.dirty) {
              <i
                class="fa-solid fa-circle dirty-indicator"
                title="Unsaved changes"
                aria-hidden="true"
              ></i>
              <span class="sr-only">Unsaved changes</span>
            }
            @if (node.children?.length) {
              <small>{{ node.children.length }}</small>
            }
          </button>
          @if (node.add) {
            <button
              class="add-node"
              mat-icon-button
              type="button"
              [disabled]="disabled()"
              [attr.aria-label]="'Add ' + node.add"
              [title]="'Add ' + node.add"
              (click)="tree.expand(node); add.emit(node.add)"
            >
              <i class="fa-solid fa-plus" aria-hidden="true"></i>
            </button>
          }
        </twx-tree-row>
      </mat-tree-node>
    </mat-tree>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    mat-tree {
      background: transparent;
    }
    mat-tree-node {
      min-height: 40px;
    }
    mat-tree-node:focus-visible {
      outline: 2px solid var(--tx-border-focus);
      outline-offset: -2px;
    }
    .node-row {
      padding: 0;
    }
    .node-row.is-active-path {
      color: var(--tx-color-link);
    }
    button {
      border: 0;
      background: transparent;
      color: inherit;
      cursor: pointer;
      font: inherit;
    }
    button:focus-visible {
      outline: 2px solid var(--tx-border-focus);
      outline-offset: -2px;
    }
    button:disabled {
      cursor: default;
      opacity: 0.55;
    }
    .toggle,
    .toggle-space {
      width: 24px;
      flex: none;
    }
    .toggle {
      --mat-icon-button-state-layer-size: 24px;
      height: 32px;
      padding: 0;
      font-size: 10px;
    }
    .node-label {
      display: flex;
      min-width: 0;
      flex: 1;
      align-items: center;
      gap: 8px;
      padding: 0 2px;
      justify-content: flex-start;
      height: var(--tx-tree-row-height-comfortable);
      --mat-text-button-label-text-color: var(--tx-text-default);
      text-align: left;
      font-size: 13px;
    }
    .node-row.is-selected .node-label i,
    .node-row.is-active-path .node-label i {
      color: inherit;
    }
    .node-label i {
      width: 16px;
      flex: none;
      text-align: center;
      color: var(--tx-text-subtle);
    }
    .node-label span {
      flex: 1;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .node-label small {
      color: var(--tx-text-subtle);
      font-size: 10px;
    }
    .add-node {
      --mat-icon-button-state-layer-size: 28px;
      width: 28px;
      height: 32px;
      flex: none;
      color: var(--tx-text-muted);
      font-size: 11px;
    }
    .add-node {
      opacity: 0.55;
      transition: opacity 120ms ease;
    }
    .node-row:hover .add-node,
    .node-row:focus-within .add-node,
    .node-row.is-selected .add-node,
    .node-row.is-active-path .add-node {
      opacity: 1;
    }
    @media (hover: none) {
      .add-node {
        opacity: 1;
      }
    }
    .node-label .dirty-indicator {
      width: 6px;
      font-size: 6px;
      color: var(--tx-text-warning);
    }
    .add-node:hover {
      color: var(--tx-color-link);
    }
  `,
})
export class MachinePropertyTree {
  readonly nodes = input.required<MachinePropertyNode[]>();
  readonly selectedId = input.required<string>();
  readonly disabled = input(false);
  readonly selected = output<MachinePropertyNode>();
  readonly add = output<'attribute' | 'measurement' | 'camera'>();
  private readonly tree = viewChild(MatTree<MachinePropertyNode, string>);
  private readonly injector = inject(Injector);
  readonly childrenAccessor = (node: MachinePropertyNode) => node.children ?? [];
  readonly expansionKey = (node: MachinePropertyNode) => node.id;

  readonly isSelected = (node: MachinePropertyNode) => node.id === this.selectedId();

  constructor() {
    effect(() => {
      const selected = this.selectedId();
      const parent = this.nodes().find((node) =>
        node.children?.some((child) => child.id === selected),
      );
      if (parent) afterNextRender(() => this.tree()?.expand(parent), { injector: this.injector });
    });
  }

  protected selectNode(node: MachinePropertyNode): void {
    if (this.disabled()) return;
    if (node.children?.length) this.tree()?.expand(node);
    this.selected.emit(node);
  }
}
