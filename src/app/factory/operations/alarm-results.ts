import { Component, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import type { MachineAlarm } from '../model/machine-alarms';
import { alarmStatusLabel } from './alarm-status-label';

/** Native result presentation. Actions remain guarded and executed by MachineAlarms. */
@Component({
  selector: 'factory-alarm-results',
  imports: [DatePipe, RouterLink, MatButtonModule],
  templateUrl: './alarm-results.html',
  styleUrl: './operations.scss',
  styles: ':host { display: contents; }',
})
export class AlarmResults {
  readonly alarms = input.required<MachineAlarm[]>();
  readonly assetId = input.required<string>();
  readonly status = input.required<string>();
  readonly appliedSearch = input.required<string>();
  readonly canAcknowledge = input.required<boolean>();
  readonly working = input.required<boolean>();
  readonly total = input.required<number>();
  readonly readAt = input.required<number | null>();
  readonly page = input.required<number>();
  readonly hasNext = input.required<boolean>();
  readonly investigation = input.required<(alarm: MachineAlarm) => Record<string, unknown>>();
  readonly detailsRequested = output<MachineAlarm>();
  readonly acknowledgeRequested = output<MachineAlarm>();
  readonly pageRequested = output<number>();
  readonly statusLabel = alarmStatusLabel;
}
