import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';

export interface NewMachineAttribute {
  key: string;
  value: string | number | boolean;
}

@Component({
  selector: 'factory-machine-attribute-dialog',
  imports: [ReactiveFormsModule, MatButtonModule, MatDialogModule],
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <header class="dialog-heading">
        <h2 mat-dialog-title id="attribute-dialog-title">Add attribute</h2>
        <button class="close-dialog" type="button" mat-dialog-close aria-label="Close dialog">
          <i class="fa-solid fa-xmark" aria-hidden="true"></i>
        </button>
      </header>
      <mat-dialog-content>
        <label class="twx-field">
          <span>Key</span>
          <input
            id="attribute-key"
            class="twx-input"
            formControlName="key"
            maxlength="64"
            autocomplete="off"
            placeholder="e.g. location"
            [attr.aria-invalid]="form.controls.key.touched && form.controls.key.invalid"
            [attr.aria-describedby]="
              form.controls.key.touched && form.controls.key.invalid ? 'attribute-key-error' : null
            "
          />
        </label>
        @if (form.controls.key.touched && form.controls.key.invalid) {
          <p class="field-error" id="attribute-key-error" role="alert">
            {{
              form.controls.key.hasError('duplicate')
                ? 'An attribute with this key already exists.'
                : 'Start with a letter. Use letters, digits, underscores or hyphens.'
            }}
          </p>
        }
        <fieldset class="type-options">
          <legend>Type</legend>
          <label [class.chosen]="form.controls.type.value === 'string'">
            <input type="radio" formControlName="type" value="string" /><i
              class="fa-solid fa-font"
              aria-hidden="true"
            ></i
            ><span>Text</span>
          </label>
          <label [class.chosen]="form.controls.type.value === 'number'">
            <input type="radio" formControlName="type" value="number" /><i
              class="fa-solid fa-hashtag"
              aria-hidden="true"
            ></i
            ><span>Number</span>
          </label>
          <label [class.chosen]="form.controls.type.value === 'boolean'">
            <input type="radio" formControlName="type" value="boolean" /><i
              class="fa-solid fa-toggle-on"
              aria-hidden="true"
            ></i
            ><span>Yes / No</span>
          </label>
        </fieldset>
        <label class="twx-field">
          <span>Value</span>
          @if (form.controls.type.value === 'boolean') {
            <select class="twx-input" formControlName="value">
              <option value="false">No</option>
              <option value="true">Yes</option>
            </select>
          } @else {
            <input
              class="twx-input"
              formControlName="value"
              [type]="form.controls.type.value === 'number' ? 'number' : 'text'"
              step="any"
              [placeholder]="form.controls.type.value === 'number' ? 'e.g. 18.5' : 'e.g. Bay 2'"
              [attr.aria-invalid]="form.controls.value.touched && form.controls.value.invalid"
            />
          }
        </label>
        @if (form.controls.value.touched && form.controls.value.invalid) {
          <p class="field-error" role="alert">Enter a valid number.</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancel</button>
        <button mat-flat-button class="twx-button twx-button--primary" type="submit">
          Add attribute
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    :host {
      display: block;
      color: var(--tx-text-default);
    }
    .dialog-heading {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 24px 24px 0;
    }
    h2[mat-dialog-title] {
      margin: 0;
      padding: 0;
      font:
        600 20px/1.4 Inter,
        sans-serif;
      letter-spacing: -0.02em;
    }
    h2[mat-dialog-title]::before {
      display: none;
    }
    .close-dialog {
      width: 32px;
      height: 32px;
      border: 0;
      border-radius: 4px;
      background: transparent;
      color: var(--tx-text-subtle);
      cursor: pointer;
    }
    .close-dialog:hover {
      background: var(--tx-surface-2);
    }
    mat-dialog-content {
      display: grid;
      gap: 20px;
      padding: 24px;
    }
    .twx-input {
      width: 100%;
      min-height: 42px;
    }
    .type-options {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
      margin: 0;
      padding: 0;
      border: 0;
    }
    legend {
      margin-bottom: 8px;
      color: var(--tx-text-secondary);
      font-size: var(--tx-font-size-sm);
      font-weight: 500;
    }
    .type-options label {
      display: flex;
      position: relative;
      min-height: 42px;
      align-items: center;
      justify-content: center;
      gap: 8px;
      border: 1px solid var(--tx-border-muted);
      border-radius: var(--tx-radius-sm);
      font-size: 13px;
      cursor: pointer;
    }
    .type-options label.chosen {
      border-color: var(--tx-color-primary-strong);
      background: var(--tx-surface-info);
      color: var(--tx-color-link);
    }
    .type-options label:focus-within,
    .close-dialog:focus-visible {
      outline: 2px solid var(--tx-border-focus);
      outline-offset: 2px;
    }
    .type-options input {
      position: absolute;
      opacity: 0;
      width: 1px;
      height: 1px;
    }
    .field-error {
      margin: -12px 0 0;
      color: var(--tx-text-danger);
      font-size: 12px;
    }
    mat-dialog-actions {
      gap: 8px;
      padding: 16px 24px 24px;
      border-top: 1px solid var(--tx-border-subtle);
    }
  `,
})
export class MachineAttributeDialog {
  private readonly data = inject<{ keys: string[] }>(MAT_DIALOG_DATA);
  private readonly dialog = inject(MatDialogRef<MachineAttributeDialog, NewMachineAttribute>);
  readonly form = new FormGroup({
    key: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.pattern(/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/),
        (control) =>
          this.data.keys.includes(String(control.value).trim()) ? { duplicate: true } : null,
      ],
    }),
    type: new FormControl<'string' | 'number' | 'boolean'>('string', { nonNullable: true }),
    value: new FormControl('', { nonNullable: true }),
  });

  constructor() {
    this.form.controls.type.valueChanges
      .pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe((type) => {
        const value = this.form.controls.value;
        value.reset(type === 'boolean' ? 'false' : '');
        value.setValidators(
          type === 'number'
            ? (control) => {
                const text = String(control.value);
                return text.trim() && Number.isFinite(Number(text)) ? null : { number: true };
              }
            : [],
        );
        value.updateValueAndValidity();
      });
  }

  protected submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const { key, type, value } = this.form.getRawValue();
    this.dialog.close({
      key: key.trim(),
      value: type === 'number' ? Number(value) : type === 'boolean' ? value === 'true' : value,
    });
  }
}
