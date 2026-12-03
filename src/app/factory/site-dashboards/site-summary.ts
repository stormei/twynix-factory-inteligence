import { measurementOnlyOverview } from '../model/monitoring-profile';
import { Component, computed, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { StateBadge } from '../../shared/ui/state-badge';
import { availabilityPresentation } from '../model/availability-report';
import type { MachineOverviewValue } from '../../core/realtime/thingsboard-entity-data';
import type { SiteWidgetType } from '../model/site-dashboards';
@Component({
  selector: 'factory-site-summary',
  imports: [RouterLink, StateBadge, DatePipe],
  template: `
    @if (preview()) {
      <p class="muted">
        {{
          type() === 'statusGrid'
            ? 'Asset status grid'
            : type() === 'availabilityTable'
              ? 'Availability by asset'
              : 'Downtime ranking'
        }}
        · Preview
      </p>
    } @else if (type() === 'statusGrid') {
      <div class="tiles">
        @for (a of rows(); track a.id) {
          <a [routerLink]="['/machines', a.id]" [attr.data-state]="a.machineState?.value"
            ><strong>{{ a.label || a.name }}</strong
            ><factory-state-badge
              [value]="
                measurementOnly(a)
                  ? a.equipmentType || 'Measurements'
                  : (a.machineState?.value ?? 'No state signal')
              "
            />
            <small
              [class.stale]="stale(a)"
              [title]="(a.machineState?.timestamp | date: 'medium') ?? ''"
              >{{
                measurementOnly(a)
                  ? 'Open measurements'
                  : stale(a)
                    ? 'Last known state'
                    : 'Updated ' + (a.machineState?.timestamp | date: 'shortTime')
              }}</small
            ></a
          >
        } @empty {
          <p class="muted">No accessible assets in this site</p>
        }
      </div>
    } @else {
      <table>
        <thead>
          <tr>
            <th>Asset</th>
            <th>{{ type() === 'availabilityTable' ? 'Availability' : 'Downtime' }}</th>
            <th>Coverage</th>
          </tr>
        </thead>
        <tbody>
          @for (a of ordered(); track a.id) {
            @let p = presentation(a);
            <tr>
              <td>
                <a [routerLink]="['/machines', a.id]">{{ a.label || a.name }}</a>
              </td>
              <td>
                @if (type() === 'availabilityTable') {
                  {{ p.percentage === null ? p.label : p.percentage.toFixed(1) + '%' }}
                } @else {
                  {{
                    p.report && p.label !== 'Outdated data'
                      ? duration(p.report.downtimeSeconds)
                      : p.label
                  }}
                }
              </td>
              <td>
                {{
                  p.report?.coveragePercent === undefined
                    ? '—'
                    : p.report!.coveragePercent!.toFixed(0) + '%'
                }}
                @if (p.label === 'Incomplete data' || p.label === 'Calculating') {
                  <small>{{ p.label }}</small>
                }
              </td>
            </tr>
          } @empty {
            <tr>
              <td colspan="3">No accessible assets in this site</td>
            </tr>
          }
        </tbody>
      </table>
    }
  `,
  styles: `
    :host {
      display: block;
      overflow: auto;
      min-height: 0;
    }
    .muted,
    small {
      color: var(--tx-text-muted);
      font-size: 12px;
    }
    small {
      display: block;
      margin-top: 5px;
    }
    .tiles {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(165px, 1fr));
      gap: 10px;
    }
    .tiles a {
      border: 1px solid var(--tx-border-muted);
      border-left: 4px solid var(--tx-text-muted);
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 9px;
      color: var(--tx-text-default);
      text-decoration: none;
      background: var(--tx-surface-2);
    }
    .tiles a[data-state='RUNNING'] {
      border-left-color: var(--tx-floor-running-header);
    }
    .tiles a[data-state='FAULT'] {
      border-left-color: var(--tx-floor-fault-header);
    }
    .tiles a[data-state='IDLE'] {
      border-left-color: var(--tx-floor-idle-header);
    }
    .tiles a[data-state='SETUP'] {
      border-left-color: var(--tx-floor-setup-header);
    }
    .stale {
      color: var(--tx-state-idle-text);
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-variant-numeric: tabular-nums;
    }
    th,
    td {
      padding: 10px 6px;
      border-bottom: 1px solid var(--tx-border-muted);
      text-align: left;
    }
    th {
      font-size: 12px;
      color: var(--tx-text-muted);
    }
    a {
      color: var(--tx-color-primary);
      text-decoration: none;
    }
    a:hover {
      text-decoration: underline;
    }
  `,
})
export class SiteSummary {
  readonly measurementOnly = measurementOnlyOverview;
  readonly availabilityRows = computed(() =>
    this.rows().filter((a) => !measurementOnlyOverview(a)),
  );
  readonly type = input.required<SiteWidgetType>();
  readonly rows = input<MachineOverviewValue[]>([]);
  readonly now = input(Date.now());
  readonly preview = input(false);
  readonly ordered = computed(() =>
    this.type() === 'downtimeRanking'
      ? [...this.availabilityRows()].sort((a, b) => this.rank(b) - this.rank(a))
      : this.availabilityRows(),
  );
  private rank(a: MachineOverviewValue) {
    const p = this.presentation(a);
    return p.report && p.label !== 'Outdated data' ? p.report.downtimeSeconds : -1;
  }
  presentation(a: MachineOverviewValue) {
    return availabilityPresentation(a.availabilitySummary ?? null, this.now());
  }
  stale(a: MachineOverviewValue) {
    if (measurementOnlyOverview(a)) return false;
    return !a.machineState || this.now() - a.machineState.timestamp > 300000;
  }
  duration(seconds: number) {
    const minutes = Math.floor(seconds / 60);
    return minutes >= 60 ? Math.floor(minutes / 60) + 'h ' + (minutes % 60) + 'm' : minutes + 'm';
  }
}
