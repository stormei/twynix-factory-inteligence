import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';

@Component({
  selector: 'factory-remove-widget-dialog',
  imports: [MatDialogModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>Remove widget?</h2>
    <mat-dialog-content>Remove “{{ data.title }}” from this dashboard?</mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button [mat-dialog-close]="false" cdkFocusInitial>Cancel</button>
      <button mat-flat-button class="fi-destructive-primary" [mat-dialog-close]="true">
        Remove widget
      </button>
    </mat-dialog-actions>
  `,
})
export class RemoveWidgetDialog {
  protected readonly data = inject<{ title: string }>(MAT_DIALOG_DATA);
}
