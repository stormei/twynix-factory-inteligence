import { Component, input, output } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { EquipmentIdentityEditor } from './equipment-identity-editor';
import type { AssetDetailsForm } from './asset-details-form';
import { EQUIPMENT_TYPES } from '../model/factory-model';
import { ASSET_STARTERS, type MonitoringPurpose } from '../model/monitoring-profile';

/** Renders the shared identity draft; persistence and native authorization stay with the editor. */
@Component({
  selector: 'factory-asset-details-section',
  imports: [ReactiveFormsModule, MatInputModule, MatButtonModule, EquipmentIdentityEditor],
  templateUrl: './asset-details-section.html',
  styleUrl: './asset-details-section.scss',
})
export class AssetDetailsSection {
  readonly form = input.required<AssetDetailsForm>();
  readonly machineId = input('');
  readonly starter = input('general');
  readonly monitoringPurpose = input<MonitoringPurpose>('measurements');
  readonly machineFeaturesConfigured = input(false);
  readonly locationLabel = input('');
  readonly canMove = input(false);
  readonly saving = input(false);
  readonly starterChange = output<string>();
  readonly purposeChange = output<MonitoringPurpose>();
  readonly moveRequested = output<void>();
  readonly equipmentTypes = EQUIPMENT_TYPES;
  readonly starterTemplates = ASSET_STARTERS;
  chooseStarter(event: Event): void {
    const id = (event.target as HTMLSelectElement).value;
    if (ASSET_STARTERS.some((item) => item.id === id)) this.starterChange.emit(id);
  }
  choosePurpose(event: Event): void {
    const purpose = (event.target as HTMLSelectElement).value;
    if (purpose === 'measurements' || purpose === 'machine') this.purposeChange.emit(purpose);
  }
}
