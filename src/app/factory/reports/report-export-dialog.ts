import { Component, DestroyRef, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { PdfPreview } from '../../shared/ui/pdf-preview';

@Component({
  selector: 'factory-report-export-dialog',
  imports: [MatDialogModule, MatButtonModule, PdfPreview],
  template: `
    <h2 mat-dialog-title>{{ data.title || 'PDF report' }}</h2>
    <mat-dialog-content><factory-pdf-preview [blob]="data.blob" /></mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Close</button>
      <a mat-flat-button [href]="downloadUrl" [download]="data.filename">
        <i class="fa-solid fa-download" aria-hidden="true"></i> Download PDF
      </a>
    </mat-dialog-actions>
  `,
  styles: `
    mat-dialog-content {
      max-height: 72vh;
    }
  `,
})
export class ReportExportDialog {
  protected readonly data = inject<{ blob: Blob; filename: string; title?: string }>(
    MAT_DIALOG_DATA,
  );
  protected readonly downloadUrl = URL.createObjectURL(this.data.blob);
  constructor() {
    inject(DestroyRef).onDestroy(() => URL.revokeObjectURL(this.downloadUrl));
  }
}
