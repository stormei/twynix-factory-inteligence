import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { CameraViewer } from '../../shared/camera/camera-viewer';
import type { MachineCamera } from '../model/factory-model';

@Component({
  selector: 'factory-asset-cameras-section',
  imports: [MatButtonModule, CameraViewer],
  templateUrl: './asset-cameras-section.html',
  styleUrl: './asset-cameras-section.scss',
})
export class AssetCamerasSection {
  readonly cameras = input<readonly MachineCamera[]>([]);
  readonly selectedCamera = input<MachineCamera | null>(null);
  readonly usedCameraIds = input<ReadonlySet<string>>(new Set());
  readonly active = input(false);
  readonly saving = input(false);
  readonly dirty = input(false);
  readonly error = input('');
  readonly configure = output<MachineCamera | undefined>();
  readonly selected = output<MachineCamera>();
  readonly remove = output<string>();
  readonly save = output<void>();
  readonly discard = output<void>();
}
