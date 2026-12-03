import { FormControl, FormGroup, Validators } from '@angular/forms';
import type { MonitoringPurpose } from '../model/monitoring-profile';
import type { EquipmentType } from '../model/factory-model';
import {
  validateExternalReferences,
  type ExternalEquipmentReference,
} from '../model/equipment-context';

export function createAssetDetailsForm() {
  return new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(128)],
    }),
    label: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(128)] }),
    monitoringPurpose: new FormControl<MonitoringPurpose>('measurements', { nonNullable: true }),
    equipmentType: new FormControl<EquipmentType | ''>('', { nonNullable: true }),
    category: new FormControl('', { nonNullable: true }),
    manufacturer: new FormControl('', { nonNullable: true }),
    model: new FormControl('', { nonNullable: true }),
    serialNumber: new FormControl('', { nonNullable: true }),
    description: new FormControl('', { nonNullable: true }),
    equipmentContext: new FormGroup({
      enterprise: new FormControl('', {
        nonNullable: true,
        validators: [Validators.maxLength(128)],
      }),
      site: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(128)] }),
      area: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(128)] }),
      workCenter: new FormControl('', {
        nonNullable: true,
        validators: [Validators.maxLength(128)],
      }),
      workUnit: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(128)] }),
    }),
    externalReferences: new FormControl<ExternalEquipmentReference[]>([], {
      nonNullable: true,
      validators: [
        (control) => {
          try {
            validateExternalReferences(
              (control.value as ExternalEquipmentReference[]).map((ref) => ({
                ...ref,
                system: ref.system.trim(),
                id: ref.id.trim(),
              })),
            );
            return null;
          } catch (error) {
            return {
              references: error instanceof Error ? error.message : 'Invalid external reference.',
            };
          }
        },
      ],
    }),
  });
}
export type AssetDetailsForm = ReturnType<typeof createAssetDetailsForm>;
