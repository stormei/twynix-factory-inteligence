import { Component, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';

export interface NewMachineDashboard {
  name: string;
}

@Component({
  selector: 'factory-machine-dashboard-dialog',
  imports: [ReactiveFormsModule, MatButtonModule, MatDialogModule],
  styleUrl: './machine-editor-dialog.scss',
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <header class="dialog-heading">
        <h2 mat-dialog-title id="dashboard-dialog-title">
          {{ data.sourceName ? 'Duplicate dashboard' : 'Add dashboard' }}
        </h2>
        <button class="close-dialog" mat-dialog-close type="button" aria-label="Close dialog">
          <i class="fa-solid fa-xmark" aria-hidden="true"></i>
        </button>
      </header>
      <mat-dialog-content>
        <label class="twx-field"
          ><span>Name</span
          ><input
            class="twx-input"
            id="dashboard-name"
            formControlName="name"
            maxlength="80"
            placeholder="e.g. Operations"
            autocomplete="off"
            [attr.aria-invalid]="form.controls.name.touched && form.controls.name.invalid"
        /></label>
        @if (form.controls.name.touched && form.controls.name.invalid) {
          <p class="field-error" role="alert">
            {{
              form.controls.name.hasError('duplicate')
                ? 'A dashboard with this name already exists.'
                : 'Enter a dashboard name.'
            }}
          </p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end"
        ><button mat-button type="button" mat-dialog-close>Cancel</button
        ><button mat-flat-button class="twx-button twx-button--primary" type="submit">
          {{ data.sourceName ? 'Duplicate dashboard' : 'Add dashboard' }}
        </button></mat-dialog-actions
      >
    </form>
  `,
})
export class MachineDashboardDialog {
  protected readonly data = inject<{ names: string[]; sourceName?: string; defaultName?: string }>(
    MAT_DIALOG_DATA,
  );
  private readonly dialog = inject(MatDialogRef<MachineDashboardDialog, NewMachineDashboard>);
  readonly form = new FormGroup({
    name: new FormControl(this.data.defaultName ?? '', {
      nonNullable: true,
      validators: [
        Validators.maxLength(80),
        (control) =>
          !String(control.value).trim()
            ? { required: true }
            : this.data.names.some(
                  (name) => name.toLowerCase() === String(control.value).trim().toLowerCase(),
                )
              ? { duplicate: true }
              : null,
      ],
    }),
  });
  protected submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const value = this.form.getRawValue();
    this.dialog.close({ ...value, name: value.name.trim() });
  }
}
