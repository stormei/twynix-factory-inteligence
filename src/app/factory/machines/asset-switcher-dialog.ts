import { PickerSearch } from '../../shared/ui/picker-search';
import { ViewerWorkspaceStore } from '../../core/config/viewer-workspace';
import { AuthSession } from '../../core/auth/auth-session';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { Subject, debounceTime, distinctUntilChanged, map, takeUntil } from 'rxjs';
import { toObservable, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { AssetShortcutStore } from '../../core/config/asset-shortcuts';
import { orderAssetShortcuts } from '../model/asset-shortcuts';
import {
  ThingsBoardFactoryApi,
  type MachineListItem,
} from '../../core/api/thingsboard-factory-api';

/** On-demand authorized directory read. No telemetry subscription or persisted selection cache. */
@Component({
  selector: 'factory-asset-switcher-dialog',
  imports: [MatButtonModule, MatDialogModule, PickerSearch],
  template: `
    <header>
      <h2 mat-dialog-title>{{ data.title || 'Switch asset' }}</h2>
      <button mat-icon-button mat-dialog-close type="button" aria-label="Close asset selector">
        <i class="fa-solid fa-xmark" aria-hidden="true"></i>
      </button>
    </header>
    <mat-dialog-content>
      <twx-picker-search
        label="Search accessible assets"
        placeholder="Search assets"
        [value]="query()"
        (valueChange)="query.set($event)"
        (submitted)="openSingleMatch($event)"
      />
      @if (error()) {
        <div class="error" role="alert">
          {{ error() }}
          <button mat-button type="button" (click)="load()" [disabled]="loading()">Retry</button>
        </div>
      }
      @if (
        !viewerMode() &&
        (shortcuts.shortcuts().pinned.length || shortcuts.shortcuts().recent.length)
      ) {
        <span class="shortcut-hint">Pinned and recently opened first</span>
      }
      <div class="assets" aria-label="Accessible assets">
        @for (asset of filtered(); track asset.id) {
          <div class="asset-row">
            <button
              mat-button
              type="button"
              class="asset"
              [class.current]="asset.id === data.currentId"
              [disabled]="queryPending()"
              (click)="open(asset.id)"
              [attr.aria-current]="asset.id === data.currentId ? 'true' : null"
            >
              <span class="identity"
                ><strong>{{ asset.label || asset.name }}</strong>
                @if (!viewerMode() && asset.label && asset.label !== asset.name) {
                  <small>{{ asset.name }}</small>
                }
              </span>
              @if (asset.id === data.currentId) {
                <i class="fa-solid fa-check" aria-label="Current asset"></i>
              }
            </button>
            @if (!viewerMode()) {
              <button
                mat-icon-button
                type="button"
                class="pin"
                [attr.aria-label]="
                  shortcuts.isPinned(asset.id)
                    ? 'Unpin ' + (asset.label || asset.name)
                    : 'Pin ' + (asset.label || asset.name)
                "
                [attr.aria-pressed]="shortcuts.isPinned(asset.id)"
                (click)="shortcuts.togglePin(asset.id)"
              >
                <i
                  [class]="shortcuts.isPinned(asset.id) ? 'fa-solid fa-star' : 'fa-regular fa-star'"
                  aria-hidden="true"
                ></i>
              </button>
            }
          </div>
        } @empty {
          @if (!loading() && !queryPending() && !error()) {
            <p class="empty">
              {{ query() ? 'No matching assets' : 'No accessible assets' }}
            </p>
          }
        }
      </div>
      @if (loading() || queryPending()) {
        <p role="status">{{ query().trim() ? 'Searching assets…' : 'Loading assets…' }}</p>
      }
      @if (more() && !loading() && !queryPending() && !error()) {
        <button mat-button type="button" (click)="load()">Load more assets</button>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end"
      ><button mat-button mat-dialog-close type="button">Cancel</button></mat-dialog-actions
    >
  `,
  styles: `
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 16px 0;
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
      display: grid;
      gap: 12px;
      padding: 16px;
    }
    .assets {
      display: grid;
      gap: 2px;
    }
    .asset-row {
      display: flex;
      align-items: center;
      min-width: 0;
    }
    .asset-row .asset {
      flex: 1;
      min-width: 0;
      width: auto;
    }
    .pin {
      flex: 0 0 auto;
    }
    .pin[aria-pressed='true'] {
      color: var(--tx-color-link);
    }
    .shortcut-hint {
      font-size: 11px;
      color: var(--tx-text-muted);
    }
    .asset {
      min-height: 48px;
      width: 100%;
      justify-content: flex-start;
      padding: 8px 12px;
      text-align: left;
    }
    .asset.current {
      background: var(--tx-surface-selected);
      color: var(--tx-color-link);
    }
    .identity {
      display: inline-flex;
      flex-direction: column;
      gap: 2px;
    }
    strong {
      font-size: 13px;
      font-weight: 600;
    }
    small {
      color: var(--tx-text-muted);
      font-size: 11px;
    }
    .asset i {
      margin-left: 12px;
      font-size: 12px;
    }
    .empty {
      padding: 16px;
      text-align: center;
      color: var(--tx-text-muted);
      font-size: 13px;
    }
    .error {
      color: var(--tx-text-danger);
      font-size: 13px;
    }
    mat-dialog-actions {
      border-top: 1px solid var(--tx-border-muted);
    }
  `,
})
export class AssetSwitcherDialog {
  protected readonly viewerMode = inject(AuthSession).viewerMode;
  private readonly workspace = inject(ViewerWorkspaceStore);
  protected readonly data = inject<{ currentId: string; title?: string }>(MAT_DIALOG_DATA);
  protected readonly dialog = inject(MatDialogRef<AssetSwitcherDialog, string>);
  protected readonly shortcuts = inject(AssetShortcutStore);
  private readonly api = inject(ThingsBoardFactoryApi);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly query = signal('');
  private readonly appliedQuery = signal('');
  protected readonly queryPending = computed(
    () => this.query().trim().slice(0, 256) !== this.appliedQuery(),
  );
  private readonly readCancelled = new Subject<void>();
  private generation = 0;
  protected readonly rows = signal<MachineListItem[]>([]);
  protected readonly filtered = computed(() => {
    const query = this.query().trim().toLocaleLowerCase();
    const rows = (
      this.queryPending()
        ? this.rows().filter((row) =>
            `${row.label ?? ''} ${row.name}`.toLocaleLowerCase().includes(query),
          )
        : this.rows()
    ).filter((row) => this.workspace.allowsAsset(row.id));
    return this.viewerMode()
      ? [...rows].sort((a, b) => (a.label || a.name).localeCompare(b.label || b.name))
      : orderAssetShortcuts(rows, this.shortcuts.shortcuts());
  });
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly more = signal(true);
  private page = 0;
  constructor() {
    this.destroyRef.onDestroy(() => {
      this.generation++;
      this.readCancelled.next();
      this.readCancelled.complete();
    });
    this.load();
    toObservable(this.query)
      .pipe(
        map((value) => value.trim().slice(0, 256)),
        debounceTime(250),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((search) => {
        if (search === this.appliedQuery()) return;
        this.generation++;
        this.readCancelled.next();
        this.appliedQuery.set(search);
        this.rows.set([]);
        this.page = 0;
        this.more.set(true);
        this.loading.set(false);
        this.load();
      });
  }
  protected openSingleMatch(event: Event): void {
    if (this.loading() || this.queryPending() || this.more()) return;
    const rows = this.filtered();
    if (rows.length === 1) {
      event.preventDefault();
      this.open(rows[0]!.id);
    }
  }
  protected open(id: string): void {
    if (
      this.queryPending() ||
      !this.rows().some((row) => row.id === id) ||
      !this.workspace.allowsAsset(id)
    )
      return;
    this.shortcuts.visited(id);
    this.dialog.close(id);
  }
  protected load(): void {
    if (this.loading()) return;
    const generation = ++this.generation;
    this.loading.set(true);
    this.error.set('');
    this.api
      .listMachines(this.page, 100, this.appliedQuery())
      .pipe(takeUntil(this.readCancelled), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rows) => {
          if (generation !== this.generation) return;
          this.rows.update((existing) => [
            ...existing,
            ...rows.filter((row) => !existing.some((item) => item.id === row.id)),
          ]);
          this.more.set(rows.length === 100);
          this.page++;
          this.loading.set(false);
        },
        error: () => {
          if (generation !== this.generation) return;
          this.error.set('Could not load assets.');
          this.loading.set(false);
        },
      });
  }
}
