import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';
import type { CanDeactivateFn } from '@angular/router';

@Component({
  selector: 'factory-unsaved-changes-dialog',
  imports: [MatDialogModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>Leave without saving?</h2>
    <mat-dialog-content>Your unsaved changes will be lost.</mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button [mat-dialog-close]="false" cdkFocusInitial>Stay</button>
      <button mat-flat-button [mat-dialog-close]="true">Leave without saving</button>
    </mat-dialog-actions>
  `,
})
export class UnsavedChangesDialog {}

export const protectUnsavedChanges: CanDeactivateFn<{
  canLeave: () => boolean | Promise<boolean>;
}> = (component) => component.canLeave();
