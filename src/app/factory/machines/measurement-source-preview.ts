import { ConnectionStatus } from '../../shared/ui/connection-status.js';
import { DatePipe } from '@angular/common';
import {
  Component,
  DestroyRef,
  Input,
  OnChanges,
  Output,
  EventEmitter,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval, Subscription } from 'rxjs';
import {
  ThingsBoardRealtime,
  type RealtimeConnectionState,
} from '../../core/realtime/thingsboard-realtime.js';
import type { TelemetryKeyValue } from '../../core/api/thingsboard-factory-api.js';
import type { TelemetryDefinition } from '../model/factory-model.js';
import {
  TelemetrySourcePicker,
  type TelemetrySelection,
} from '../telemetry/telemetry-source-picker.js';
import { QudtUnitSymbol } from '../../shared/qudt/qudt-unit-symbol.js';

@Component({
  selector: 'factory-measurement-source-preview',
  imports: [ConnectionStatus, DatePipe, TelemetrySourcePicker, QudtUnitSymbol],
  template: `
    <h3>Signal source</h3>
    <factory-telemetry-source-picker
      [includeEntityViews]="true"
      mode="picker"
      [disabled]="disabled"
      [selectedSourceId]="definition.entityId || machineId"
      [selectedTelemetryKey]="definition.key"
      (selected)="selected.emit($event)"
      (valueLoaded)="loadPreview($event)"
      (previewError)="loadError.set($event)"
    />
    @if (loadError()) {
      <p role="alert">{{ loadError() }}</p>
    }
    <div class="sample" aria-label="Signal preview">
      <div class="sample-heading">
        <span>Latest value</span
        ><factory-connection-status
          [state]="loadError() && !point() ? 'unavailable' : connection()"
        />
      </div>
      @if (point(); as sample) {
        <div class="sample-value">
          {{ displayValue(sample.value) }}
          <small>{{ definition.quantity?.unit | qudtUnitSymbol }}</small>
        </div>
        <p>{{ freshness() }}</p>
        <time [attr.datetime]="sample.timestamp | date: 'yyyy-MM-ddTHH:mm:ssZZZZZ'">{{
          sample.timestamp | date: 'medium'
        }}</time>
      } @else {
        <p>
          {{
            loadError()
              ? 'Latest value unavailable'
              : initialized()
                ? 'No telemetry received'
                : 'Loading latest value…'
          }}
        </p>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    h3 {
      margin: 0 0 14px;
      font-size: 14px;
      font-weight: 600;
    }
    .sample {
      margin-top: 24px;
      padding-top: 20px;
      border-top: 1px solid var(--tx-border-muted);
    }
    .sample-heading {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      font-size: 12px;
      color: var(--tx-text-subtle);
    }
    .sample-value {
      margin: 12px 0;
      font-size: 32px;
      font-weight: 600;
      overflow-wrap: anywhere;
    }
    small {
      font-size: 16px;
      font-weight: 400;
      color: var(--tx-text-secondary);
    }
    p,
    time {
      margin: 4px 0;
      font-size: 12px;
      color: var(--tx-text-subtle);
    }
  `,
})
export class MeasurementSourcePreview implements OnChanges {
  @Input({ required: true }) definition!: TelemetryDefinition;
  @Input({ required: true }) machineId = '';
  @Input() disabled = false;
  @Output() selected = new EventEmitter<TelemetrySelection>();
  private readonly realtime = inject(ThingsBoardRealtime);
  private readonly destroyRef = inject(DestroyRef);
  private subscription: Subscription | null = null;
  private binding = '';
  private subscribedBinding = '';
  protected readonly point = signal<TelemetryKeyValue | null>(null);
  protected readonly connection = signal<RealtimeConnectionState>('connecting');
  protected readonly loadError = signal('');
  protected readonly initialized = signal(false);
  private readonly now = signal(Date.now());

  constructor() {
    interval(1000)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.now.set(Date.now()));
    this.destroyRef.onDestroy(() => this.subscription?.unsubscribe());
  }

  ngOnChanges(): void {
    const binding = `${this.definition.entityId || this.machineId}/${this.definition.key}`;
    if (binding === this.binding) return;
    this.binding = binding;
    this.subscription?.unsubscribe();
    this.subscribedBinding = '';
    this.point.set(null);
    this.loadError.set('');
    this.initialized.set(false);
    this.connection.set('connecting');
  }

  protected loadPreview(selection: TelemetrySelection): void {
    if (`${selection.source.id}/${selection.key}` !== this.binding) return;
    this.initialized.set(true);
    if (selection.point) this.accept(selection.point);
    if (this.subscribedBinding === this.binding) return;
    this.subscribedBinding = this.binding;
    this.subscription = this.realtime
      .subscribe([
        {
          entity: { id: selection.source.id, entityType: selection.source.entityType },
          keys: [this.definition.key],
          signals: [{ id: this.definition.id, key: this.definition.key }],
        },
      ])
      .subscribe((event) => {
        if (event.type === 'connection') this.connection.set(event.state);
        else
          this.accept({ key: event.key, value: String(event.value), timestamp: event.timestamp });
      });
  }

  private accept(point: TelemetryKeyValue): void {
    if (!this.point() || point.timestamp >= this.point()!.timestamp) this.point.set(point);
  }

  protected displayValue(value: string): string {
    if (!['number', 'integer'].includes(this.definition.dataType) || !value.trim()) return value;
    const number = Number(value);
    if (!Number.isFinite(number)) return value;
    const decimals = Math.max(0, Math.min(10, this.definition.decimals ?? 1));
    return number.toFixed(decimals);
  }

  protected freshness(): string {
    if ((this.point()?.timestamp ?? 0) > this.now() + 60000) return 'Check source timestamp';
    const age = Math.max(
      0,
      Math.floor((this.now() - (this.point()?.timestamp ?? this.now())) / 1000),
    );
    return age < 60
      ? `Updated ${age} sec ago`
      : age < 3600
        ? `Last update ${Math.floor(age / 60)} min ago`
        : `Last update ${Math.floor(age / 3600)} hr ago`;
  }
}
