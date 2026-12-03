import { Component, computed, inject, input } from '@angular/core';
import { NumericWidget } from '../machines/numeric-widget';
import { QudtCatalog } from '../../shared/qudt/qudt-catalog';
import type { FloorItem } from '../model/floor-plan';
import type { MachineDashboardWidget } from '../model/factory-model';
import type { FloorReading } from './floor-telemetry';
@Component({
  selector: 'factory-floor-metric',
  imports: [NumericWidget],
  host: { '[style.--floor-font-scale]': 'fontScale()' },
  template: `
    <header>
      <span>{{ item().label || reading()?.definition?.name || 'Measurement' }}</span>
      @if (detail()) {
        <small>{{ machineName() }}</small>
      }
    </header>
    @if (!reading()) {
      <div class="value muted">{{ loading() ? 'Loading…' : 'Source unavailable' }}</div>
    } @else if (item().kind === 'value') {
      <div class="value">
        {{ value() }} <small>{{ unit() }}</small>
      </div>
      @if (numeric() && detail() && item().height >= 200) {
        <factory-numeric-widget
          [compact]="true"
          [widget]="trendWidget()"
          [definition]="reading()!.definition"
          [point]="reading()!.point"
          [machineId]="item().machineId || ''"
        />
      }
    } @else {
      <factory-numeric-widget
        [widget]="widget()"
        [definition]="reading()!.definition"
        [point]="reading()!.point"
        [machineId]="item().machineId || ''"
      />
    }
    <footer [hidden]="!detail()" [class.stale]="stale()" [title]="timestamp()">
      {{
        reading()?.point ? (stale() ? 'Last known value' : 'Updated ' + time()) : 'No current data'
      }}
    </footer>
  `,
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        height: 100%;
        box-sizing: border-box;
        padding: 12px;
        background: var(--tx-surface-1);
        color: var(--tx-text-default);
        border: 1px solid var(--tx-border-default);
        border-radius: 8px;
        font:
          calc(14px * var(--floor-font-scale, 1)) Inter,
          sans-serif;
        overflow: hidden;
      }
      header {
        display: flex;
        flex-direction: column;
        gap: 3px;
        margin-bottom: 6px;
        font-weight: 600;
      }
      small,
      footer {
        font-size: calc(11px * var(--floor-font-scale, 1));
        color: var(--tx-text-muted);
        font-weight: 400;
      }
      .value {
        flex: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        font-size: calc(28px * var(--floor-font-scale, 1));
        font-weight: 600;
      }
      .value.muted {
        font-size: 14px;
      }
      footer {
        margin-top: 4px;
      }
      .stale {
        color: var(--tx-state-idle-text);
      }
    `,
  ],
})
export class FloorMetric {
  readonly item = input.required<FloorItem>();
  readonly reading = input<FloorReading>();
  readonly machineName = input('');
  readonly loading = input(false);
  readonly detail = input(true);
  readonly fontScale = input(1);
  readonly numeric = computed(() =>
    ['number', 'integer'].includes(this.reading()?.definition.dataType || ''),
  );
  readonly trendWidget = computed(() => ({ ...this.widget(), type: 'trend' as const }));
  readonly now = input(Date.now());
  private readonly units = inject(QudtCatalog);
  readonly widget = computed((): MachineDashboardWidget => ({
    id: this.item().id,
    type: this.item().kind as MachineDashboardWidget['type'],
    signalId: this.item().signalId || '',
    title: this.item().label,
    size: 'standard',
    appearance: 'standard',
  }));
  unit() {
    return this.units.symbol(this.reading()?.definition.quantity?.unit);
  }
  value() {
    const value = this.reading()?.point?.value;
    return typeof value === 'number'
      ? value.toFixed(this.reading()?.definition.decimals ?? 1)
      : value === undefined
        ? '—'
        : String(value);
  }
  stale() {
    const ts = this.reading()?.point?.timestamp;
    return !ts || ts > this.now() + 60000 || this.now() - ts > 180000;
  }
  timestamp() {
    const ts = this.reading()?.point?.timestamp;
    return ts ? new Date(ts).toLocaleString() : '';
  }
  time() {
    const ts = this.reading()?.point?.timestamp;
    return ts ? new Date(ts).toLocaleTimeString() : '';
  }
}
