import { Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MACHINE_STATES } from '../model/factory-model';
import type { StateHistorySegment } from '../model/state-history';
import { intervalDuration, timelineDateTime } from './timeline-display-format';
@Component({
  selector: 'factory-timeline-interval-list',
  imports: [FormsModule],
  templateUrl: './timeline-interval-list.html',
  styleUrl: './timeline-interval-list.scss',
})
export class TimelineIntervalList {
  readonly intervals = input.required<StateHistorySegment[]>();
  readonly filteredIntervals = input.required<StateHistorySegment[]>();
  readonly intervalFilter = input.required<string>();
  readonly intervalOrder = input.required<'recent' | 'longest'>();
  readonly intervalLimit = input.required<number>();
  readonly selectedInterval = input.required<StateHistorySegment | null>();
  readonly timezone = input.required<string>();
  readonly filterChanged = output<string>();
  readonly orderChanged = output<'recent' | 'longest'>();
  readonly focused = output<StateHistorySegment>();
  readonly moreRequested = output<void>();
  readonly states = MACHINE_STATES;
  readonly intervalDuration = intervalDuration;
  formatIntervalTime(ts: number) {
    return timelineDateTime(ts, this.timezone());
  }
}
