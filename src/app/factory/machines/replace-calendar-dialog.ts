import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
@Component({
  selector: 'factory-replace-calendar-dialog',
  imports: [MatDialogModule, MatButtonModule],
  template: `<h2 mat-dialog-title>Replace schedule?</h2>
    <mat-dialog-content>
      <p>The new schedule takes effect from {{ data.date }}.</p>
      @if (data.count) {
        <p>{{ data.count }} saved schedule(s) starting on or after that date will be replaced.</p>
      }
      @if (data.startsToday) {
        <p>Today's availability will use the new schedule for the whole day.</p>
      }
      <p>Earlier schedules and completed reports are kept.</p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button [mat-dialog-close]="false">Cancel</button>
      <button mat-flat-button [mat-dialog-close]="true">Replace and save</button>
    </mat-dialog-actions>`,
})
export class ReplaceCalendarDialog {
  readonly data = inject<{ date: string; count: number; startsToday: boolean }>(MAT_DIALOG_DATA);
}
