import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { CameraApi, type CameraAsset } from '../../core/api/camera-api.js';
import type { MachineCamera } from '../model/factory-model.js';
import { parseMachineCameras } from '../model/machine-cameras.js';

@Component({
  selector: 'factory-machine-camera-dialog',
  imports: [ReactiveFormsModule, MatButtonModule, MatDialogModule],
  styleUrl: './machine-editor-dialog.scss',
  template: `<form [formGroup]="form" (ngSubmit)="submit()" novalidate>
    <header class="dialog-heading">
      <h2 mat-dialog-title>{{ data.camera ? 'Configure camera' : 'Add camera' }}</h2>
      <button type="button" mat-dialog-close class="close-dialog" aria-label="Close dialog">
        <i class="fa-solid fa-xmark" aria-hidden="true"></i>
      </button>
    </header>
    <mat-dialog-content>
      <label class="twx-field"
        ><span>Camera source</span
        ><select class="twx-select" formControlName="cameraAssetId" (change)="sourceChanged()">
          <option value="" disabled>Select camera</option>
          @if (data.camera && !hasSource(data.camera.cameraAssetId)) {
            <option [value]="data.camera.cameraAssetId">Saved camera</option>
          }
          @for (camera of cameras(); track camera.id) {
            <option [value]="camera.id">
              {{ camera.label || camera.name }}{{ camera.location ? ' · ' + camera.location : '' }}
            </option>
          }
        </select></label
      >
      @if (loading()) {
        <p>Loading cameras…</p>
      }
      @if (loadError()) {
        <p role="status">
          {{ loadError() }} <button type="button" mat-button (click)="load()">Retry</button>
        </p>
      }
      @if (!loading() && !loadError() && !cameras().length) {
        <p>No available cameras in Twynix.</p>
      }
      <div class="measurement-settings">
        <label class="twx-field"
          ><span>Name</span><input class="twx-input" formControlName="name" maxlength="128"
        /></label>
        <label class="twx-field"
          ><span>Refresh</span
          ><select class="twx-select" formControlName="refreshIntervalMs">
            <option [ngValue]="0">Manual</option>
            <option [ngValue]="1000">1 second</option>
            <option [ngValue]="2000">2 seconds</option>
            <option [ngValue]="5000">5 seconds</option>
            <option [ngValue]="10000">10 seconds</option>
            <option [ngValue]="30000">30 seconds</option>
          </select></label
        >
        <label class="twx-field"
          ><span>Image fit</span
          ><select class="twx-select" formControlName="fit">
            <option value="contain">Full image</option>
            <option value="cover">Fill frame</option>
          </select></label
        >
      </div>
      @if (error()) {
        <p class="field-error" role="alert">{{ error() }}</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end"
      ><button mat-button type="button" mat-dialog-close>Cancel</button
      ><button mat-flat-button type="submit">
        {{ data.camera ? 'Apply' : 'Add camera' }}
      </button></mat-dialog-actions
    >
  </form>`,
})
export class MachineCameraDialog {
  readonly data = inject<{ camera?: MachineCamera; existing: MachineCamera[] }>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<MachineCameraDialog, MachineCamera>);
  private readonly api = inject(CameraApi);
  private readonly destroyRef = inject(DestroyRef);
  readonly cameras = signal<CameraAsset[]>([]);
  readonly loading = signal(false);
  readonly loadError = signal('');
  readonly error = signal('');
  readonly form = new FormGroup({
    name: new FormControl(this.data.camera?.name ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(128)],
    }),
    cameraAssetId: new FormControl(this.data.camera?.cameraAssetId ?? '', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    refreshIntervalMs: new FormControl(this.data.camera?.refreshIntervalMs ?? 5000, {
      nonNullable: true,
    }),
    fit: new FormControl<'contain' | 'cover'>(this.data.camera?.fit ?? 'contain', {
      nonNullable: true,
    }),
  });
  constructor() {
    this.load();
  }
  hasSource(id: string) {
    return this.cameras().some((c) => c.id === id);
  }
  load() {
    if (this.loading()) return;
    this.loading.set(true);
    this.loadError.set('');
    this.api
      .list()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.cameras.set(
            result.cameras.filter(
              (c) =>
                !this.data.existing.some(
                  (e) => e.id !== this.data.camera?.id && e.cameraAssetId === c.id,
                ),
            ),
          );
          this.loading.set(false);
          if (result.limited) this.loadError.set('Showing the first 1,000 cameras.');
        },
        error: () => {
          this.loading.set(false);
          this.loadError.set('Could not load cameras from Twynix.');
        },
      });
  }
  sourceChanged() {
    const camera = this.cameras().find((c) => c.id === this.form.controls.cameraAssetId.value);
    if (camera && !this.form.controls.name.dirty)
      this.form.controls.name.setValue(camera.label || camera.name);
  }
  submit() {
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.error.set('Choose a camera source and enter a name.');
      return;
    }
    const value = this.form.getRawValue();
    if (
      !this.hasSource(value.cameraAssetId) &&
      value.cameraAssetId !== this.data.camera?.cameraAssetId
    ) {
      this.error.set('Choose an available camera source.');
      return;
    }
    const camera: MachineCamera = {
      ...value,
      name: value.name.trim(),
      id: this.data.camera?.id ?? `camera-${crypto.randomUUID()}`,
    };
    try {
      parseMachineCameras({
        cameras: [...this.data.existing.filter((c) => c.id !== camera.id), camera],
      });
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Invalid camera.');
      return;
    }
    this.ref.close(camera);
  }
}
