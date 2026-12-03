import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { DashboardLibraryApi } from '../../core/api/dashboard-library';
import { ThingsBoardFactoryApi } from '../../core/api/thingsboard-factory-api';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
import { firstValueFrom } from 'rxjs';
import type { FactoryAsset, FactoryPresentation } from '../model/factory-model';
import {
  assetDashboardLaunch,
  savedDashboardChoices,
  type AssetDashboardLaunch,
} from '../model/asset-dashboard-launch';

@Component({
  selector: 'factory-asset-dashboard-launch-editor',
  imports: [FormsModule, MatButtonModule],
  template: ` <section class="tab-content">
    <div class="section-heading"><h2>Dashboard</h2></div>
    <p>Choose the dashboard that opens when this asset is selected.</p>
    @if (loading()) {
      <p role="status">Loading dashboards…</p>
    }
    <label for="asset-launch-dashboard">Open dashboard</label>
    <select
      id="asset-launch-dashboard"
      [ngModel]="selected()"
      (ngModelChange)="selected.set($event)"
      [ngModelOptions]="{ standalone: true }"
      [disabled]="busy() || disabled() || loading()"
    >
      <option value="">None</option>
      @if (selected() && !selectionAvailable()) {
        <option [value]="selected()">Saved dashboard unavailable</option>
      }
      @for (choice of choices(); track key(choice.ref)) {
        <option [value]="key(choice.ref)">{{ choice.name }}</option>
      }
    </select>
    @if (error()) {
      <p role="alert">{{ error() }}</p>
      <button mat-button type="button" (click)="load()">Retry</button>
    }
    <div class="actions">
      <button
        mat-flat-button
        type="button"
        [disabled]="
          !hasUnsavedChanges() ||
          busy() ||
          disabled() ||
          loading() ||
          (!!selected() && !selectionAvailable())
        "
        (click)="save()"
      >
        {{ busy() ? 'Saving…' : 'Save dashboard' }}
      </button>
      @if (hasUnsavedChanges()) {
        <button mat-button type="button" [disabled]="busy()" (click)="reset()">
          Discard changes
        </button>
      }
    </div>
  </section>`,
  styles: [
    `
      :host {
        display: block;
      }
      section {
        padding: 24px;
      }
      p {
        color: var(--tx-text-secondary);
        margin: 8px 0 24px;
      }
      label {
        display: block;
        font-weight: 600;
        margin-bottom: 8px;
      }
      select {
        display: block;
        width: min(100%, 640px);
        min-height: 42px;
        padding: 8px 12px;
        border: 1px solid var(--tx-border-default);
        border-radius: 3px;
        background: var(--tx-surface-1);
        color: inherit;
        font: inherit;
      }
      .actions {
        display: flex;
        gap: 8px;
        margin-top: 24px;
      }
    `,
  ],
})
export class AssetDashboardLaunchEditor {
  readonly assetId = input.required<string>();
  readonly presentation = input.required<FactoryPresentation>();
  readonly active = input(false);
  readonly disabled = input(false);
  readonly saved = output<FactoryAsset>();
  readonly saving = output<boolean>();
  private readonly directory = inject(DashboardLibraryApi);
  private readonly api = inject(ThingsBoardFactoryApi);
  private readonly notifications = inject(OperationNotifications);
  readonly choices = signal<Array<{ name: string; ref: AssetDashboardLaunch }>>([]);
  readonly selected = signal('');
  readonly busy = signal(false);
  readonly loading = signal(false);
  readonly error = signal('');
  private loaded = false;
  readonly selectionAvailable = computed(() =>
    this.choices().some((c) => this.key(c.ref) === this.selected()),
  );
  constructor() {
    effect(() => {
      this.presentation();
      this.assetId();
      this.reset();
    });
    effect(() => {
      if (this.active() && !this.loaded) {
        this.loaded = true;
        void this.load();
      }
    });
  }
  key(ref: AssetDashboardLaunch): string {
    return `${ref.ownerType}:${ref.ownerId}:${ref.dashboardId}`;
  }
  reset(): void {
    const ref = assetDashboardLaunch(this.presentation(), this.assetId());
    this.selected.set(ref ? this.key(ref) : '');
  }
  hasUnsavedChanges(): boolean {
    const ref = assetDashboardLaunch(this.presentation(), this.assetId());
    return this.selected() !== (ref ? this.key(ref) : '');
  }
  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const owners = await Promise.all([
        this.directory.load('MACHINE'),
        this.directory.load('FACTORY'),
      ]);
      this.choices.set(
        owners
          .flat()
          .flatMap((owner) => savedDashboardChoices(owner))
          .sort((a, b) => a.name.localeCompare(b.name)),
      );
    } catch {
      this.error.set('Could not load dashboards. Your saved selection is unchanged.');
    } finally {
      this.loading.set(false);
    }
  }
  async save(): Promise<void> {
    if (this.busy() || this.disabled() || !this.hasUnsavedChanges()) return;
    const ref = this.choices().find((c) => this.key(c.ref) === this.selected())?.ref ?? null;
    if (this.selected() && !ref) return;
    this.busy.set(true);
    this.saving.emit(true);
    this.error.set('');
    try {
      const p = this.presentation();
      const saved = await firstValueFrom(
        this.api.saveMachinePresentation(this.assetId(), { ...p, launchDashboard: ref }, p),
      );
      this.saved.emit(saved);
      this.notifications.success('Dashboard selection saved.');
    } catch (error) {
      this.error.set(
        error instanceof Error ? error.message : 'Could not save dashboard selection.',
      );
    } finally {
      this.busy.set(false);
      this.saving.emit(false);
    }
  }
}
