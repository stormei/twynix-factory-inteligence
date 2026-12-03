import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { validCalendarDate } from '../model/production-calendar.js';

@Component({
  selector: 'factory-remove-calendar-dialog',
  imports: [FormsModule, MatDialogModule, MatButtonModule],
  template: `<h2 mat-dialog-title>Remove calendar?</h2>
    <mat-dialog-content>
      <p>
        Remove all shifts and exceptions from the selected date. Past schedules and reports are
        kept.
      </p>
      <label for="calendar-removal-date">Effective from</label>
      <input
        id="calendar-removal-date"
        class="twx-input"
        type="date"
        [min]="data.minimum"
        [(ngModel)]="date"
        (ngModelChange)="error.set('')"
        aria-describedby="calendar-removal-zone"
      />
      <small id="calendar-removal-zone">{{ data.timezone }}</small>
      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancel</button>
      <button mat-flat-button (click)="confirm()">Remove calendar</button>
    </mat-dialog-actions>`,
  styles: `
    p {
      margin: 0 0 20px;
    }
    label,
    small {
      display: block;
    }
    label {
      margin-bottom: 8px;
    }
    input {
      width: 100%;
      box-sizing: border-box;
    }
    small {
      margin-top: 8px;
      color: var(--tx-text-muted);
    }
    .error {
      color: var(--tx-text-danger);
      margin-top: 16px;
    }
  `,
})
export class RemoveCalendarDialog {
  readonly data = inject<{ minimum: string; timezone: string }>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<RemoveCalendarDialog, string>);
  protected date = this.data.minimum;
  protected readonly error = signal('');
  protected confirm() {
    if (!validCalendarDate(this.date) || this.date < this.data.minimum) {
      this.error.set(`Choose ${this.data.minimum} or a later date.`);
      return;
    }
    this.ref.close(this.date);
  }
}
