import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import type {
  CalendarException,
  CalendarRevision,
  ProductionShift,
} from '../model/production-calendar.js';
export interface CalendarEntryData {
  kind: 'shift' | 'exception' | 'revision';
  value: ProductionShift | CalendarException | Pick<CalendarRevision, 'effectiveFrom' | 'timezone'>;
  validate: (value: CalendarEntryData['value']) => void;
  removable?: boolean;
  minimum?: string;
  upcomingCount?: number;
  effectiveFrom?: string;
  dayEditor?: boolean;
}
@Component({
  selector: 'factory-calendar-entry-dialog',
  imports: [FormsModule, MatDialogModule, MatButtonModule],
  template: ` <h2 mat-dialog-title>
      {{
        data.kind === 'shift'
          ? 'Weekly production shift'
          : data.kind === 'exception'
            ? 'Day schedule'
            : 'Edit schedule'
      }}
    </h2>
    <mat-dialog-content>
      @if (deleting) {
        <p>Delete {{ data.kind === 'shift' ? shift.name : exception.reason }}?</p>
        <p class="hint">
          {{
            data.kind === 'shift'
              ? 'Removes this recurring shift on all selected weekdays.'
              : 'Removes this date override; the weekly schedule applies instead.'
          }}
          Changes apply after saving the calendar.
        </p>
      } @else {
        @if (data.kind === 'exception') {
          <p class="hint">Changes apply only to {{ exception.date }}.</p>
        } @else if (data.effectiveFrom) {
          <p class="hint">
            Changes apply from {{ data.effectiveFrom
            }}{{ data.kind === 'shift' ? ' and repeat every selected weekday.' : '.' }}
          </p>
        }
        @if (data.kind === 'shift' && data.upcomingCount) {
          <p class="hint">
            Saving this weekly pattern replaces {{ data.upcomingCount }} upcoming schedule(s).
          </p>
        }
        @if (data.kind === 'revision') {
          <label class="twx-field"
            ><span>Effective from</span
            ><input
              class="twx-input"
              type="date"
              [min]="data.minimum"
              [(ngModel)]="revision.effectiveFrom"
          /></label>
          <label class="twx-field"
            ><span>Timezone</span
            ><input
              class="twx-input"
              list="calendar-timezones"
              [(ngModel)]="revision.timezone" /><datalist id="calendar-timezones">
              @for (zone of zones; track zone) {
                <option [value]="zone"></option>
              }</datalist
          ></label>
        } @else {
          @if (data.kind === 'shift') {
            <label class="twx-field"
              ><span>Shift name</span
              ><input class="twx-input" maxlength="128" [(ngModel)]="shift.name"
            /></label>
            <fieldset>
              <legend>Start days</legend>
              <div class="days">
                @for (day of days; track $index) {
                  <label
                    ><input
                      type="checkbox"
                      [checked]="shift.days.includes($index + 1)"
                      (change)="toggleDay($index + 1)"
                    />{{ day }}</label
                  >
                }
              </div>
            </fieldset>
            <div class="times">
              <label class="twx-field"
                ><span>Start</span
                ><input class="twx-input" type="time" [(ngModel)]="shift.start" /></label
              ><label class="twx-field"
                ><span>End</span><input class="twx-input" type="time" [(ngModel)]="shift.end"
              /></label>
            </div>
            @if (shift.end < shift.start) {
              <p class="hint">Ends the following day.</p>
            }
            <div class="section-title">
              <strong>Excluded breaks</strong
              ><button
                mat-button
                type="button"
                (click)="shift.breaks.push({ start: '12:00', end: '12:30' })"
                [disabled]="shift.breaks.length >= 8"
              >
                Add break
              </button>
            </div>
            @for (window of shift.breaks; track $index) {
              <div class="times">
                <label class="twx-field"
                  ><span>Start</span
                  ><input class="twx-input" type="time" [(ngModel)]="window.start" /></label
                ><label class="twx-field"
                  ><span>End</span
                  ><input class="twx-input" type="time" [(ngModel)]="window.end" /></label
                ><button
                  mat-icon-button
                  type="button"
                  aria-label="Remove break"
                  (click)="shift.breaks.splice($index, 1)"
                >
                  <i class="fa-solid fa-xmark"></i>
                </button>
              </div>
            }
          } @else {
            <label class="twx-field"
              ><span>Date</span
              ><input
                class="twx-input"
                type="date"
                [min]="data.minimum"
                [readOnly]="!!data.dayEditor"
                [(ngModel)]="exception.date"
            /></label>
            <label class="twx-field"
              ><span>Name / reason</span
              ><input class="twx-input" maxlength="128" [(ngModel)]="exception.reason"
            /></label>
            <label class="twx-field"
              ><span>Production on this date</span
              ><select
                class="twx-input"
                [ngModel]="exception.windows.length ? 'replacement' : 'closed'"
                (ngModelChange)="
                  exception.windows = $event === 'closed' ? [] : [{ start: '08:00', end: '16:00' }]
                "
              >
                <option value="closed">No production / holiday</option>
                <option value="replacement">Custom production hours</option>
              </select></label
            >
            @if (exception.windows.length) {
              <p class="hint">
                Replaces the entire local day, including overnight carryover. Use 24:00 for
                midnight.
              </p>
            }
            @for (window of exception.windows; track $index) {
              <div class="times">
                <label class="twx-field"
                  ><span>Start</span
                  ><input class="twx-input" placeholder="08:00" [(ngModel)]="window.start" /></label
                ><label class="twx-field"
                  ><span>End</span
                  ><input class="twx-input" placeholder="16:00" [(ngModel)]="window.end" /></label
                ><button
                  mat-icon-button
                  type="button"
                  aria-label="Remove production window"
                  (click)="exception.windows.splice($index, 1)"
                >
                  <i class="fa-solid fa-xmark"></i>
                </button>
              </div>
            }
            @if (exception.windows.length) {
              <button
                mat-button
                type="button"
                [disabled]="exception.windows.length >= 8"
                (click)="exception.windows.push({ start: '16:00', end: '20:00' })"
              >
                Add window
              </button>
            }
          }
        }
        @if (error) {
          <p class="error" role="alert">{{ error }}</p>
        }
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      @if (deleting) {
        <button mat-button type="button" (click)="deleting = false">Keep period</button>
        <button mat-flat-button type="button" (click)="remove()">Delete period</button>
      } @else {
        @if (data.removable) {
          <button mat-button class="delete-action" type="button" (click)="deleting = true">
            {{ data.kind === 'exception' ? 'Use weekly schedule' : 'Delete period' }}
          </button>
        }
        <button mat-button type="button" mat-dialog-close>Cancel</button>
        <button mat-flat-button type="button" (click)="confirm()">
          {{ data.kind === 'revision' ? 'Start editing' : 'Apply changes' }}
        </button>
      }
    </mat-dialog-actions>`,
  styles: `
    .delete-action {
      margin-right: auto;
      color: var(--tx-text-danger);
    }
    mat-dialog-content {
      display: grid;
      gap: 16px;
      min-width: 0;
    }
    .times {
      display: flex;
      align-items: end;
      gap: 12px;
    }
    .times label {
      flex: 1;
      min-width: 0;
    }
    fieldset {
      border: 0;
      padding: 0;
      margin: 0;
    }
    legend {
      font-size: 12px;
      margin-bottom: 8px;
      color: var(--tx-text-muted);
    }
    .days {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
    }
    .days label {
      font-size: 13px;
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .section-title {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .hint {
      font-size: 12px;
      color: var(--tx-text-muted);
      margin: 0;
    }
    .error {
      color: var(--tx-text-danger);
      font-size: 13px;
      margin: 0;
    }
  `,
})
export class CalendarEntryDialog {
  protected readonly data = inject<CalendarEntryData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<CalendarEntryDialog>);
  protected readonly value = structuredClone(this.data.value);
  protected get shift() {
    return this.value as ProductionShift;
  }
  protected get exception() {
    return this.value as CalendarException;
  }
  protected get revision() {
    return this.value as Pick<CalendarRevision, 'effectiveFrom' | 'timezone'>;
  }
  protected readonly days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  protected readonly zones = [
    'Europe/Oslo',
    'Europe/London',
    'Europe/Berlin',
    'UTC',
    'America/New_York',
    'America/Chicago',
    'Asia/Shanghai',
    'Asia/Tokyo',
  ];
  protected error = '';
  protected deleting = false;
  protected remove() {
    if (this.data.removable) this.ref.close({ action: 'delete' });
  }
  protected toggleDay(day: number) {
    this.shift.days = this.shift.days.includes(day)
      ? this.shift.days.filter((d) => d !== day)
      : [...this.shift.days, day].sort();
  }
  protected confirm() {
    try {
      this.data.validate(this.value);
      this.ref.close(this.value);
    } catch (e) {
      this.error = e instanceof Error ? e.message : 'Check the calendar entry.';
    }
  }
}
