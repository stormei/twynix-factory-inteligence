import { A11yModule } from '@angular/cdk/a11y';
import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';
import { TwynixDialogComponent } from '../../shared/ui/twynix-dialog/twynix-dialog.component';

/** Confirmation presentation only. The page retains the pending asset and native delete request. */
@Component({
  selector: 'factory-asset-delete-confirmation',
  imports: [A11yModule, MatButtonModule, MatDialogModule, TwynixDialogComponent],
  templateUrl: './asset-delete-confirmation.html',
  styleUrl: './asset-delete-confirmation.scss',
})
export class AssetDeleteConfirmation {
  readonly name = input.required<string>();
  readonly deleting = input.required<boolean>();
  readonly error = input.required<string>();
  readonly cancelled = output<void>();
  readonly confirmed = output<void>();
}
