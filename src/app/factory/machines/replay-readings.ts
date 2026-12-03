import { Component, input } from '@angular/core';
export interface ReplayReading {
  id: string;
  name: string;
  status: string;
  value: string;
  unit: string;
  timestamp: number | null;
}
@Component({
  selector: 'factory-replay-readings',
  templateUrl: './replay-readings.html',
  styleUrl: './replay-view.scss',
})
export class ReplayReadings {
  readonly loading = input.required<boolean>();
  readonly stateError = input.required<string>();
  readonly state = input.required<string | null>();
  readonly stateSource = input.required<number | null>();
  readonly readings = input.required<ReplayReading[]>();
  readonly timezone = input.required<string>();
  time(ts: number) {
    return new Intl.DateTimeFormat(undefined, {
      timeZone: this.timezone(),
      hourCycle: 'h23',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(ts);
  }
}
