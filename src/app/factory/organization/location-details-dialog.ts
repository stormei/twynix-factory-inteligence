import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { EquipmentHierarchyApi, type LocationDetails } from '../../core/api/equipment-hierarchy';
import { AREA_PURPOSES, type AreaPurpose } from '../model/equipment-hierarchy';

@Component({
  selector: 'factory-location-details-dialog',
  imports: [
    FormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ data.type === 'FACTORY' ? 'Edit site' : 'Edit area' }}</h2>
    <mat-dialog-content>
      @if (loading()) {
        <p role="status">Loading location…</p>
      }
      @if (baseline()) {
        <mat-form-field>
          <mat-label>Display name</mat-label>
          <input matInput [(ngModel)]="name" required maxlength="128" [disabled]="saving()" />
        </mat-form-field>
        @if (baseline()?.asset?.type === 'AREA') {
          <mat-form-field>
            <mat-label>Purpose</mat-label>
            <mat-select [(ngModel)]="purpose" [disabled]="saving()">
              @for (option of purposes; track option) {
                <mat-option [value]="option">{{ option }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
        }
      }
      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
        @if (!baseline()) {
          <button mat-button (click)="load()" [disabled]="loading()">Retry</button>
        }
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button (click)="ref.close()" [disabled]="saving()">Cancel</button>
      <button
        mat-flat-button
        (click)="save()"
        [disabled]="loading() || saving() || !changed() || !name.trim()"
      >
        {{ saving() ? 'Saving…' : 'Save changes' }}
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    mat-form-field {
      display: block;
      width: 100%;
    }
    .error {
      color: var(--tx-text-danger);
    }
  `,
})
export class LocationDetailsDialog {
  readonly data = inject<{ id: string; type: 'FACTORY' | 'AREA' }>(MAT_DIALOG_DATA);
  readonly ref = inject(MatDialogRef<LocationDetailsDialog>);
  private readonly api = inject(EquipmentHierarchyApi);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  readonly baseline = signal<LocationDetails | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly purposes = AREA_PURPOSES;
  name = '';
  purpose: AreaPurpose = 'Production';
  private destroyed = false;
  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
    });
    void this.load();
  }
  async load() {
    if (this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    try {
      const details = await this.api.locationDetails(this.data.id);
      if (this.destroyed) return;
      this.baseline.set(details);
      this.name = details.asset.label || details.asset.name;
      this.purpose = (details.profile?.['purpose'] as AreaPurpose) ?? 'Production';
      afterNextRender(
        () => {
          if (!this.destroyed) this.host.nativeElement.querySelector('input')?.focus();
        },
        { injector: this.injector },
      );
    } catch (error) {
      if (!this.destroyed)
        this.error.set(error instanceof Error ? error.message : 'Location could not be loaded.');
    } finally {
      if (!this.destroyed) this.loading.set(false);
    }
  }
  changed(): boolean {
    const before = this.baseline();
    return (
      !!before &&
      (this.name.trim() !== (before.asset.label || before.asset.name) ||
        (before.asset.type === 'AREA' &&
          this.purpose !== (before.profile?.['purpose'] ?? 'Production')))
    );
  }
  async save() {
    const before = this.baseline();
    if (!before || this.saving() || !this.changed() || !this.name.trim()) return;
    this.saving.set(true);
    this.error.set('');
    this.ref.disableClose = true;
    try {
      await this.api.updateLocation(before, this.name, this.purpose);
      if (!this.destroyed) this.ref.close(true);
    } catch (error) {
      if (!this.destroyed)
        this.error.set(error instanceof Error ? error.message : 'Could not save location.');
    } finally {
      if (!this.destroyed) {
        this.saving.set(false);
        this.ref.disableClose = false;
      }
    }
  }
}
