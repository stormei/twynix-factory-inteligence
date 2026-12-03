import { ViewerAssetAssignments } from './viewer-asset-assignments';
import { ViewerDisplaySettings } from './viewer-display-settings';
import { ReasonAccessConfirmation } from './reason-access-confirmation';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { ViewerAssignmentsApi } from '../../core/api/viewer-assignments';
import { ThingsBoardFactoryApi, MachineListItem } from '../../core/api/thingsboard-factory-api';
import { machineDashboards } from '../model/automatic-dashboard';
import { ViewerWorkspace, parseViewerWorkspace } from '../model/viewer-workspace';
import { MachineDashboardDefinition } from '../model/factory-model';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
import { UnsavedChangesDialog } from '../../shared/ui/unsaved-changes-dialog';
@Component({
  selector: 'factory-viewer-assignments',
  imports: [
    FormsModule,
    RouterLink,
    MatButtonModule,
    ViewerAssetAssignments,
    ViewerDisplaySettings,
  ],
  templateUrl: './viewer-assignments.html',
  styleUrl: './viewer-assignments.scss',
})
export class ViewerAssignmentsPage {
  private api = inject(ViewerAssignmentsApi);
  private factory = inject(ThingsBoardFactoryApi);
  private notes = inject(OperationNotifications);
  private dialog = inject(MatDialog);
  readonly users = signal<Array<{ id: { id: string }; email: string }>>([]);
  readonly assets = signal<MachineListItem[]>([]);
  readonly catalogs = signal<Record<string, MachineDashboardDefinition[]>>({});
  readonly selected = signal('');
  readonly busy = signal(false);
  readonly error = signal('');
  readonly draft = signal<ViewerWorkspace>({
    schemaVersion: 1,
    assets: [],
    landing: null,
    display: { rotate: false, intervalSeconds: 60 },
  });
  private baseline: ViewerWorkspace | null = null;
  constructor() {
    void this.init();
  }
  private async init() {
    this.busy.set(true);
    try {
      this.users.set(await this.api.users());
      const rows: MachineListItem[] = [];
      for (let p = 0; p < 50; p++) {
        const page = await firstValueFrom(this.factory.listMachines(p, 100));
        rows.push(...page);
        if (page.length < 100) break;
      }
      this.assets.set(rows);
    } catch (e: any) {
      this.error.set(e.message || 'Could not load configuration.');
    } finally {
      this.busy.set(false);
    }
  }
  hasSavedProfile() {
    return this.baseline !== null;
  }
  dirty() {
    return (
      JSON.stringify(this.draft()) !==
      JSON.stringify(
        this.baseline ?? {
          schemaVersion: 1,
          assets: [],
          landing: null,
          display: { rotate: false, intervalSeconds: 60 },
        },
      )
    );
  }
  async canLeave() {
    if (this.busy()) return false;
    if (!this.dirty()) return true;
    return (
      (await firstValueFrom(
        this.dialog.open(UnsavedChangesDialog, { width: '420px' }).afterClosed(),
      )) === true
    );
  }
  async changeUser(id: string, picker: HTMLSelectElement): Promise<void> {
    try {
      await this.selectUser(id);
    } finally {
      // Cancel keeps the same model value, so ngModel alone cannot restore the native picker.
      picker.value = this.selected();
    }
  }
  async selectUser(id: string) {
    if (this.busy() || !(await this.canLeave())) return;
    this.selected.set(id);
    if (!id) {
      this.baseline = null;
      this.discard();
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      this.baseline = await this.api.load(id);
      this.discard();
      for (const a of this.draft().assets) await this.loadCatalog(a.assetId);
    } catch (e: any) {
      this.error.set(e.message);
      this.selected.set('');
    } finally {
      this.busy.set(false);
    }
  }
  discard() {
    this.draft.set(
      structuredClone(
        this.baseline ?? {
          schemaVersion: 1,
          assets: [],
          landing: null,
          display: { rotate: false, intervalSeconds: 60 },
        },
      ),
    );
  }
  assigned(id: string) {
    return this.draft().assets.some((a) => a.assetId === id);
  }
  dashboardAssigned(id: string, d: string) {
    return !!this.draft()
      .assets.find((a) => a.assetId === id)
      ?.dashboardIds.includes(d);
  }
  reasonPermission(id: string) {
    return this.draft().assets.find((a) => a.assetId === id)?.canAnnotateDowntime === true;
  }
  toggleReasonPermission(id: string) {
    this.draft.update((p) => ({
      ...p,
      assets: p.assets.map((a) =>
        a.assetId === id ? { ...a, canAnnotateDowntime: !a.canAnnotateDowntime } : a,
      ),
    }));
  }
  async loadCatalog(id: string) {
    if (this.catalogs()[id]) return;
    const asset = await firstValueFrom(this.factory.loadMachine(id));
    this.catalogs.update((c) => ({ ...c, [id]: machineDashboards(asset.model) }));
  }
  async toggleAsset(id: string) {
    if (this.assigned(id)) {
      this.draft.update((p) => ({
        ...p,
        assets: p.assets.filter((a) => a.assetId !== id),
        landing: p.landing?.assetId === id ? null : p.landing,
      }));
      return;
    }
    this.busy.set(true);
    try {
      await this.loadCatalog(id);
      this.draft.update((p) => ({
        ...p,
        assets: [...p.assets, { assetId: id, dashboardIds: this.catalogs()[id]!.map((d) => d.id) }],
      }));
    } catch (e: any) {
      this.error.set(e.message);
    } finally {
      this.busy.set(false);
    }
  }
  toggleDashboard(id: string, d: string) {
    this.draft.update((p) => ({
      ...p,
      assets: p.assets.map((a) =>
        a.assetId !== id
          ? a
          : {
              ...a,
              dashboardIds: a.dashboardIds.includes(d)
                ? a.dashboardIds.filter((x) => x !== d)
                : [...a.dashboardIds, d],
            },
      ),
      landing: p.landing?.assetId === id && p.landing.dashboardId === d ? null : p.landing,
    }));
  }
  assetName(id: string) {
    const a = this.assets().find((a) => a.id === id);
    return a?.label || a?.name || 'Unavailable asset';
  }
  landingValue() {
    const l = this.draft().landing;
    return l ? l.assetId + '|' + l.dashboardId : '';
  }
  setLanding(v: string) {
    const [assetId, dashboardId] = v.split('|');
    this.draft.update((p) => ({
      ...p,
      landing: v ? { assetId: assetId!, dashboardId: dashboardId! } : null,
    }));
  }
  async save() {
    this.error.set('');
    try {
      const draft = parseViewerWorkspace(this.draft())!;
      const expanded = draft.assets.filter(
        (a) =>
          a.canAnnotateDowntime &&
          !this.baseline?.assets.some((b) => b.assetId === a.assetId && b.canAnnotateDowntime),
      );
      if (
        expanded.length &&
        !(await firstValueFrom(
          this.dialog
            .open(ReasonAccessConfirmation, {
              width: '480px',
              maxWidth: '96vw',
              data: {
                user:
                  this.users().find((u) => u.id.id === this.selected())?.email || 'Selected viewer',
                assets: expanded.map((a) => this.assetName(a.assetId)),
              },
            })
            .afterClosed(),
        ))
      )
        return;
      this.busy.set(true);
      this.baseline = await this.api.save(this.selected(), draft, this.baseline);
      this.discard();
      this.notes.success('Viewer assignments saved.');
    } catch (e: any) {
      this.error.set(e.message);
      this.notes.failure(e.message);
    } finally {
      this.busy.set(false);
    }
  }
}
