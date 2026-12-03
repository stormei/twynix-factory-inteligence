import { Component, input, output } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import type { AssetIdentity } from '../model/factory-model';
import type { NAMEPLATE_FIELDS } from '../model/asset-nameplate';

export type NameplateForm = FormGroup<
  Record<(typeof NAMEPLATE_FIELDS)[number], FormControl<string>>
>;

/** Uses the parent's form instance; no duplicate draft or persistence. */
@Component({
  selector: 'factory-asset-nameplate-form',
  imports: [ReactiveFormsModule, MatButtonModule, MatInputModule],
  templateUrl: './asset-nameplate-form.html',
  styleUrl: './asset-nameplate-form.scss',
})
export class AssetNameplateForm {
  readonly form = input.required<NameplateForm>();
  readonly identity = input.required<AssetIdentity>();
  readonly saving = input(false);
  readonly detailsRequested = output<void>();
  readonly exportRequested = output<void>();
  protected readonly fields = [
    { key: 'productType', label: 'Product type' },
    { key: 'orderCode', label: 'Order code' },
    { key: 'articleNumber', label: 'Article number' },
    { key: 'yearOfConstruction', label: 'Construction year' },
    { key: 'dateOfManufacture', label: 'Manufacture date' },
    { key: 'countryOfOrigin', label: 'Country of origin (ISO code)' },
  ] as const;
  protected readonly versions = [
    { key: 'hardwareVersion', label: 'Hardware' },
    { key: 'firmwareVersion', label: 'Firmware' },
    { key: 'softwareVersion', label: 'Software' },
  ] as const;
}
