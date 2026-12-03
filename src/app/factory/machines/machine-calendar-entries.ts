import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import type {
  CalendarRevision,
  ProductionShift,
  CalendarException,
} from '../model/production-calendar';

/** Saved/draft schedule lists. Emits user intent; never edits a revision or saves data. */
@Component({
  selector: 'factory-machine-calendar-entries',
  imports: [MatButtonModule],
  templateUrl: './machine-calendar-entries.html',
  styleUrl: './machine-calendar-entries.scss',
})
export class MachineCalendarEntries {
  readonly revision = input.required<CalendarRevision>();
  readonly kind = input<'shifts' | 'exceptions'>('shifts');
  readonly editable = input(false);
  readonly saving = input(false);
  readonly shiftAdded = output<void>();
  readonly shiftEdited = output<ProductionShift>();
  readonly shiftRemoved = output<string>();
  readonly exceptionAdded = output<void>();
  readonly exceptionEdited = output<CalendarException>();
  readonly exceptionRemoved = output<string>();
  private readonly days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  protected weekdays(shift: ProductionShift): string {
    return shift.days.map((day) => this.days[day - 1]).join(', ');
  }
}
