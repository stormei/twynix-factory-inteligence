import { NgComponentOutlet } from '@angular/common';
import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  type Type,
} from '@angular/core';
import { LinkedSiteDashboardReader } from './linked-site-dashboard-reader';
import type { AssetDashboardLaunch } from '../model/asset-dashboard-launch';
/** Reuses the asset reader lazily to avoid a recursive standalone-component import cycle. */
@Component({
  selector: 'factory-linked-dashboard-reader',
  imports: [NgComponentOutlet, LinkedSiteDashboardReader],
  template: `@if (reference().ownerType === 'FACTORY') {
      <factory-linked-site-dashboard-reader [reference]="reference()" />
    } @else if (reader(); as component) {
      <ng-container *ngComponentOutlet="component; inputs: readerInputs()" />
    } @else if (error()) {
      <p role="alert">{{ error() }}</p>
    } @else {
      <p role="status">Loading dashboard…</p>
    }`,
})
export class LinkedDashboardReader {
  readonly reference = input.required<AssetDashboardLaunch>();
  readonly reader = signal<Type<unknown> | null>(null);
  readonly error = signal('');
  private readonly destroy = inject(DestroyRef);
  readonly readerInputs = computed(() => ({
    context: { assetId: this.reference().ownerId, dashboardId: this.reference().dashboardId },
    embeddedRead: true,
  }));
  constructor() {
    effect(() => {
      if (this.reference().ownerType === 'MACHINE' && !this.reader())
        void import('../machines/machine-detail').then(
          (m) => {
            if (!this.destroy.destroyed) this.reader.set(m.MachineDetailPage);
          },
          () => {
            if (!this.destroy.destroyed)
              this.error.set('Dashboard reader unavailable. Reload the page.');
          },
        );
    });
  }
}
