import { usesMachineMonitoring } from '../model/monitoring-profile.js';
import { DatePipe } from '@angular/common';
import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import { ThingsBoardFactoryApi } from '../../core/api/thingsboard-factory-api.js';
import { AvailabilityProvisioning } from '../../core/api/availability-provisioning.js';
import { availabilityPresentation } from '../model/availability-report.js';
import { MACHINE_STATES } from '../model/factory-model.js';

interface SetupCheck {
  id: string;
  label: string;
  status: string;
  complete: boolean;
  optional?: boolean;
}
@Component({
  selector: 'factory-machine-setup-checklist',
  imports: [DatePipe],
  template: `<section aria-label="Asset setup">
    <div class="setup-status">
      <details [open]="!machineId()">
        <summary>
          <span>Asset setup</span
          ><strong>{{
            !machineId()
              ? 'New asset'
              : busy()
                ? 'Checking…'
                : error()
                  ? 'Needs verification'
                  : nextCheck()
                    ? requiredComplete() + '/' + requiredChecks().length + ' required checks'
                    : 'Ready · ' + requiredComplete() + '/' + requiredChecks().length
          }}</strong>
        </summary>
        @if (!machineId()) {
          <p>Create the asset, then add its measurements.</p>
        } @else if (error()) {
          <p role="alert">{{ error() }}</p>
        } @else if (busy()) {
          <p role="status">Checking saved setup…</p>
        } @else {
          <div>
            <ul aria-label="Saved asset configuration">
              @for (check of checks(); track check.label) {
                <li>
                  <i
                    class="fa-solid"
                    [class.fa-circle-check]="check.complete"
                    [class.fa-circle-minus]="!check.complete"
                    [class.complete]="check.complete"
                    aria-hidden="true"
                  ></i>
                  <button type="button" [disabled]="disabled()" (click)="selected.emit(check.id)">
                    {{ check.label }}</button
                  ><span>{{ check.status }}</span>
                </li>
              }
            </ul>
          </div>
          <div class="live-check">
            <span>Live verification</span><strong>{{ liveStatus() }}</strong
            ><time>Checked {{ checkedAt() | date: 'HH:mm' }}</time>
          </div>
        }
      </details>
      @if (machineId() && !busy() && !error() && nextCheck(); as check) {
        <button
          class="next-action"
          type="button"
          [disabled]="disabled()"
          (click)="selected.emit(check.id)"
        >
          Review {{ check.label.toLowerCase() }}
          <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>
        </button>
      }
      <button
        type="button"
        class="refresh"
        [disabled]="busy() || disabled()"
        (click)="refresh()"
        aria-label="Refresh asset setup"
      >
        <i class="fa-solid fa-rotate" aria-hidden="true"></i>
      </button>
    </div>
  </section>`,
  styles: `
    section {
      padding: 8px 24px;
      border-bottom: 1px solid var(--tx-border-subtle);
    }
    .setup-status {
      display: flex;
      align-items: flex-start;
      gap: 12px;
    }
    .next-action {
      border: 0;
      background: transparent;
      color: var(--tx-color-link);
      cursor: pointer;
      font: inherit;
      font-size: 12px;
      padding: 8px 0;
      white-space: nowrap;
    }
    .next-action i {
      margin-left: 6px;
    }
    @media (max-width: 600px) {
      section {
        padding: 8px 14px;
      }
      .setup-status {
        flex-wrap: wrap;
      }
      details {
        flex-basis: calc(100% - 44px);
      }
      .next-action {
        order: 2;
      }
    }
    details {
      flex: 1;
      min-width: 0;
    }
    summary {
      padding: 8px 0;
    }
    summary strong {
      margin-left: 14px;
      color: var(--tx-text-default);
    }
    header {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    h2 {
      margin: 0;
      font-size: 14px;
      font-weight: 600;
    }
    .refresh {
      border: 0;
      background: transparent;
      color: var(--tx-text-muted);
      cursor: pointer;
      padding: 8px;
    }
    ul {
      list-style: none;
      padding: 0;
      margin: 12px 0;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 250px), 1fr));
      gap: 4px 24px;
    }
    li {
      display: flex;
      align-items: center;
      gap: 8px;
      min-height: 34px;
      font-size: 12px;
      color: var(--tx-text-muted);
    }
    li i {
      color: var(--tx-text-muted);
    }
    li i.complete {
      color: var(--tx-state-running-text);
    }
    li button {
      border: 0;
      background: transparent;
      color: var(--tx-color-link);
      font: inherit;
      padding: 4px 0;
      cursor: pointer;
      text-align: left;
    }
    li span {
      margin-left: auto;
      text-align: right;
    }
    .setup-next {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      margin: 12px 0;
      font-size: 12px;
    }
    .setup-next button {
      border: 0;
      background: transparent;
      color: var(--tx-color-link);
      cursor: pointer;
      font: inherit;
      padding: 6px 0;
    }
    summary {
      color: var(--tx-text-muted);
      cursor: pointer;
      font-size: 12px;
    }
    .live-check {
      display: flex;
      align-items: baseline;
      flex-wrap: wrap;
      gap: 12px;
      padding-top: 12px;
      border-top: 1px solid var(--tx-border-subtle);
      font-size: 12px;
    }
    .live-check span,
    p {
      color: var(--tx-text-muted);
      font-size: 12px;
    }
    strong {
      font-weight: 500;
    }
  `,
})
export class MachineSetupChecklist {
  readonly machineId = input('');
  readonly disabled = input(false);
  readonly selected = output<string>();
  private readonly api = inject(ThingsBoardFactoryApi);
  private readonly provisioning = inject(AvailabilityProvisioning);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly checks = signal<SetupCheck[]>([]);
  protected readonly requiredChecks = computed(() =>
    this.checks().filter((check) => !check.optional),
  );
  protected readonly requiredComplete = computed(
    () => this.requiredChecks().filter((check) => check.complete).length,
  );
  protected readonly nextCheck = computed(() =>
    this.requiredChecks().find((check) => !check.complete),
  );
  protected readonly liveStatus = signal('Not verified');
  protected readonly checkedAt = signal(0);
  private generation = 0;
  constructor() {
    inject(DestroyRef).onDestroy(() => this.generation++);
    effect(() => {
      this.machineId();
      if (!this.disabled()) void this.refresh();
    });
  }
  async refresh(): Promise<void> {
    const id = this.machineId();
    const generation = ++this.generation;
    this.error.set('');
    if (!id) return;
    this.busy.set(true);
    try {
      const machine = await firstValueFrom(this.api.loadMachine(id).pipe(timeout(20000)));
      if (!usesMachineMonitoring(machine.model)) {
        if (generation !== this.generation) return;
        const count = machine.model.telemetry.length;
        this.checks.set([
          {
            id: 'measurements',
            label: 'Measurements',
            complete: count > 0,
            status: count ? `${count} configured` : 'Add measurements',
          },
        ]);
        this.checkedAt.set(Date.now());
        this.liveStatus.set('Configuration checked · inspect readings in dashboard');
        return;
      }
      const [state, availability, calculation, mapping] = await Promise.allSettled([
        firstValueFrom(this.api.loadMachineState(machine).pipe(timeout(20000))),
        firstValueFrom(this.api.loadAvailability(id).pipe(timeout(20000))),
        this.provisioning.inspect(id),
        firstValueFrom(this.api.loadMachineStateMapping(id).pipe(timeout(20000))),
      ]);
      if (generation !== this.generation) return;
      const model = machine.model;
      const stateCapability = model.capabilities.stateMonitoring;
      const stateDefinition = model.telemetry.find((s) => s.id === stateCapability?.signal);
      const configuredState =
        !!stateCapability?.enabled &&
        stateDefinition?.key === 'machineState' &&
        !stateDefinition.entityId &&
        stateDefinition.dataType === 'string';
      const measurementCount = model.telemetry.filter(
        (s) =>
          ![stateCapability?.signal, model.capabilities.activityMonitoring?.active].includes(s.id),
      ).length;
      const hasCalendar = !!model.productionCalendar?.revisions.length;
      const configuredCalculation =
        calculation.status === 'fulfilled' && calculation.value.configured;
      const savedMapping = mapping.status === 'fulfilled' && !!mapping.value;
      this.checks.set([
        {
          id: 'state',
          label: 'State signal',
          complete: configuredState,
          status: configuredState ? 'Configured' : 'Not configured',
        },
        {
          id: 'state',
          label: 'State mapping',
          complete: savedMapping,
          status:
            mapping.status === 'rejected'
              ? 'Could not verify'
              : savedMapping
                ? 'Saved'
                : 'Needs setup',
        },
        {
          id: 'measurements',
          label: 'Measurements',
          optional: true,
          complete: measurementCount > 0,
          status: measurementCount ? `${measurementCount} configured` : 'Optional',
        },
        {
          id: 'calendar',
          label: 'Shift calendar',
          complete: hasCalendar,
          status: hasCalendar ? 'Saved' : 'Not configured',
        },
        {
          id: 'calendar',
          label: 'Availability calculation',
          complete: configuredCalculation,
          status:
            calculation.status === 'rejected'
              ? 'Could not verify'
              : configuredCalculation
                ? 'Configured'
                : 'Needs setup',
        },
      ]);
      const now = Date.now();
      this.checkedAt.set(now);
      const point = state.status === 'fulfilled' ? state.value.point : null;
      const freshState =
        !!point &&
        typeof point.value === 'string' &&
        MACHINE_STATES.includes(point.value as (typeof MACHINE_STATES)[number]) &&
        now - point.timestamp <= 180000 &&
        point.timestamp <= now + 60000;
      const report =
        availability.status === 'fulfilled'
          ? availabilityPresentation(availability.value, now)
          : null;
      this.liveStatus.set(
        !freshState
          ? 'Current state not verified'
          : report?.percentage !== null && report?.percentage !== undefined
            ? 'Current state and availability verified'
            : `Current state verified · ${report?.label ?? 'Availability not verified'}`,
      );
    } catch {
      if (generation === this.generation)
        this.error.set('Could not check setup. Refresh to retry.');
    } finally {
      if (generation === this.generation) this.busy.set(false);
    }
  }
}
