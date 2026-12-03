import { Component, computed, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import {
  ORGANIZATION_FILTER_FIELDS,
  organizationOptions,
  type EquipmentContext,
  type OrganizationFilter,
} from '../../factory/model/equipment-context.js';

@Component({
  selector: 'factory-equipment-organization-filter',
  imports: [MatButtonModule],
  template: `
    <div class="organization-filters" role="group" aria-label="Equipment organization filters">
      @for (field of fields; track field) {
        @if (options()[field].length || value()[field]) {
          <label
            ><span>{{ labels[field] }}</span>
            <select
              [value]="value()[field] || ''"
              (change)="select(field, $any($event.target).value)"
            >
              <option value="">All {{ pluralLabels[field] }}</option>
              @for (option of options()[field]; track option.value) {
                <option [value]="option.value">{{ option.label }}</option>
              }
            </select>
          </label>
        }
      }
      @if (active()) {
        <button mat-button type="button" (click)="valueChange.emit({})">Clear organization</button>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .organization-filters {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
    }
    label {
      display: flex;
      align-items: center;
      gap: 8px;
      color: var(--tx-text-muted);
      font-size: var(--tx-font-size-xs);
    }
    select {
      max-width: 280px;
      min-height: 36px;
      padding: 0 28px 0 9px;
      border: 1px solid var(--tx-border-muted);
      border-radius: var(--tx-radius-sm);
      background: var(--tx-surface-1);
      color: var(--tx-text-strong);
      font: inherit;
      font-size: var(--tx-font-size-sm);
    }
    select:focus-visible {
      outline: none;
      border-color: var(--tx-border-focus);
      box-shadow: var(--tx-focus-ring);
    }
    .organization-filters:not(:empty) {
      margin-bottom: 12px;
    }
    @media (max-width: 650px) {
      label {
        flex: 1 1 100%;
      }
      label span {
        width: 70px;
      }
      select {
        flex: 1;
        max-width: none;
        min-width: 0;
      }
    }
  `,
})
export class EquipmentOrganizationFilter {
  readonly contexts = input.required<readonly (EquipmentContext | undefined)[]>();
  readonly value = input<OrganizationFilter>({});
  readonly valueChange = output<OrganizationFilter>();
  protected readonly fields = ORGANIZATION_FILTER_FIELDS;
  protected readonly labels = {
    enterprise: 'Enterprise',
    site: 'Site',
    area: 'Area',
    workCenter: 'Work centre',
  };
  protected readonly pluralLabels = {
    enterprise: 'enterprises',
    site: 'sites',
    area: 'areas',
    workCenter: 'work centres',
  };
  protected readonly active = computed(() => this.fields.some((field) => !!this.value()[field]));
  protected readonly options = computed(
    () =>
      Object.fromEntries(
        this.fields.map((field) => [
          field,
          organizationOptions(this.contexts(), field, this.value()),
        ]),
      ) as Record<
        (typeof ORGANIZATION_FILTER_FIELDS)[number],
        ReturnType<typeof organizationOptions>
      >,
  );
  protected select(field: (typeof ORGANIZATION_FILTER_FIELDS)[number], value: string): void {
    const ancestors = this.fields.slice(0, this.fields.indexOf(field));
    this.valueChange.emit({
      ...Object.fromEntries(
        ancestors.flatMap((key) => (this.value()[key] ? [[key, this.value()[key]]] : [])),
      ),
      ...(value ? { [field]: value } : {}),
    });
  }
}
