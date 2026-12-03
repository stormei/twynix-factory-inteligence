import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
@Component({
  imports: [FormsModule, MatDialogModule, MatButtonModule],
  template: `<h2 mat-dialog-title>New site</h2>
    <mat-dialog-content
      ><label class="twx-field"
        >Site name<input
          class="twx-input"
          [(ngModel)]="name"
          maxlength="128"
          cdkFocusInitial /></label></mat-dialog-content
    ><mat-dialog-actions align="end"
      ><button mat-button mat-dialog-close>Cancel</button
      ><button mat-flat-button (click)="ref.close(name.trim())" [disabled]="!name.trim()">
        Create
      </button></mat-dialog-actions
    >`,
})
export class NewFactoryDialog {
  name = '';
  readonly ref = inject(MatDialogRef<NewFactoryDialog>);
}
