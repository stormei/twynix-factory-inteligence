import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import type { TimelineMeasurementLane } from './synchronized-timeline-chart';
@Component({
  selector: 'factory-timeline-history-status',
  imports: [MatButtonModule],
  templateUrl: './timeline-history-status.html',
  styleUrl: './timeline-history-status.scss',
})
export class TimelineHistoryStatus {
  readonly diagnostic = input.required<boolean>();
  readonly rangeCaption = input.required<string>();
  readonly timezone = input.required<string>();
  readonly following = input.required<boolean>();
  readonly connection = input.required<string>();
  readonly limitedHistory = input.required<boolean>();
  readonly stateLimited = input.required<boolean>();
  readonly stateLoading = input.required<boolean>();
  readonly stateError = input.required<string>();
  readonly lanes = input.required<TimelineMeasurementLane[]>();
  readonly historyLoading = input.required<boolean>();
  readonly startLabel = input.required<string>();
  readonly endLabel = input.required<string>();
  readonly detailRequested = output<void>();
}
