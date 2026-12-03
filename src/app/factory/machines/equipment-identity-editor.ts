import { Component, effect, input, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import {
  EQUIPMENT_CONTEXT_FIELDS,
  type EquipmentContextField,
  type ExternalEquipmentReference,
} from '../model/equipment-context.js';

@Component({
  selector: 'factory-equipment-identity-editor',
  imports: [ReactiveFormsModule, MatButtonModule],
  templateUrl: './equipment-identity-editor.html',
  styles: `
    :host {
      display: grid;
      gap: 24px;
      padding-top: 24px;
      border-top: 1px solid var(--tx-border-muted);
    }
    .editor-section {
      display: grid;
      gap: 16px;
    }
    .editor-section + .editor-section {
      border-top: 1px solid var(--tx-border-muted);
      padding-top: 24px;
    }
    h2 {
      margin: 0;
      color: var(--tx-text-strong);
      font-size: var(--tx-font-size-lg);
      font-weight: var(--tx-font-weight-semibold);
    }
    h2 small {
      font-size: var(--tx-font-size-xs);
      color: var(--tx-text-subtle);
      font-weight: normal;
    }
    .field-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px 24px;
    }
    .reference-heading {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .external-reference {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr 40px;
      gap: 16px;
      align-items: end;
    }
    .field-error {
      color: var(--tx-text-danger);
      font-size: var(--tx-font-size-sm);
    }
    @media (max-width: 850px) {
      .external-reference {
        grid-template-columns: 1fr;
      }
      .external-reference button {
        justify-self: end;
      }
    }
    @media (max-width: 700px) {
      .field-grid {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class EquipmentIdentityEditor {
  readonly contextForm =
    input.required<FormGroup<{ [Field in EquipmentContextField]: FormControl<string> }>>();
  readonly references = input.required<FormControl<ExternalEquipmentReference[]>>();
  readonly disabled = input(false);
  // FormControl identity stays stable across parent save/discard. Subscribe so reference rows
  // also refresh when the parent resets the form under Angular's zoneless change detection.
  protected readonly referenceValues = signal<ExternalEquipmentReference[]>([]);
  constructor() {
    effect((onCleanup) => {
      const control = this.references();
      this.referenceValues.set(control.value);
      const subscription = control.valueChanges.subscribe((value) =>
        this.referenceValues.set(value),
      );
      onCleanup(() => subscription.unsubscribe());
    });
  }
  protected readonly equipmentFields = EQUIPMENT_CONTEXT_FIELDS;
  protected readonly equipmentLabels = {
    enterprise: 'Enterprise',
    site: 'Site',
    area: 'Area',
    workCenter: 'Work centre',
    workUnit: 'Equipment role ID',
  };
  protected addExternalReference(): void {
    const control = this.references();
    if (control.value.length < 20)
      control.setValue([...control.value, { system: '', id: '', scope: 'equipment' }]);
  }
  protected updateExternalReference(
    index: number,
    field: 'system' | 'id' | 'scope',
    value: string,
  ): void {
    const control = this.references();
    control.setValue(
      control.value.map((reference, row) =>
        row === index ? { ...reference, [field]: value } : reference,
      ),
    );
  }
  protected removeExternalReference(index: number): void {
    const control = this.references();
    control.setValue(control.value.filter((_, row) => row !== index));
  }
}
