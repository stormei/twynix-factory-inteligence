import { operationsRoute } from '../../core/layout/navigation-model';
import { PickerSearch } from '../../shared/ui/picker-search';
import { TwynixTreeRowComponent } from '../../shared/ui/twynix-tree-row/twynix-tree-row.component';
import {
  Component,
  computed,
  afterRenderEffect,
  inject,
  viewChild,
  signal,
  output,
  input,
} from '@angular/core';
import { MatTree, MatTreeModule } from '@angular/material/tree';
import { MatButtonModule } from '@angular/material/button';
import { Router, RouterLink, NavigationEnd } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map, startWith } from 'rxjs';
import { AuthSession } from '../../core/auth/auth-session';
import { LocationNavigationState } from './location-navigation-state';
import {
  searchLocationTree,
  locationFilterTree,
  type HierarchyNode,
} from '../model/equipment-hierarchy';
@Component({
  selector: 'factory-location-navigation',
  imports: [MatTreeModule, MatButtonModule, RouterLink, PickerSearch, TwynixTreeRowComponent],
  template: `
    <aside aria-label="Location navigation">
      @if (!flatViewer() || state.hierarchy().assets.length > 6 || search()) {
        <twx-picker-search
          class="location-search"
          [label]="
            filterOnly()
              ? 'Search locations'
              : flatViewer()
                ? 'Search assigned equipment'
                : 'Search locations and assets'
          "
          [placeholder]="
            filterOnly()
              ? 'Search sites or areas'
              : flatViewer()
                ? 'Find equipment'
                : 'Search locations or assets'
          "
          [value]="search()"
          (valueChange)="search.set($event)"
        />
      }
      @if (!flatViewer()) {
        <twx-tree-row density="comfortable" [selected]="!state.selected() && !assetId()">
          <span class="tree-spacer" aria-hidden="true"></span>
          <button
            mat-button
            class="location-label"
            type="button"
            (click)="openLocation('')"
            [attr.aria-current]="!state.selected() && !assetId() ? 'page' : null"
          >
            <i class="fa-solid fa-globe type-icon" aria-hidden="true"></i
            ><span class="node-name">All locations</span>
            @if (!state.selected() && !assetId()) {
              <i class="fa-solid fa-check selection-mark" aria-hidden="true"></i>
            }
          </button>
        </twx-tree-row>
      }
      @if (state.loading()) {
        <p role="status">Loading locations…</p>
      }
      @if (state.error()) {
        <p role="alert">
          {{ state.error() }}
          <button mat-button type="button" (click)="state.refresh()" [disabled]="state.loading()">
            Retry
          </button>
        </p>
      }
      @if (state.forest().conflicts.length) {
        <p role="status">Some locations need review.</p>
      }
      @if (search().trim() && !roots().length && !state.loading() && !state.error()) {
        <p role="status">
          {{ filterOnly() ? 'No matching locations.' : 'No matching locations or assets.' }}
        </p>
      }
      <div class="tree-scroll">
        <mat-tree
          #tree
          [dataSource]="roots()"
          [childrenAccessor]="children"
          [expansionKey]="key"
          [attr.aria-label]="filterOnly() ? 'Sites and areas' : 'Locations and assets'"
        >
          <mat-tree-node
            *matTreeNodeDef="let node"
            matTreeNodePadding
            [matTreeNodePaddingIndent]="16"
            [isExpandable]="!!node.children.length"
            [cdkTreeNodeTypeaheadLabel]="node.name"
            [attr.aria-label]="node.name"
            [attr.aria-selected]="active(node.id)"
            (activation)="open(node)"
          >
            <twx-tree-row
              density="comfortable"
              [selected]="active(node.id)"
              (click)="$event.stopPropagation()"
              (keydown.enter)="$event.stopPropagation()"
              (keydown.space)="$event.stopPropagation()"
            >
              @if (node.children.length) {
                <button
                  class="twx-tree-row__expander"
                  type="button"
                  matTreeNodeToggle
                  [attr.aria-label]="(tree.isExpanded(node) ? 'Collapse ' : 'Expand ') + node.name"
                >
                  <i
                    [class]="
                      tree.isExpanded(node)
                        ? 'fa-solid fa-chevron-down'
                        : 'fa-solid fa-chevron-right'
                    "
                    aria-hidden="true"
                  ></i>
                </button>
              } @else {
                <span class="tree-spacer" aria-hidden="true"></span>
              }
              <button
                mat-button
                class="location-label"
                type="button"
                (click)="open(node)"
                [attr.aria-current]="active(node.id) ? 'page' : null"
                [title]="node.name"
              >
                <i
                  class="fa-solid type-icon"
                  [class.fa-building]="node.type === 'FACTORY'"
                  [class.fa-folder]="node.type === 'AREA'"
                  [class.fa-industry]="node.type === 'MACHINE'"
                  aria-hidden="true"
                ></i>
                <span class="node-name"
                  >{{ node.name }}
                  @if (
                    node.type === 'MACHINE' &&
                    auth.canConfigure() &&
                    !state.hierarchy().links.some(parentOf(node.id))
                  ) {
                    <small>Unassigned</small>
                  }
                </span>
                @if (active(node.id)) {
                  <i class="fa-solid fa-check selection-mark" aria-hidden="true"></i>
                } @else if (node.type !== 'MACHINE') {
                  <small class="node-kind">{{ node.type === 'FACTORY' ? 'Site' : 'Area' }}</small>
                }
              </button>
            </twx-tree-row>
          </mat-tree-node>
        </mat-tree>
      </div>
      @if (
        !state.loading() && !state.error() && !state.hierarchy().assets.length && !search().trim()
      ) {
        <p>{{ compactViewer() ? 'No assigned equipment.' : 'No locations configured.' }}</p>
      }
      @if (showActions()) {
        <footer>
          <button
            mat-icon-button
            type="button"
            aria-label="Refresh locations"
            [disabled]="state.loading()"
            (click)="state.refresh()"
          >
            <i class="fa-solid fa-rotate-right" aria-hidden="true"></i>
          </button>
          @if (auth.canConfigure()) {
            <a mat-button routerLink="/organization" (click)="selected.emit()">Manage locations</a>
          }
        </footer>
      }
    </aside>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
      background: transparent;
    }
    .location-search {
      margin-bottom: 10px;
    }
    .tree-scroll {
      max-height: var(--equipment-tree-height, min(380px, calc(100dvh - 260px)));
      overflow: auto;
      margin-top: 6px;
    }
    mat-tree {
      background: transparent;
    }
    mat-tree-node {
      min-width: 0;
      min-height: var(--tx-tree-row-height-comfortable);
    }
    .tree-spacer {
      width: var(--tx-tree-expander-size);
      flex: none;
    }
    .location-label {
      min-width: 0;
      flex: 1;
      width: auto;
      overflow: hidden;
      justify-content: flex-start;
      padding: 0 4px;
      text-align: left;
      color: var(--tx-text-default);
    }
    .location-label .type-icon {
      width: 18px;
      flex: none;
      margin-right: 8px;
      font-size: 12px;
      color: var(--tx-color-link);
      text-align: center;
    }
    .node-name {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .location-label small {
      color: var(--tx-text-subtle);
      font-size: 10px;
    }
    .node-name small {
      display: block;
      line-height: 1.2;
    }
    .node-kind,
    .selection-mark {
      flex: none;
      margin-left: auto;
      padding-left: 8px;
    }
    .selection-mark {
      color: var(--tx-color-link);
      font-size: 11px;
    }
    p {
      padding: 0 8px;
      font-size: var(--tx-font-size-sm);
      color: var(--tx-text-muted);
    }
    footer {
      display: flex;
      align-items: center;
      border-top: 1px solid var(--tx-border-muted);
      margin-top: 12px;
      padding-top: 6px;
    }
    footer button {
      width: 32px;
      height: 32px;
      padding: 0;
    }
    footer i {
      font-size: 12px;
    }
  `,
})
export class LocationNavigation {
  readonly selected = output<void>();
  readonly showActions = input(true);
  readonly compactViewer = input(false);
  readonly filterOnly = input(false);
  readonly flatViewer = computed(
    () =>
      this.compactViewer() &&
      this.auth.viewerMode() &&
      !this.state.loading() &&
      !this.state.error() &&
      this.state.hierarchy().assets.every((a) => a.type === 'MACHINE'),
  );
  readonly search = signal('');
  readonly roots = computed(() =>
    searchLocationTree(
      this.filterOnly() ? locationFilterTree(this.state.forest().roots) : this.state.forest().roots,
      this.search(),
    ),
  );
  readonly state = inject(LocationNavigationState);
  readonly auth = inject(AuthSession);
  private readonly router = inject(Router);
  private readonly tree = viewChild<MatTree<HierarchyNode>>('tree');
  private readonly path = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.router.url),
      startWith(this.router.url),
    ),
    { initialValue: this.router.url },
  );
  readonly assetId = computed(() =>
    this.filterOnly()
      ? ''
      : /^\/machines\/([^/?#]+)/.exec(this.path())?.[1] ||
        /^\/dashboards\/(?!assets(?:\/|$))([^/?#]+)/.exec(this.path())?.[1] ||
        '',
  );
  readonly children = (node: HierarchyNode) => node.children;
  readonly key = (node: HierarchyNode) => node.id;
  readonly parentOf = (id: string) => (link: { child: string }) => link.child === id;
  constructor() {
    afterRenderEffect(() => {
      const tree = this.tree();
      const target = this.assetId() || this.state.selected();
      const find = (nodes: HierarchyNode[]): boolean => {
        for (const node of nodes) {
          if (node.id === target) return true;
          if (find(node.children)) {
            tree?.expand(node);
            return true;
          }
        }
        return false;
      };
      if (this.search().trim()) tree?.expandAll();
      find(this.roots());
    });
  }
  active(id: string) {
    return id === (this.assetId() || this.state.selected());
  }
  async openLocation(id: string) {
    if (this.filterOnly()) {
      this.state.select(id);
      this.search.set('');
      this.selected.emit();
      return;
    }
    const path = this.router.url.split(/[?#]/, 1)[0];
    if (
      ['/overview', '/setup', '/machines', '/reports', '/insights', '/my-assets'].includes(path!) ||
      (await this.router.navigateByUrl(this.auth.viewerMode() ? '/my-assets' : '/overview'))
    ) {
      this.state.select(id);
      this.search.set('');
      this.selected.emit();
    }
  }
  async open(node: HierarchyNode) {
    if (this.filterOnly()) {
      if (node.type !== 'MACHINE') await this.openLocation(node.id);
      return;
    }
    // Explicit Site navigation opens its saved default; no existing view is rebound.
    if (node.type === 'FACTORY' && operationsRoute(this.router.url)) {
      if (await this.router.navigate(['/dashboards', node.id])) {
        this.state.select(node.id);
        this.search.set('');
        this.selected.emit();
      }
      return;
    }
    if (node.type !== 'MACHINE') return this.openLocation(node.id);
    if (await this.router.navigate(['/machines', node.id])) {
      const parent = this.state.hierarchy().links.find((l) => l.child === node.id)?.parent || '';
      if (!this.state.ids()?.includes(node.id)) this.state.select(parent);
      this.search.set('');
      this.selected.emit();
    }
  }
}
