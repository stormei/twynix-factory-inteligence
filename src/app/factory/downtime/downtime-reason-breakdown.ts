import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LossPareto } from './loss-pareto';
import { reasonBreakdown } from '../model/downtime-review';
import { downtimeDuration } from './downtime-display-format';

@Component({
  selector: 'factory-downtime-reason-breakdown',
  imports: [RouterLink, LossPareto],
  templateUrl: './downtime-reason-breakdown.html',
  styleUrl: './downtime-reason-breakdown.scss',
})
export class DowntimeReasonBreakdown {
  readonly groups = input.required<ReturnType<typeof reasonBreakdown>>();
  readonly insights = input.required<boolean>();
  readonly dayCount = input.required<number>();
  readonly machineId = input.required<string>();
  readonly days = input.required<number>();
  readonly selected = output<string | null>();
  readonly longest = computed(() => Math.max(1, ...this.groups().map((r) => r.seconds)));
  readonly duration = downtimeDuration;
}
