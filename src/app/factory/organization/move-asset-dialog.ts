import { PickerSearch } from '../../shared/ui/picker-search';
import {
  ElementRef,
  Injector,
  afterNextRender,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatTree, MatTreeModule } from '@angular/material/tree';
import { EquipmentHierarchyApi } from '../../core/api/equipment-hierarchy';
import { AuthSession } from '../../core/auth/auth-session';
import {
  locationPath,
  moveDestinationTree,
  samePlacement,
  type EquipmentHierarchy,
  type HierarchyNode,
} from '../model/equipment-hierarchy';

@Component({
  selector: 'factory-move-asset-dialog',
  imports: [MatDialogModule, MatButtonModule, MatTreeModule, PickerSearch],
  template: `
    <header>
      <h2 mat-dialog-title>Move to location</h2>
      <button
        mat-icon-button
        type="button"
        aria-label="Close move dialog"
        [disabled]="saving()"
        (click)="ref.close()"
      >
        <i class="fa-solid fa-xmark" aria-hidden="true"></i>
      </button>
    </header>
    <mat-dialog-content>
      @if (loading()) {
        <p role="status">Loading locations…</p>
      }
      @if (child(); as asset) {
        <strong class="asset-name">{{ asset.name }}</strong>
        <dl class="placement-context">
          <dt>Current location</dt>
          <dd>
            @for (parent of parents(); track parent) {
              <div>{{ path(parent) }}</div>
            } @empty {
              No location assigned
            }
          </dd>
        </dl>
      }
      @if (error()) {
        <div role="alert" class="error">
          {{ error() }}
          <button mat-button type="button" (click)="load()" [disabled]="loading() || saving()">
            Refresh locations
          </button>
        </div>
      }
      @if (child() && !loading() && !error()) {
        <twx-picker-search
          label="Search destinations"
          placeholder="Search sites or areas"
          [maxLength]="200"
          [disabled]="saving()"
          [value]="query()"
          (valueChange)="query.set($event)"
        />
        <mat-tree
          #tree
          [dataSource]="roots()"
          [childrenAccessor]="children"
          [expansionKey]="key"
          aria-label="Destination locations"
        >
          <mat-tree-node
            *matTreeNodeDef="let node"
            matTreeNodePadding
            [matTreeNodePaddingIndent]="18"
            [isExpandable]="node.children.length > 0"
            [isDisabled]="saving()"
            [cdkTreeNodeTypeaheadLabel]="node.name"
            (activation)="choose(node.id)"
          >
            @if (node.children.length) {
              <button
                mat-icon-button
                type="button"
                matTreeNodeToggle
                [disabled]="saving()"
                [attr.aria-label]="(tree.isExpanded(node) ? 'Collapse ' : 'Expand ') + node.name"
              >
                <i
                  [class]="
                    tree.isExpanded(node) ? 'fa-solid fa-chevron-down' : 'fa-solid fa-chevron-right'
                  "
                  aria-hidden="true"
                ></i>
              </button>
            } @else {
              <span class="tree-spacer" aria-hidden="true"></span>
            }
            <button
              mat-button
              type="button"
              class="destination"
              [class.selected]="destination() === node.id"
              [attr.aria-pressed]="destination() === node.id"
              [disabled]="saving()"
              (click)="choose(node.id)"
              [title]="path(node.id)"
            >
              <i
                [class]="node.type === 'FACTORY' ? 'fa-solid fa-building' : 'fa-solid fa-folder'"
                aria-hidden="true"
              ></i>
              <span>{{ node.name }}</span>
              @if (parents().includes(node.id)) {
                <small>Current</small>
              }
              @if (destination() === node.id) {
                <i class="fa-solid fa-check" aria-hidden="true"></i>
              }
            </button>
          </mat-tree-node>
        </mat-tree>
        @if (!roots().length) {
          <p role="status">
            {{
              query()
                ? 'No matching locations.'
                : 'No destination available. Create a site or area in App settings.'
            }}
          </p>
        }
        @if (destination()) {
          <p class="destination-path">
            <span>Move to</span><strong>{{ path(destination()) }}</strong>
          </p>
        }
        @if (changesSite()) {
          <p class="site-note">Moving between sites may require updating site dashboards.</p>
        }
        @if (checkingAccess()) {
          <p role="status">Checking destination access…</p>
        }
        @if (accessError()) {
          <p role="alert" class="error">{{ accessError() }}</p>
        }
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" [disabled]="saving()" (click)="ref.close()">Cancel</button>
      <button mat-flat-button type="button" [disabled]="!canMove()" (click)="move()">
        {{ saving() ? 'Moving…' : 'Move asset' }}
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 16px 0 24px;
    }
    h2[mat-dialog-title] {
      padding: 0;
      margin: 0;
      font-size: 18px;
    }
    h2[mat-dialog-title]::before {
      display: none;
    }
    mat-dialog-content {
      padding: 16px 24px;
      min-height: 160px;
    }
    .asset-name {
      font-size: 15px;
      color: var(--tx-text-strong);
    }
    .placement-context {
      display: grid;
      grid-template-columns: 112px minmax(0, 1fr);
      gap: 10px;
      font-size: 12px;
      margin: 12px 0 18px;
    }
    dt {
      color: var(--tx-text-muted);
    }
    dd {
      margin: 0;
      overflow-wrap: anywhere;
    }
    twx-picker-search {
      width: 100%;
      box-sizing: border-box;
    }
    mat-tree {
      background: transparent;
      margin-top: 12px;
    }
    mat-tree-node {
      min-height: 40px;
    }
    mat-tree-node > button[mat-icon-button],
    .tree-spacer {
      width: 32px;
      height: 32px;
      flex: none;
    }
    .destination {
      flex: 1;
      min-width: 0;
      justify-content: flex-start;
      text-align: left;
    }
    .destination span {
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .destination i {
      margin: 0 8px;
    }
    .destination small {
      margin-left: 10px;
      font-size: 10px;
      color: var(--tx-text-muted);
    }
    .selected {
      background: var(--tx-surface-info);
      color: var(--tx-color-link);
    }
    .destination-path {
      border-top: 1px solid var(--tx-border-muted);
      padding-top: 14px;
      display: grid;
      gap: 4px;
      font-size: 12px;
      overflow-wrap: anywhere;
    }
    .destination-path span {
      color: var(--tx-text-muted);
    }
    .site-note {
      font-size: 12px;
      color: var(--tx-text-muted);
    }
    .error {
      color: var(--tx-text-danger);
      font-size: 13px;
    }
  `,
})
export class MoveAssetDialog {
  readonly ref = inject(MatDialogRef<MoveAssetDialog>);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly data = inject<{ assetId: string }>(MAT_DIALOG_DATA);
  private readonly api = inject(EquipmentHierarchyApi);
  private readonly auth = inject(AuthSession);
  readonly hierarchy = signal<EquipmentHierarchy>({ assets: [], links: [] });
  readonly child = computed(() => this.hierarchy().assets.find((a) => a.id === this.data.assetId));
  readonly parents = signal<string[]>([]);
  readonly query = signal('');
  readonly destination = signal('');
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly checkingAccess = signal(false);
  readonly accessError = signal('');
  private readonly destinationAllowed = signal(false);
  readonly roots = computed(() =>
    moveDestinationTree(this.hierarchy(), this.data.assetId, this.query()),
  );
  readonly changesSite = computed(() => {
    const site = (id: string): string => {
      const seen = new Set<string>();
      while (id && !seen.has(id)) {
        seen.add(id);
        if (this.hierarchy().assets.find((a) => a.id === id)?.type === 'FACTORY') return id;
        id = this.hierarchy().links.find((l) => l.child === id)?.parent ?? '';
      }
      return '';
    };
    const target = site(this.destination());
    return !!target && this.parents().some((parent) => !!site(parent) && site(parent) !== target);
  });
  readonly canMove = computed(
    () =>
      !!this.child() &&
      !!this.destination() &&
      !samePlacement(this.parents(), [this.destination()]) &&
      this.destinationAllowed() &&
      !this.loading() &&
      !this.saving() &&
      !this.error() &&
      !this.checkingAccess(),
  );
  readonly children = (node: HierarchyNode) => node.children;
  readonly key = (node: HierarchyNode) => node.id;
  private readonly tree = viewChild<MatTree<HierarchyNode>>('tree');
  private generation = 0;
  private selectionGeneration = 0;
  private destroyed = false;
  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.generation++;
      this.selectionGeneration++;
    });
    effect(() => {
      const tree = this.tree(),
        selected = this.destination(),
        query = this.query();
      const find = (nodes: HierarchyNode[]): boolean =>
        nodes.some((node) => {
          if (node.id === selected) return true;
          if (find(node.children)) {
            tree?.expand(node);
            return true;
          }
          return false;
        });
      find(this.roots());
      if (query.trim()) tree?.expandAll();
    });
    void this.load();
  }
  path(id: string) {
    return locationPath(this.hierarchy(), id);
  }
  async load() {
    if (this.saving()) return;
    const generation = ++this.generation;
    this.selectionGeneration++;
    this.loading.set(true);
    this.error.set('');
    this.accessError.set('');
    this.destination.set('');
    this.destinationAllowed.set(false);
    this.checkingAccess.set(false);
    this.hierarchy.set({ assets: [], links: [] });
    this.parents.set([]);
    this.query.set('');
    try {
      if (!this.auth.canConfigure())
        throw new Error('Moving assets requires tenant administrator access.');
      const [hierarchy, parents] = await Promise.all([
        this.api.load(),
        this.api.parentIds(this.data.assetId),
      ]);
      if (this.destroyed || generation !== this.generation) return;
      const child = hierarchy.assets.find((a) => a.id === this.data.assetId);
      if (!child || child.type === 'FACTORY')
        throw new Error('Choose a readable asset or area. Sites cannot be moved.');
      this.hierarchy.set(hierarchy);
      this.parents.set(parents);
      if (parents.some((id) => !hierarchy.assets.some((a) => a.id === id)))
        throw new Error(
          'This account cannot access the current location. Placement cannot be changed.',
        );
      if (!(await this.auth.canEditAsset(child.id)))
        throw new Error('This account cannot move this asset.');
      if (this.destroyed || generation !== this.generation) return;
      // Preselect current placement for orientation, but never enable a no-op move.
      if (parents.length === 1) this.destination.set(parents[0]!);
    } catch (error) {
      if (!this.destroyed && generation === this.generation)
        this.error.set(error instanceof Error ? error.message : 'Locations could not be loaded.');
    } finally {
      if (!this.destroyed && generation === this.generation) {
        this.loading.set(false);
        afterNextRender(
          () => {
            if (!this.destroyed && generation === this.generation)
              this.host.nativeElement
                .querySelector<HTMLInputElement>('input[type=search]')
                ?.focus();
          },
          { injector: this.injector },
        );
      }
    }
  }
  async choose(id: string) {
    if (this.saving() || this.loading() || this.error()) return;
    const generation = ++this.selectionGeneration;
    this.destination.set(id);
    this.destinationAllowed.set(false);
    this.accessError.set('');
    this.checkingAccess.set(true);
    try {
      const allowed = await this.auth.canEditAsset(id);
      if (this.destroyed || generation !== this.selectionGeneration) return;
      this.destinationAllowed.set(allowed);
      if (!allowed) this.accessError.set('This account cannot place assets in that location.');
    } catch {
      if (!this.destroyed && generation === this.selectionGeneration)
        this.accessError.set('Destination access could not be verified.');
    } finally {
      if (!this.destroyed && generation === this.selectionGeneration)
        this.checkingAccess.set(false);
    }
  }
  async move() {
    if (!this.canMove()) return;
    const destination = this.destination();
    this.saving.set(true);
    this.ref.disableClose = true;
    try {
      await this.api.move(this.data.assetId, destination, this.parents());
      if (!this.destroyed)
        this.ref.close({ destinationId: destination, path: this.path(destination) });
    } catch (error) {
      if (!this.destroyed)
        this.error.set(
          error instanceof Error
            ? error.message
            : 'Move could not be confirmed. Refresh locations before trying again.',
        );
    } finally {
      if (!this.destroyed) {
        this.saving.set(false);
        this.ref.disableClose = false;
      }
    }
  }
}
