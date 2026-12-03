import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
export interface HolidayPeriod {
  name: string;
  from: string;
  to: string;
}
@Component({
  selector: 'factory-holiday-dialog',
  imports: [FormsModule, MatDialogModule, MatButtonModule],
  template: ` <h2 mat-dialog-title>Holiday / shutdown</h2>
    <mat-dialog-content>
      <label class="twx-field"
        ><span>Name</span><input class="twx-input" maxlength="128" [(ngModel)]="period.name"
      /></label>
      <div class="dates">
        <label class="twx-field"
          ><span>Start date</span
          ><input class="twx-input" type="date" [min]="data.today" [(ngModel)]="period.from"
        /></label>
        <label class="twx-field"
          ><span>End date</span
          ><input
            class="twx-input"
            type="date"
            [min]="period.from || data.today"
            [(ngModel)]="period.to"
        /></label>
      </div>
      <p>Both dates included · {{ data.timezone }}</p>
      <p>No production. Replaces shifts and date overrides for these days.</p>
      @if (error) {
        <p class="error" role="alert">{{ error }}</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancel</button>
      <button mat-flat-button (click)="apply()">Add holiday</button>
    </mat-dialog-actions>`,
  styles: `
    mat-dialog-content {
      display: grid;
      gap: 16px;
    }
    .dates {
      display: flex;
      gap: 12px;
    }
    .dates label {
      flex: 1;
      min-width: 0;
    }
    p {
      margin: 0;
      font-size: 12px;
      color: var(--tx-text-muted);
    }
    .error {
      color: var(--tx-text-danger);
    }
  `,
})
export class HolidayDialog {
  protected readonly data = inject<{
    today: string;
    timezone: string;
    validate: (period: HolidayPeriod) => void;
  }>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<HolidayDialog>);
  protected readonly period: HolidayPeriod = {
    name: 'Holiday',
    from: this.data.today,
    to: this.data.today,
  };
  protected error = '';
  protected apply() {
    try {
      this.data.validate(this.period);
      this.ref.close(this.period);
    } catch (e) {
      this.error = e instanceof Error ? e.message : 'Check the holiday dates.';
    }
  }
}
