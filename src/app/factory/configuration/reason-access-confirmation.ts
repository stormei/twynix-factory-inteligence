import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
@Component({
  selector: 'factory-reason-access-confirmation',
  imports: [MatDialogModule, MatButtonModule],
  template: `<h2 mat-dialog-title>Allow downtime reasons?</h2>
    <mat-dialog-content>
      <p>{{ data.user }} can assign and correct reasons on these assets:</p>
      <ul>
        @for (name of data.assets; track name) {
          <li>{{ name }}</li>
        }
      </ul>
      <p>
        Asset configuration remains restricted. Changes are recorded in the audit history.
      </p> </mat-dialog-content
    ><mat-dialog-actions align="end"
      ><button mat-button [mat-dialog-close]="false">Cancel</button>
      <button mat-flat-button [mat-dialog-close]="true">Allow and save</button></mat-dialog-actions
    >`,
})
export class ReasonAccessConfirmation {
  readonly data = inject<{ user: string; assets: string[] }>(MAT_DIALOG_DATA);
}
