import { Component, computed, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { PickerSearch } from '../../shared/ui/picker-search';

export interface ReportAssetPickerData {
  assets: { id: string; name?: string; label?: string }[];
  selectedIds: string[];
  multiple?: boolean;
}

/** Presentation-only picker. The caller supplies and revalidates its already-authorized scope. */
@Component({
  selector: 'factory-report-asset-picker',
  imports: [MatDialogModule, MatButtonModule, PickerSearch],
  template: `
    <header>
      <h2 mat-dialog-title>{{ data.multiple ? 'Compare assets' : 'Select report asset' }}</h2>
      <button mat-icon-button mat-dialog-close aria-label="Close asset selector" type="button">
        <i class="fa-solid fa-xmark" aria-hidden="true"></i>
      </button>
    </header>
    <mat-dialog-content>
      <twx-picker-search
        label="Search report assets"
        placeholder="Search assets"
        [value]="query()"
        (valueChange)="query.set($event)"
        (submitted)="selectSingleMatch()"
      />
      @if (data.multiple) {
        <div class="selection-actions">
          <span role="status">{{ selected().length }} / 20 selected</span>
          <button
            mat-button
            (click)="selectMatches()"
            [disabled]="!matches().length || selected().length >= 20"
          >
            {{ query().trim() ? 'Select matches' : 'Select up to 20' }}
          </button>
          <button mat-button (click)="selected.set([])" [disabled]="!selected().length">
            Clear
          </button>
        </div>
      }
      <div class="assets" aria-label="Report assets">
        @for (asset of matches(); track asset.id) {
          @if (data.multiple) {
            <label class="asset-row" [class.current]="selected().includes(asset.id)">
              <input
                type="checkbox"
                [checked]="selected().includes(asset.id)"
                [disabled]="selected().length >= 20 && !selected().includes(asset.id)"
                (change)="toggle(asset.id, $any($event.target).checked)"
              />
              <span
                ><strong>{{ asset.label || asset.name || asset.id }}</strong>
                @if (asset.label && asset.label !== asset.name) {
                  <small>{{ asset.name }}</small>
                }
              </span>
            </label>
          } @else {
            <button
              type="button"
              class="asset-row"
              [class.current]="selected().includes(asset.id)"
              [attr.aria-current]="selected().includes(asset.id) ? 'true' : null"
              (click)="ref.close([asset.id])"
            >
              <span
                ><strong>{{ asset.label || asset.name || asset.id }}</strong>
                @if (asset.label && asset.label !== asset.name) {
                  <small>{{ asset.name }}</small>
                }
              </span>
              @if (selected().includes(asset.id)) {
                <i class="fa-solid fa-check" aria-label="Selected asset"></i>
              }
            </button>
          }
        } @empty {
          <div class="empty" role="status">
            {{ query().trim() ? 'No matching assets' : 'No assets in this scope' }}
          </div>
        }
      </div>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancel</button>
      @if (data.multiple) {
        <button mat-flat-button (click)="ref.close(selected())" [disabled]="!selected().length">
          Apply selection
        </button>
      }
    </mat-dialog-actions>
  `,
  styles: `
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-right: 12px;
    }
    mat-dialog-content {
      min-height: 220px;
    }
    .assets {
      display: grid;
      gap: 3px;
      margin-top: 12px;
    }
    .asset-row {
      display: flex;
      align-items: center;
      gap: 12px;
      width: 100%;
      min-height: 48px;
      padding: 10px 12px;
      box-sizing: border-box;
      border: 1px solid transparent;
      border-radius: var(--tx-radius-sm);
      text-align: left;
      background: transparent;
      color: var(--tx-text-default);
      font: inherit;
      font-size: 13px;
      cursor: pointer;
    }
    .asset-row:hover {
      background: var(--tx-surface-2);
    }
    .asset-row.current {
      background: var(--tx-surface-selected);
    }
    .asset-row:focus-visible,
    .asset-row:focus-within {
      outline: 2px solid var(--tx-border-focus);
      outline-offset: -2px;
    }
    .asset-row span {
      flex: 1;
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .asset-row strong {
      font-weight: 500;
    }
    small {
      display: block;
      color: var(--tx-text-muted);
      font-size: 11px;
      margin-top: 3px;
    }
    input[type='checkbox'] {
      accent-color: var(--tx-color-primary);
      width: 17px;
      height: 17px;
      flex: none;
    }
    .selection-actions {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 4px;
      padding-top: 8px;
    }
    .selection-actions span {
      font-size: 12px;
      color: var(--tx-text-muted);
      margin-right: auto;
    }
    .empty {
      padding: 30px 10px;
      text-align: center;
      color: var(--tx-text-muted);
      font-size: 13px;
    }
  `,
})
export class ReportAssetPicker {
  readonly data = inject<ReportAssetPickerData>(MAT_DIALOG_DATA);
  readonly ref = inject(MatDialogRef<ReportAssetPicker, string[]>);
  readonly query = signal('');
  readonly selected = signal(
    this.data.selectedIds
      .filter((id) => this.data.assets.some((a) => a.id === id))
      .slice(0, this.data.multiple ? 20 : 1),
  );
  readonly matches = computed(() => {
    const q = this.query().trim().toLocaleLowerCase();
    return this.data.assets.filter((a) =>
      `${a.label || ''} ${a.name || ''}`.toLocaleLowerCase().includes(q),
    );
  });
  toggle(id: string, checked: boolean) {
    this.selected.update((ids) =>
      checked
        ? ids.includes(id) || ids.length >= 20
          ? ids
          : [...ids, id]
        : ids.filter((value) => value !== id),
    );
  }
  selectMatches() {
    this.selected.set(
      [...new Set([...this.selected(), ...this.matches().map((a) => a.id)])].slice(0, 20),
    );
  }
  selectSingleMatch() {
    if (!this.data.multiple && this.matches().length === 1) this.ref.close([this.matches()[0]!.id]);
  }
}
