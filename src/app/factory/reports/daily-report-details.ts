import { Component, input, output } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import type { DailyAvailability } from '../model/daily-availability';
import { reportDuration, reportLocalTime } from './report-display-format';
@Component({
  selector: 'factory-daily-report-details',
  imports: [DecimalPipe, MatButtonModule],
  templateUrl: './daily-report-details.html',
  styleUrl: './daily-report-details.scss',
  styles: ':host { display: contents; }',
})
export class DailyReportDetails {
  readonly report = input.required<DailyAvailability>();
  readonly assetName = input('');
  readonly closed = output<void>();
  readonly downtimeRequested = output<DailyAvailability>();
  protected readonly duration = reportDuration;
  protected readonly localTime = reportLocalTime;
}
