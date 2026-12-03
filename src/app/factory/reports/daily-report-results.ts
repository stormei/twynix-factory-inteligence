import { Component, computed, input, output } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { DailyReportDetails } from './daily-report-details';
import { PeriodTrend } from './period-trend';
import type { AvailabilitySetupStatus } from '../../core/api/availability-provisioning';
import type { DailyAvailability } from '../model/daily-availability';
import { reportDuration } from './report-display-format';
@Component({
  selector: 'factory-daily-report-results',
  imports: [DecimalPipe, RouterLink, MatButtonModule, PeriodTrend, DailyReportDetails],
  templateUrl: './daily-report-results.html',
  styleUrl: './daily-report-results.scss',
  styles: ':host { display: contents; }',
})
export class DailyReportResults {
  readonly reports = input.required<DailyAvailability[]>();
  readonly assetId = input('');
  readonly assetName = input('');
  readonly selectedPeriod = input('');
  readonly days = input(7);
  readonly busy = input(false);
  readonly error = input('');
  readonly setup = input<AvailabilitySetupStatus | null>(null);
  readonly setupLoading = input(false);
  readonly canProvision = input(false);
  readonly invalid = input(0);
  readonly selected = output<DailyAvailability>();
  readonly closed = output<void>();
  readonly downtimeRequested = output<DailyAvailability>();
  readonly refreshRequested = output<void>();
  protected readonly duration = reportDuration;
  readonly multipleTimezones = computed(
    () => new Set(this.reports().map((r) => r.timezone)).size > 1,
  );
  readonly hasCoverageIssues = computed(() =>
    this.reports().some(
      (r) => r.coveragePercent === undefined || r.coveragePercent < 100 || r.unknownSeconds > 0,
    ),
  );
}
