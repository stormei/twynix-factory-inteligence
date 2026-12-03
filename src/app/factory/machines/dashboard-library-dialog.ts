import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MachineDashboardDefinition } from '../model/factory-model';
@Component({
  selector: 'factory-dashboard-library',
  imports: [MatDialogModule, MatButtonModule],
  template: `<h2 mat-dialog-title>Dashboards</h2>
    <mat-dialog-content>
      <div class="library">
        @for (d of data.dashboards; track d.id) {
          <button
            class="dashboard-card"
            type="button"
            (click)="dialog.close(d.id)"
            [attr.aria-current]="d.id === data.selected ? 'page' : null"
          >
            <div class="preview" aria-hidden="true">
              @for (w of d.widgets.slice(0, 6); track w.id) {
                <span>{{ w.title || w.type }}</span>
              }
            </div>
            <strong>{{ d.name }}</strong
            ><small
              >{{ d.widgets.length }} widgets{{ d.id === data.selected ? ' · Current' : '' }}</small
            >
          </button>
        }
      </div></mat-dialog-content
    ><mat-dialog-actions align="end"
      ><button mat-button mat-dialog-close>Close</button></mat-dialog-actions
    >`,
  styles: `
    .library {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 16px;
      min-width: min(620px, 70vw);
    }
    .dashboard-card {
      padding: 0 0 16px;
      display: grid;
      gap: 8px;
      text-align: left;
      border: 1px solid var(--tx-border-default);
      border-radius: 6px;
      overflow: hidden;
      background: var(--tx-surface-1);
      color: var(--tx-text-default);
      cursor: pointer;
    }
    .dashboard-card:hover,
    .dashboard-card[aria-current='page'] {
      border-color: var(--tx-color-link);
    }
    .dashboard-card:focus-visible {
      outline: 2px solid var(--tx-border-focus);
      outline-offset: 2px;
    }
    .dashboard-card strong,
    .dashboard-card small {
      padding: 0 16px;
    }
    small {
      color: var(--tx-text-muted);
    }
    .preview {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 5px;
      padding: 12px;
      min-height: 100px;
      background: var(--tx-surface-2);
      pointer-events: none;
    }
    .preview span {
      font-size: 10px;
      padding: 8px;
      border: 1px solid var(--tx-border-muted);
      background: var(--tx-surface-1);
      overflow: hidden;
    }
    @media (max-width: 600px) {
      .library {
        min-width: 0;
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class DashboardLibraryDialog {
  readonly data = inject<{ dashboards: MachineDashboardDefinition[]; selected: string | null }>(
    MAT_DIALOG_DATA,
  );
  readonly dialog = inject(MatDialogRef<DashboardLibraryDialog, string>);
}
