import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { StateBadge } from '../../shared/ui/state-badge';
import {
  latestAnnotation,
  reasonName,
  reviewEventRows,
  type DowntimeEvent,
  type DowntimePeriod,
} from '../model/downtime-review';
import { downtimeDuration, downtimeTime } from './downtime-display-format';

@Component({
  selector: 'factory-downtime-intervals',
  imports: [RouterLink, MatButtonModule, MatMenuModule, StateBadge],
  templateUrl: './downtime-intervals.html',
  styleUrl: './downtime-intervals.scss',
})
export class DowntimeIntervals {
  readonly rows = input.required<ReturnType<typeof reviewEventRows>>();
  readonly total = input.required<number>();
  readonly eventCount = input.required<number>();
  readonly page = input.required<number>();
  readonly pages = input.required<number>();
  readonly canWrite = input.required<boolean>();
  readonly working = input.required<boolean>();
  readonly unassigned = input.required<boolean>();
  readonly reasonFilter = input.required<string>();
  readonly machineId = input.required<string>();
  readonly ready = input.required<DowntimePeriod[]>();
  readonly investigation =
    input.required<
      (
        event: DowntimeEvent,
        period: DowntimePeriod,
        view?: 'timeline' | 'trends',
      ) => Record<string, unknown>
    >();
  readonly pageChanged = output<number>();
  readonly reasonRequested = output<{ period: DowntimePeriod; event: DowntimeEvent }>();
  readonly filtersCleared = output<void>();
  readonly latest = latestAnnotation;
  readonly reasonName = reasonName;
  readonly duration = downtimeDuration;
  readonly time = downtimeTime;
}
