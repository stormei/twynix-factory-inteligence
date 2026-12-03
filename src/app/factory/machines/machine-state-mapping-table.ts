import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MACHINE_STATES, type TelemetryDataType } from '../model/factory-model';
import type { MachineStateMapRow } from '../model/machine-state-calculation';

export interface StateMappingRowEdit {
  index: number;
  event: Event;
}

/** Presentation only: mapping drafts, native testing and saving stay in their existing owners. */
@Component({
  selector: 'factory-machine-state-mapping-table',
  imports: [MatButtonModule],
  templateUrl: './machine-state-mapping-table.html',
  styleUrl: './machine-state-mapping-table.scss',
})
export class MachineStateMappingTable {
  readonly rows = input.required<MachineStateMapRow[]>();
  readonly sourceKey = input('');
  readonly dataType = input<TelemetryDataType | null>(null);
  protected readonly machineStates = MACHINE_STATES;

  readonly rawChanged = output<StateMappingRowEdit>();
  readonly stateChanged = output<StateMappingRowEdit>();
  readonly added = output<void>();
  readonly removed = output<number>();
  readonly cleared = output<void>();
}
