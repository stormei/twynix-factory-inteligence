import {
  Component,
  ElementRef,
  Renderer2,
  inject,
  input,
  output,
  viewChild,
  viewChildren,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { QudtQuantityField } from '../../shared/qudt/qudt-quantity-field';
import type { TelemetryDefinition } from '../model/factory-model';
import type { TelemetrySelection } from '../telemetry/telemetry-source-picker';
import { MeasurementSourcePreview } from './measurement-source-preview';

export interface MeasurementDisplayChange {
  field: 'min' | 'max' | 'decimals' | 'operatingMin' | 'operatingMax';
  event: Event;
}

/** Measurement presentation only; the asset editor owns drafts, authorization and persistence. */
@Component({
  selector: 'factory-asset-measurements-section',
  imports: [
    MatButtonModule,
    MatInputModule,
    MatMenuModule,
    QudtQuantityField,
    MeasurementSourcePreview,
  ],
  templateUrl: './asset-measurements-section.html',
  styleUrl: './asset-measurements-section.scss',
})
export class AssetMeasurementsSection {
  readonly selectedMeasurement = input<TelemetryDefinition | null>(null);
  readonly hasMeasurements = input(false);
  readonly machineId = input('');
  readonly active = input(false);
  readonly saving = input(false);
  readonly measurementNameTouched = input(false);
  readonly measurementDisplayError = input('');
  readonly canOpenMeasurementTrends = input(false);
  readonly canConfigureAlarms = input(false);

  readonly changed = output<Partial<TelemetryDefinition>>();
  readonly displayChanged = output<MeasurementDisplayChange>();
  readonly nameTouched = output<void>();
  readonly unitValidityChanged = output<boolean>();
  readonly sourceChanged = output<TelemetrySelection>();
  readonly removeRequested = output<void>();
  readonly addRequested = output<void>();
  readonly trendsRequested = output<void>();
  readonly alarmRequested = output<void>();

  private readonly quantityField = viewChild(QudtQuantityField);
  private readonly displayInputs = viewChildren<ElementRef<HTMLInputElement>>('displayInput');
  private readonly renderer = inject(Renderer2);

  resetDraft(saved: TelemetryDefinition | undefined): void {
    this.quantityField()?.resetDraft();
    const values: Record<MeasurementDisplayChange['field'], number | undefined> = {
      min: saved?.range?.min,
      max: saved?.range?.max,
      decimals: saved?.decimals,
      operatingMin: saved?.operatingBand?.min,
      operatingMax: saved?.operatingBand?.max,
    };
    // Rejected native input text never entered the model, so unchanged value bindings
    // cannot clear it. Reset only these view fields; never mutate the saved definition.
    for (const input of this.displayInputs()) {
      const field = input.nativeElement.dataset[
        'displayField'
      ] as MeasurementDisplayChange['field'];
      this.renderer.setProperty(input.nativeElement, 'value', values[field] ?? '');
    }
  }
}
