import { Component, input, model, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import type { MachineOverviewValue } from '../../core/realtime/thingsboard-entity-data';
import type { AlarmListSort } from '../model/machine-alarms';

/** Filter drafts only. The coordinator applies native queries and owns access and URL state. */
@Component({
  selector: 'factory-alarm-filters',
  imports: [FormsModule, MatButtonModule],
  templateUrl: './alarm-filters.html',
  styleUrl: './operations.scss',
  styles: ':host { display: contents; }',
})
export class AlarmFilters {
  readonly embedded = input.required<boolean>();
  readonly selectedId = input.required<string>();
  readonly machines = input.required<MachineOverviewValue[]>();
  readonly scopeError = input.required<string>();
  readonly loading = input.required<boolean>();
  readonly directoryLoading = input.required<boolean>();
  readonly appliedSearch = input.required<string>();
  readonly status = model.required<string>();
  readonly search = model.required<string>();
  readonly sort = model.required<AlarmListSort>();
  readonly applied = output<void>();
  readonly searchCleared = output<void>();
  readonly assetChanged = output<string>();
}
