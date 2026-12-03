import { Component, computed, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { NumericWidget } from '../machines/numeric-widget';
import { AvailabilityWidget } from '../machines/availability-widget';
import { StateBadge } from '../../shared/ui/state-badge';
import { CameraViewer } from '../../shared/camera/camera-viewer';
import { QudtUnitSymbol } from '../../shared/qudt/qudt-unit-symbol';
import { siteNumeric, siteWidgetAdapter, type SiteWidget } from '../model/site-dashboards';
import type { FactoryAsset } from '../model/factory-model';
import type { TelemetryPoint } from '../../core/api/thingsboard-factory-api';
import type { MachineOverviewValue } from '../../core/realtime/thingsboard-entity-data';
@Component({
  selector: 'factory-site-widget',
  imports: [DatePipe, NumericWidget, AvailabilityWidget, StateBadge, CameraViewer, QudtUnitSymbol],
  template: `
    @if (preview()) {
      @if (numeric()) {
        <factory-numeric-widget [widget]="adapter()" [definition]="definition()" [preview]="true" />
      } @else if (widget().type === 'camera') {
        <factory-camera-viewer [preview]="true" [title]="widget().title" />
      } @else {
        <span class="sample">{{ widget().type === 'state' ? 'RUNNING' : 'Preview' }}</span>
      }
    } @else if (!asset()) {
      <span role="status">{{
        loading() ? 'Loading asset…' : 'Asset unavailable to this account'
      }}</span>
    } @else if (widget().type === 'camera') {
      @if (camera(); as c) {
        <factory-camera-viewer
          [cameraId]="c.cameraAssetId"
          [title]="c.name"
          [fit]="c.fit"
          [refreshIntervalMs]="c.refreshIntervalMs"
        />
      } @else {
        <span>Camera no longer registered</span>
      }
    } @else if (!definition()) {
      <span>Measurement no longer registered</span>
    } @else if (widget().type === 'availability') {
      <factory-availability-widget
        [machineId]="asset()!.id"
        [readOnly]="true"
        [reading]="overview()?.availabilitySummary ?? null"
      />
    } @else if (error()) {
      <span role="status">{{ error() }}</span>
    } @else if (numeric()) {
      <factory-numeric-widget
        [widget]="adapter()"
        [definition]="definition()"
        [machineId]="asset()!.id"
        [point]="point()"
      />
    } @else {
      @if (widget().type === 'state' && point(); as p) {
        <factory-state-badge [value]="'' + p.value" [large]="true" />
      } @else {
        <strong class="value"
          >{{ formatted() }}
          <small>{{ definition()?.quantity?.unit | qudtUnitSymbol }}</small></strong
        >
      }
    }
    @if (!preview() && point(); as p) {
      <small
        class="timestamp"
        [class.stale]="now() - p.timestamp > 300000"
        [title]="(p.timestamp | date: 'medium') ?? ''"
        >{{ now() - p.timestamp > 300000 ? 'Last known · ' : 'Updated '
        }}{{ p.timestamp | date: 'shortTime' }}</small
      >
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-height: 0;
      flex: 1;
    }
    .value {
      font-size: clamp(24px, 3vw, 44px);
      font-variant-numeric: tabular-nums;
    }
    small {
      font-size: 12px;
      color: var(--tx-text-muted);
    }
    .timestamp {
      margin-top: auto;
    }
    .stale {
      color: var(--tx-state-idle-text);
    }
    .sample {
      color: var(--tx-text-muted);
      padding: 20px;
      text-align: center;
    }
  `,
})
export class SiteWidgetView {
  readonly widget = input.required<SiteWidget>();
  readonly asset = input<FactoryAsset | null>(null);
  readonly point = input<TelemetryPoint | null>(null);
  readonly error = input('');
  readonly loading = input(false);
  readonly preview = input(false);
  readonly overview = input<MachineOverviewValue | null>(null);
  readonly now = input(Date.now());
  readonly definition = computed(
    () => this.asset()?.model.telemetry.find((s) => s.id === this.widget().measurementId) ?? null,
  );
  readonly camera = computed(() =>
    this.asset()?.model.capabilities.cameraMonitoring?.cameras.find(
      (c) => c.id === this.widget().cameraId,
    ),
  );
  readonly numeric = computed(() => siteNumeric(this.widget().type));
  readonly adapter = computed(() => siteWidgetAdapter(this.widget()));
  formatted() {
    const value = this.point()?.value;
    if (value === undefined) return 'No current value';
    if (typeof value === 'boolean') return value ? 'Active' : 'Inactive';
    if (typeof value === 'number') return value.toFixed(this.definition()?.decimals ?? 1);
    return value;
  }
}
