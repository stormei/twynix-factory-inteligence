import { Component, effect, inject, input, output, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { MatButtonModule } from '@angular/material/button';
import {
  AvailabilityProvisioning,
  type AvailabilitySetupStatus,
} from '../../core/api/availability-provisioning.js';
import { OperationNotifications } from '../../shared/ui/operation-snackbar.js';
@Component({
  selector: 'factory-availability-setup',
  imports: [MatButtonModule],
  template: `<section [attr.aria-labelledby]="'availability-setup-' + kind()">
    <div>
      <h2 [id]="'availability-setup-' + kind()">
        {{ kind() === 'current-shift' ? 'Current shift calculation' : 'Availability calculation' }}
      </h2>
      <p role="status" [class.failure]="error()">
        {{
          error() ||
            (busy()
              ? activating()
                ? 'Enabling availability…'
                : 'Checking setup…'
              : status()?.message || 'Save the asset first.')
        }}
      </p>
    </div>
    <div class="actions">
      @if (status()?.canEnable) {
        <button mat-flat-button type="button" [disabled]="busy()" (click)="enable()">
          {{
            status()?.chainId
              ? 'Finish setup'
              : kind() === 'current-shift'
                ? 'Enable current shift'
                : 'Enable availability'
          }}
        </button>
      }
      @if (machineId()) {
        <button
          mat-button
          type="button"
          [disabled]="busy()"
          (click)="refresh()"
          aria-label="Refresh availability setup status"
        >
          <i class="fa-solid fa-rotate" aria-hidden="true"></i> Refresh
        </button>
      }
    </div>
  </section>`,
  styles: `
    section {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 16px;
      padding: 20px 24px;
      border-top: 1px solid var(--tx-border-subtle);
    }
    h2 {
      margin: 0;
      font-size: 14px;
      font-weight: 600;
    }
    p {
      margin: 6px 0 0;
      font-size: 12px;
      color: var(--tx-text-muted);
    }
    p.failure {
      color: var(--tx-text-danger);
    }
    .actions {
      display: flex;
      gap: 8px;
      align-items: center;
    }
    i {
      margin-right: 6px;
    }
  `,
})
export class AvailabilitySetup {
  readonly kind = input<false | 'current-shift'>(false);
  readonly machineId = input('');
  readonly busyChange = output<boolean>();
  readonly calendarRevision = input<unknown>();
  private readonly api = inject(AvailabilityProvisioning);
  private readonly notifications = inject(OperationNotifications);
  protected readonly busy = signal(false);
  protected readonly activating = signal(false);
  protected readonly error = signal('');
  protected readonly status = signal<AvailabilitySetupStatus | null>(null);
  private generation = 0;
  constructor() {
    effect(() => {
      this.machineId();
      this.calendarRevision();
      void this.refresh();
    });
  }
  async refresh(): Promise<void> {
    const id = this.machineId();
    const generation = ++this.generation;
    this.status.set(null);
    this.error.set('');
    if (!id) return;
    this.busy.set(true);
    try {
      const result = await this.api.inspect(id, this.kind());
      if (generation === this.generation) this.status.set(result);
    } catch (error) {
      if (generation === this.generation) this.error.set(this.message(error));
    } finally {
      if (generation === this.generation) this.busy.set(false);
    }
  }
  async enable(): Promise<void> {
    if (this.busy()) return;
    this.busyChange.emit(true);
    this.activating.set(true);
    this.busy.set(true);
    this.error.set('');
    try {
      this.status.set(await this.api.enable(this.machineId(), this.kind()));
      this.notifications.success(
        'Availability calculation enabled. The first report may take a few minutes.',
      );
    } catch (error) {
      this.error.set(this.message(error));
      this.notifications.failure(this.error());
    } finally {
      this.busyChange.emit(false);
      this.activating.set(false);
      this.busy.set(false);
    }
  }
  private message(error: unknown): string {
    if (error instanceof HttpErrorResponse)
      return error.status === 403
        ? 'Tenant-admin access and proxy Rule Chain permissions are required.'
        : error.status === 401
          ? 'Session expired. Sign in again.'
          : 'Could not check availability setup. Try Refresh.';
    return error instanceof Error ? error.message : 'Availability setup failed.';
  }
}
