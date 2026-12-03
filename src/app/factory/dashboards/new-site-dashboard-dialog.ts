import { Component, ElementRef, ViewChild, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { dashboardAssetIds, siteAssetIds, type SiteDashboardScope } from '../model/site-dashboards';
import { descendants, locationPath, type EquipmentHierarchy } from '../model/equipment-hierarchy';
import type { NewSiteDashboard } from '../../core/config/dashboard-launch';
export interface DashboardDialogData {
  hierarchy: EquipmentHierarchy;
  sites: Array<{ id: string; name: string }>;
  names: Record<string, string[]>;
  siteId?: string;
  initial?: NewSiteDashboard;
  fixedSite?: boolean;
}
@Component({
  selector: 'factory-new-site-dashboard-dialog',
  imports: [FormsModule, MatDialogModule, MatButtonModule, MatInputModule],
  template: `<form (submit)="submit($event)">
    <h2 mat-dialog-title>{{ data.initial ? 'Dashboard scope' : 'New dashboard' }}</h2>
    <mat-dialog-content>
      <label class="twx-field"
        ><span>Name *</span
        ><input
          #nameField
          matInput
          class="twx-input"
          maxlength="80"
          [value]="name()"
          (input)="name.set($any($event.target).value)"
          cdkFocusInitial
      /></label>
      <label class="twx-field"
        ><span>Site *</span
        ><select
          matNativeControl
          class="twx-input"
          [ngModel]="siteId()"
          (ngModelChange)="siteChanged($event)"
          name="site"
          [disabled]="!!data.fixedSite"
        >
          @for (s of data.sites; track s.id) {
            <option [value]="s.id">{{ s.name }}</option>
          }
        </select></label
      >
      <label class="twx-field"
        ><span>Scope</span
        ><select
          matNativeControl
          class="twx-input"
          [ngModel]="kind()"
          (ngModelChange)="kind.set($event)"
          name="scope"
        >
          <option value="site">Entire site</option>
          <option value="area">Area</option>
          <option value="assets">Selected assets</option>
        </select></label
      >
      @if (kind() === 'area') {
        <label class="twx-field"
          ><span>Area *</span
          ><select
            matNativeControl
            class="twx-input"
            [ngModel]="areaId()"
            (ngModelChange)="areaId.set($event)"
            name="area"
          >
            <option value="">Select area</option>
            @for (a of areas(); track a.id) {
              <option [value]="a.id">{{ path(a.id) }}</option>
            }
          </select></label
        >
      }
      @if (kind() === 'assets') {
        <div class="asset-selection">
          <label class="twx-field"
            ><span>Assets · {{ assetIds().length }} selected</span
            ><input
              matInput
              class="twx-input"
              type="search"
              aria-label="Search available assets"
              [value]="search()"
              (input)="search.set($any($event.target).value)"
          /></label>
          <div class="asset-list" role="group" aria-label="Dashboard assets">
            @for (a of filteredAssets(); track a.id) {
              <label
                ><input
                  type="checkbox"
                  [checked]="assetIds().includes(a.id)"
                  (change)="toggle(a.id, $any($event.target).checked)"
                />{{ a.name }}</label
              >
            }
            @if (!filteredAssets().length) {
              <p>No matching assets in this site.</p>
            }
          </div>
        </div>
      }
      <label class="default"
        ><input
          type="checkbox"
          [checked]="isDefault()"
          (change)="isDefault.set($any($event.target).checked)"
        />Set as the site’s default dashboard</label
      >
      @if (error()) {
        <p class="failure" role="alert">{{ error() }}</p>
      }</mat-dialog-content
    ><mat-dialog-actions align="end"
      ><button mat-button type="button" mat-dialog-close>Cancel</button
      ><button mat-flat-button type="submit">
        {{ data.initial ? 'Apply scope' : 'Create dashboard' }}
      </button></mat-dialog-actions
    >
  </form>`,
  styles: `
    mat-dialog-content {
      display: grid;
      gap: 18px;
      min-width: 0;
    }
    .twx-field {
      display: grid;
      gap: 6px;
      font-size: 13px;
    }
    .default {
      font-size: 13px;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .asset-list {
      max-height: 200px;
      overflow: auto;
      border: 1px solid var(--tx-border-subtle);
      margin-top: 8px;
    }
    .asset-list label {
      display: flex;
      align-items: center;
      gap: 10px;
      min-height: 38px;
      padding: 4px 10px;
      font-size: 13px;
    }
    .asset-list label:hover {
      background: var(--tx-surface-2);
    }
    .failure {
      font-size: 13px;
      color: var(--tx-state-fault-text);
    }
    p {
      font-size: 13px;
      padding: 8px;
    }
  `,
})
export class NewSiteDashboardDialog {
  readonly data = inject<DashboardDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<NewSiteDashboardDialog, NewSiteDashboard>);
  @ViewChild('nameField') private nameField?: ElementRef<HTMLInputElement>;
  readonly name = signal(this.data.initial?.name ?? '');
  readonly siteId = signal(
    this.data.initial?.siteId ?? this.data.siteId ?? this.data.sites[0]?.id ?? '',
  );
  readonly kind = signal<SiteDashboardScope['kind']>(this.data.initial?.scope.kind ?? 'site');
  readonly areaId = signal(
    this.data.initial?.scope.kind === 'area' ? this.data.initial.scope.areaId : '',
  );
  readonly assetIds = signal<string[]>(
    this.data.initial?.scope.kind === 'assets' ? [...this.data.initial.scope.assetIds] : [],
  );
  readonly isDefault = signal(this.data.initial?.isDefault ?? false);
  readonly search = signal('');
  readonly error = signal('');
  readonly areas = computed(() => {
    const ids = descendants(this.data.hierarchy, this.siteId());
    return this.data.hierarchy.assets.filter((a) => a.type === 'AREA' && ids.has(a.id));
  });
  readonly assets = computed(() => {
    try {
      const ids = siteAssetIds(this.data.hierarchy, this.siteId());
      return this.data.hierarchy.assets.filter((a) => ids.has(a.id));
    } catch {
      return [];
    }
  });
  readonly filteredAssets = computed(() =>
    this.assets().filter((a) =>
      a.name.toLocaleLowerCase().includes(this.search().trim().toLocaleLowerCase()),
    ),
  );
  path(id: string) {
    return locationPath(this.data.hierarchy, id);
  }
  siteChanged(id: string) {
    this.siteId.set(id);
    this.areaId.set('');
    this.assetIds.set([]);
    this.search.set('');
    this.error.set('');
  }
  toggle(id: string, checked: boolean) {
    this.assetIds.update((ids) =>
      checked ? [...new Set([...ids, id])] : ids.filter((x) => x !== id),
    );
  }
  submit(event: Event) {
    event.preventDefault();
    this.error.set('');
    try {
      const name = this.name().trim();
      if (
        !name ||
        name.length > 80 ||
        (this.data.names[this.siteId()] ?? []).some(
          (n) => n.toLocaleLowerCase() === name.toLocaleLowerCase(),
        )
      ) {
        this.nameField?.nativeElement.focus();
        throw new Error('Enter a unique dashboard name of up to 80 characters.');
      }
      if (!this.data.sites.some((s) => s.id === this.siteId()))
        throw new Error('Choose an editable site.');
      const scope: SiteDashboardScope =
        this.kind() === 'site'
          ? { kind: 'site' }
          : this.kind() === 'area'
            ? { kind: 'area', areaId: this.areaId() }
            : { kind: 'assets', assetIds: [...this.assetIds()] };
      dashboardAssetIds(this.data.hierarchy, this.siteId(), {
        id: 'draft',
        name,
        schemaVersion: 2,
        scope,
        widgets: [],
      });
      this.ref.close({ siteId: this.siteId(), name, isDefault: this.isDefault(), scope });
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Check the dashboard scope.');
    }
  }
}
