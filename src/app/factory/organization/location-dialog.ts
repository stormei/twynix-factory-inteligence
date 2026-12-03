import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { EquipmentHierarchyApi } from '../../core/api/equipment-hierarchy';
import {
  AREA_PURPOSES,
  descendants,
  locationPath,
  type EquipmentHierarchy,
  type HierarchyAsset,
  type AreaPurpose,
} from '../model/equipment-hierarchy';
@Component({
  selector: 'factory-location-dialog',
  imports: [
    FormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  template: ` <h2 mat-dialog-title>
      {{
        data.child ? 'Move ' + data.child.name : data.type === 'FACTORY' ? 'New site' : 'New area'
      }}
    </h2>
    <mat-dialog-content>
      @if (!data.child && data.type === 'FACTORY') {
        <p class="location-context">Top-level location</p>
      }
      @if (!data.child) {
        <mat-form-field
          ><mat-label>Name</mat-label
          ><input matInput [(ngModel)]="name" maxlength="128" [disabled]="busy()"
        /></mat-form-field>
      }
      @if (data.child || data.type === 'AREA') {
        <mat-form-field
          ><mat-label>Parent site or area</mat-label
          ><mat-select [(ngModel)]="parent" [disabled]="busy()">
            @for (a of locations; track a.id) {
              <mat-option [value]="a.id">{{ path(a.id) }}</mat-option>
            }
          </mat-select></mat-form-field
        >
      }
      @if (!data.child && data.type === 'AREA') {
        <mat-form-field
          ><mat-label>Purpose</mat-label
          ><mat-select [(ngModel)]="purpose" [disabled]="busy()">
            @for (p of purposes; track p) {
              <mat-option [value]="p">{{ p }}</mat-option>
            }
          </mat-select></mat-form-field
        >
      }
      @if (error()) {
        <p role="alert">{{ error() }}</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end"
      ><button mat-button [disabled]="busy()" (click)="ref.close()">Cancel</button>
      <button
        mat-flat-button
        [disabled]="
          busy() ||
          (!data.child && !name.trim()) ||
          ((data.child || data.type === 'AREA') && !parent)
        "
        (click)="save()"
      >
        {{ busy() ? 'Saving…' : data.child ? 'Move' : 'Create' }}
      </button>
    </mat-dialog-actions>`,
  styles: `
    mat-form-field {
      display: block;
      width: 100%;
    }
    p {
      color: var(--tx-color-danger);
    }
    .location-context {
      color: var(--tx-text-muted);
      margin-top: 0;
    }
  `,
})
export class LocationDialog {
  readonly data = inject<{
    hierarchy: EquipmentHierarchy;
    type?: 'FACTORY' | 'AREA';
    parent?: string;
    child?: HierarchyAsset;
  }>(MAT_DIALOG_DATA);
  readonly ref = inject(MatDialogRef<LocationDialog>);
  private readonly api = inject(EquipmentHierarchyApi);
  name = '';
  parent = !this.data.child && this.data.type === 'FACTORY' ? '' : this.data.parent || '';
  purpose: AreaPurpose = 'Production';
  readonly purposes = AREA_PURPOSES;
  readonly busy = signal(false);
  readonly error = signal('');
  readonly locations = this.data.hierarchy.assets
    .filter(
      (a) =>
        a.type !== 'MACHINE' &&
        (!this.data.child || !descendants(this.data.hierarchy, this.data.child.id).has(a.id)),
    )
    .sort((a, b) => this.path(a.id).localeCompare(this.path(b.id)));
  path(id: string): string {
    return locationPath(this.data.hierarchy, id);
  }
  async save() {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.ref.disableClose = true;
    try {
      if (this.data.child) await this.api.move(this.data.child.id, this.parent);
      else await this.api.create(this.name, this.data.type || 'AREA', this.parent, this.purpose);
      this.ref.close(true);
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Could not save the location.');
    } finally {
      this.busy.set(false);
      this.ref.disableClose = false;
    }
  }
}
