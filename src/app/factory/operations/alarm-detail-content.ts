import { Component, computed, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatDialogModule } from '@angular/material/dialog';
import { alarmDetailRows, alarmDetailsText, type MachineAlarm } from '../model/machine-alarms';
import { alarmStatusLabel } from './alarm-status-label';

@Component({
  selector: 'factory-alarm-detail-content',
  imports: [DatePipe, MatDialogModule],
  templateUrl: './alarm-detail-content.html',
  styleUrl: './alarm-detail-content.scss',
})
export class AlarmDetailContent {
  readonly alarm = input.required<MachineAlarm>();
  readonly assetName = input.required<string>();
  readonly detailRows = computed(() => alarmDetailRows(this.alarm().details));
  readonly plainDetails = computed(() => typeof this.alarm().details === 'string');
  readonly details = computed(() => alarmDetailsText(this.alarm().details));
  readonly status = computed(() => alarmStatusLabel(this.alarm().status));
}
