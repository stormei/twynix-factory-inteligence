import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
@Component({
  selector: 'factory-remove-dashboard-dialog',
  imports: [MatDialogModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>Remove dashboard?</h2>
    <mat-dialog-content>“{{ data.name }}” · {{ data.widgets }} widgets</mat-dialog-content>
    <mat-dialog-actions align="end"
      ><button mat-button [mat-dialog-close]="false" cdkFocusInitial>Cancel</button
      ><button mat-flat-button class="fi-destructive-primary" [mat-dialog-close]="true">
        Remove dashboard
      </button></mat-dialog-actions
    >
  `,
})
export class RemoveDashboardDialog {
  protected readonly data = inject<{ name: string; widgets: number }>(MAT_DIALOG_DATA);
}
