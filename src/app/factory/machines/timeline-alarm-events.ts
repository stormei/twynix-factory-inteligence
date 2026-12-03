import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import type { MachineAlarm } from '../model/machine-alarms';
import { timelineDateTime, timelineTime } from './timeline-display-format';
@Component({
  selector: 'factory-timeline-alarm-events',
  imports: [MatButtonModule],
  templateUrl: './timeline-alarm-events.html',
  styleUrl: './timeline-alarm-events.scss',
})
export class TimelineAlarmEvents {
  readonly diagnostic = input.required<boolean>();
  readonly showAlarms = input.required<boolean>();
  readonly alarms = input.required<MachineAlarm[]>();
  readonly alarmLoading = input.required<boolean>();
  readonly alarmError = input.required<string>();
  readonly alarmLimited = input.required<boolean>();
  readonly timezone = input.required<string>();
  readonly shortRange = input.required<boolean>();
  readonly inspected = output<MachineAlarm>();
  readonly focused = output<MachineAlarm>();
  formatIntervalTime(ts: number) {
    return timelineDateTime(ts, this.timezone());
  }
  formatTime(ts: number) {
    return timelineTime(ts, this.timezone(), this.shortRange());
  }
}
