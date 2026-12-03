import { AlarmDetailContent } from './alarm-detail-content';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatDialogModule, MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { alarmInvestigationRange, type MachineAlarm } from '../model/machine-alarms';

@Component({
  selector: 'factory-alarm-detail-dialog',
  imports: [AlarmDetailContent, RouterLink, MatDialogModule, MatButtonModule],
  template: `
    <header class="twx-dialog-header">
      <div>
        <span class="eyebrow">Alarm details</span>
        <h2 mat-dialog-title>{{ data.alarm.type }}</h2>
      </div>
      <button mat-icon-button type="button" mat-dialog-close aria-label="Close alarm details">
        <i class="fa-solid fa-xmark" aria-hidden="true"></i>
      </button>
    </header>
    <factory-alarm-detail-content [alarm]="data.alarm" [assetName]="data.assetName" />

    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close>Close</button>
      <a
        mat-button
        [routerLink]="['/machines', data.assetId]"
        [queryParams]="range"
        (click)="dialog.close()"
        >Open timeline</a
      >
      <a
        mat-flat-button
        [routerLink]="['/machines', data.assetId]"
        [queryParams]="trendsRange"
        (click)="dialog.close()"
        >Open trends</a
      >
    </mat-dialog-actions>
  `,
  styles: `
    .twx-dialog-header {
      display: flex;
      align-items: start;
      justify-content: space-between;
      padding: 20px 24px 8px;
      gap: 16px;
    }
    h2[mat-dialog-title] {
      margin: 4px 0 0;
      padding: 0;
      font-size: 20px;
      overflow-wrap: anywhere;
    }
    .eyebrow {
      color: var(--tx-text-muted);
      font-size: 12px;
    }
  `,
})
export class AlarmDetailDialog {
  readonly data = inject<{
    alarm: MachineAlarm;
    assetId: string;
    assetName: string;
    investigation?: Record<string, string | number | null>;
  }>(MAT_DIALOG_DATA);
  readonly dialog = inject(MatDialogRef<AlarmDetailDialog>);
  readonly range = this.data.investigation ?? alarmInvestigationRange(this.data.alarm, Date.now());
  readonly trendsRange = { ...this.range, view: 'trends' };
}
