import type {
  DateSelectInfo,
  EventClickInfo,
  EventDropInfo,
  EventResizeDoneInfo,
} from '@fullcalendar/angular';
import { MachineCalendarGrid } from './machine-calendar-grid';
import { MachineCalendarEntries } from './machine-calendar-entries';
import { shiftedSchedule, dayScheduleEntry } from '../model/calendar-events.js';
import {
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  DestroyRef,
  viewChild,
  untracked,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { defer, finalize } from 'rxjs';
import { ThingsBoardFactoryApi } from '../../core/api/thingsboard-factory-api.js';
import { OperationNotifications } from '../../shared/ui/operation-snackbar.js';
import { ReplaceCalendarDialog } from './replace-calendar-dialog.js';
import { RemoveCalendarDialog } from './remove-calendar-dialog.js';
import { HolidayDialog, type HolidayPeriod } from './holiday-dialog.js';
import { CalendarEntryDialog, type CalendarEntryData } from './calendar-entry-dialog.js';
import {
  addCalendarDays,
  calendarWithoutSchedule,
  calendarWithHoliday,
  calendarWithReplacement,
  calendarWithPlanEdit,
  calendarRevisionForDate,
  localCalendarDate,
  type ProductionCalendar,
  type CalendarRevision,
  type ProductionShift,
  type CalendarException,
} from '../model/production-calendar.js';
@Component({
  selector: 'factory-machine-calendar',
  imports: [FormsModule, MatButtonModule, MachineCalendarGrid, MachineCalendarEntries],
  templateUrl: './machine-calendar.html',
  styleUrl: './machine-calendar.scss',
})
export class MachineCalendar {
  readonly machineId = input.required<string>();
  readonly calendar = input<ProductionCalendar>();
  readonly saved = output<ProductionCalendar>();
  readonly busy = output<boolean>();
  private readonly api = inject(ThingsBoardFactoryApi);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(OperationNotifications);
  private readonly destroyRef = inject(DestroyRef);
  private directEdit = false;
  private freshDraft = false;
  protected readonly draft = signal<CalendarRevision | null>(null);
  protected readonly holidayDraft = signal<ProductionCalendar | null>(null);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly selectedRevision = signal('');
  protected readonly view = signal<'week' | 'shifts' | 'exceptions'>('week');
  protected readonly week = signal('');
  protected readonly selected = computed(
    () =>
      this.draft() ??
      this.calendar()?.revisions.find((r) => r.id === this.selectedRevision()) ??
      this.calendar()?.revisions.at(-1),
  );
  private previewCalendar(): ProductionCalendar | undefined {
    if (this.holidayDraft()) return this.holidayDraft()!;
    const draft = this.draft();
    if (!draft) return this.calendar();
    const previous = this.calendar()?.revisions ?? [];
    return {
      schemaVersion: 1,
      revisions: [
        ...previous.filter((r) =>
          this.directEdit
            ? r.effectiveFrom !== draft.effectiveFrom
            : r.effectiveFrom < draft.effectiveFrom,
        ),
        draft,
      ].sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom)),
    };
  }
  protected readonly hasSchedule = computed(() => {
    const last = this.calendar()?.revisions.at(-1);
    return !!last && (last.shifts.length > 0 || last.exceptions.some((e) => e.windows.length > 0));
  });
  protected readonly revisionHasSchedule = computed(() => {
    const revision = this.selected();
    return (
      !!revision &&
      (revision.shifts.length > 0 || revision.exceptions.some((e) => e.windows.length > 0))
    );
  });
  protected scheduleLabel(revision: CalendarRevision): string {
    const today = localCalendarDate(revision.timezone);
    const active = calendarRevisionForDate(this.calendar(), today);
    const label =
      active?.id === revision.id
        ? 'Current'
        : revision.effectiveFrom > today
          ? 'Scheduled'
          : 'Previous';
    return `${label} · ${revision.effectiveFrom}`;
  }
  private readonly calendarGrid = viewChild(MachineCalendarGrid);
  protected readonly schedulePreview = computed(() => this.previewCalendar());
  protected selectTime(info: DateSelectInfo): void {
    this.calendarGrid()?.unselect();
    if (info.allDay) {
      this.editDay(info.startStr.slice(0, 10));
      return;
    }
    const date = info.startStr.slice(0, 10);
    const endDate = info.endStr.slice(0, 10);
    const endTime = info.endStr.slice(11, 16);
    if (endDate !== date && !(endDate === addCalendarDays(date, 1) && endTime === '00:00')) {
      this.notifications.warning('Select production hours within one day.');
      return;
    }
    this.editDay(date, [
      { start: info.startStr.slice(11, 16), end: endDate === date ? endTime : '24:00' },
    ]);
  }
  protected editDay(date: string, windows?: CalendarException['windows']): void {
    if (this.dialog.openDialogs.length || !this.ensureDraft(date)) return;
    const calendar = this.previewCalendar();
    const entry = dayScheduleEntry(calendar, date, crypto.randomUUID());
    const existing = this.draft()!.exceptions.find((e) => e.date === date);
    this.editException(existing, windows ? { ...entry, windows } : entry, true);
  }
  protected clickEvent(info: EventClickInfo): void {
    if (this.saving()) return;
    const { shiftId, exceptionId, originDate } = info.event.extendedProps;
    if (!originDate || !this.ensureDraft(originDate)) return;
    const edit = () => {
      const draft = this.draft();
      if (!draft) return;
      if (shiftId) {
        const shift = draft.shifts.find((s) => s.id === shiftId);
        if (shift) this.editShift(shift);
        else this.notifications.warning('This shift is no longer in the latest schedule.');
      } else if (exceptionId) {
        const exception = draft.exceptions.find((e) => e.id === exceptionId);
        if (exception) this.editException(exception);
        else
          this.notifications.warning(
            'This exception is outside the new schedule. Past dates are kept unchanged.',
          );
      }
    };
    if (!shiftId && !exceptionId) return;
    edit();
  }
  protected changeEvent(info: EventDropInfo | EventResizeDoneInfo, moveBreaks: boolean): void {
    const event = info.event;
    const { shiftId, exceptionId, windowIndex, originDate } = event.extendedProps;
    const start = event.startStr,
      end = event.endStr;
    info.revert();
    if (this.saving()) return;
    if (start.slice(0, 10) !== originDate) {
      this.notifications.warning('Change the scheduled weekdays in the period editor.');
      return;
    }
    if (!this.ensureDraft(originDate)) return;
    try {
      if (shiftId) {
        const shift = this.draft()!.shifts.find((s) => s.id === shiftId);
        if (shift)
          this.editShift(shift, shiftedSchedule(shift, originDate, start, end, moveBreaks));
      }
      if (exceptionId) {
        const exception = this.draft()!.exceptions.find((e) => e.id === exceptionId);
        if (exception) {
          if (start.slice(0, 10) !== exception.date)
            throw new Error('Keep exception windows on their original date.');
          const endDate = end.slice(0, 10),
            endTime = end.slice(11, 16);
          if (
            endDate !== exception.date &&
            !(endDate === addCalendarDays(exception.date, 1) && endTime === '00:00')
          )
            throw new Error('Exception windows must fit within one calendar day.');
          this.editException(exception, {
            ...exception,
            windows: exception.windows.map((w, i) =>
              i === windowIndex
                ? {
                    start: start.slice(11, 16),
                    end: endDate === exception.date ? endTime : '24:00',
                  }
                : w,
            ),
          });
        }
      }
    } catch (error) {
      this.notifications.warning(
        error instanceof Error ? error.message : 'Invalid calendar change.',
      );
    }
  }
  constructor() {
    effect(() => {
      const calendar = this.calendar();
      const last = calendar?.revisions.at(-1);
      const timezone = last?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
      const today = localCalendarDate(timezone);
      const active =
        calendar?.revisions.find((r) => r.id === untracked(this.selectedRevision)) ??
        calendarRevisionForDate(calendar, today) ??
        calendar?.revisions[0];
      this.selectedRevision.set(active?.id ?? '');
      untracked(() =>
        this.goToWeek(active && active.effectiveFrom > today ? active.effectiveFrom : today),
      );
    });
  }
  hasUnsavedChanges() {
    return !!this.draft();
  }
  protected goToWeek(date: string) {
    const dow = new Date(`${date}T12:00:00Z`).getUTCDay() || 7;
    this.week.set(addCalendarDays(date, 1 - dow));
    this.calendarGrid()?.goToDate(date);
  }
  protected today() {
    this.goToWeek(localCalendarDate(this.selected()?.timezone ?? 'UTC'));
  }
  private ensureDraft(date: string): boolean {
    if (this.saving()) return false;
    if (this.holidayDraft()) {
      this.notifications.warning('Save or discard the holiday before editing another period.');
      return false;
    }
    const timezone =
      this.calendar()?.revisions.at(-1)?.timezone ??
      Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (date < localCalendarDate(timezone)) {
      this.notifications.warning('Completed days are read-only. Choose today or a future date.');
      return false;
    }
    const draft = this.draft();
    if (draft) {
      const active = calendarRevisionForDate(this.validateDraft(draft), date);
      if (active?.id !== draft.id) {
        this.notifications.warning('Save or discard this edit before changing another schedule.');
        return false;
      }
      return true;
    }
    const source = calendarRevisionForDate(this.calendar(), date);
    this.directEdit = true;
    this.freshDraft = true;
    this.draft.set({
      id: crypto.randomUUID(),
      effectiveFrom: date,
      timezone,
      shifts: structuredClone(source?.shifts ?? []),
      exceptions: structuredClone((source?.exceptions ?? []).filter((e) => e.date >= date)),
    });
    this.error.set('');
    return true;
  }
  protected newRevision() {
    const date = localCalendarDate(
      this.selected()?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
    );
    if (this.ensureDraft(date)) this.editShift();
  }
  protected addHoliday() {
    const previous = this.calendar();
    if (!previous || this.draft() || this.saving()) return;
    const timezone = previous.revisions.at(-1)!.timezone;
    const candidate = (period: HolidayPeriod) =>
      calendarWithHoliday(previous, period.from, period.to, period.name, () => crypto.randomUUID());
    this.dialog
      .open(HolidayDialog, {
        width: '480px',
        maxWidth: 'calc(100vw - 32px)',
        data: { today: localCalendarDate(timezone), timezone, validate: candidate },
      })
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((period: HolidayPeriod | undefined) => {
        if (!period || this.calendar() !== previous || this.draft() || this.saving()) return;
        try {
          const calendar = candidate(period);
          this.holidayDraft.set(calendar);
          this.draft.set(calendarRevisionForDate(calendar, period.from)!);
          this.directEdit = true;
          this.freshDraft = false;
          this.error.set('');
          this.view.set('week');
          this.goToWeek(period.from);
        } catch (e) {
          this.notifications.failure(e instanceof Error ? e.message : 'Could not add holiday.');
        }
      });
  }
  private open(
    kind: CalendarEntryData['kind'],
    value: CalendarEntryData['value'],
    validate: CalendarEntryData['validate'],
    apply: (value: CalendarEntryData['value']) => void,
    remove?: () => void,
    dayEditor = false,
  ) {
    this.dialog
      .open(CalendarEntryDialog, {
        width: '560px',
        maxWidth: 'calc(100vw - 32px)',
        data: {
          kind,
          dayEditor,
          value,
          validate,
          removable: !!remove,
          effectiveFrom: kind === 'revision' ? undefined : this.draft()?.effectiveFrom,
          upcomingCount:
            kind === 'shift'
              ? (this.calendar()?.revisions.filter(
                  (r) => r.effectiveFrom > this.draft()!.effectiveFrom,
                ).length ?? 0)
              : 0,
          minimum:
            kind === 'revision'
              ? localCalendarDate((value as CalendarRevision).timezone)
              : localCalendarDate(this.draft()!.timezone),
        },
      })
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => {
        if (result?.action === 'delete') {
          this.freshDraft = false;
          remove?.();
        } else if (result) {
          this.freshDraft = false;
          apply(result);
        } else if (this.freshDraft) {
          this.draft.set(null);
          this.freshDraft = false;
        }
      });
  }
  protected editShift(shift?: ProductionShift, proposed?: ProductionShift) {
    const draft = this.draft();
    if (!draft || this.saving()) return;
    const value = proposed ??
      shift ?? {
        id: crypto.randomUUID(),
        name: 'Day shift',
        days: [1, 2, 3, 4, 5],
        start: '08:00',
        end: '16:00',
        breaks: [],
      };
    const candidate = (result: CalendarEntryData['value']) => ({
      ...draft,
      shifts: shift
        ? draft.shifts.map((s) => (s.id === shift.id ? (result as ProductionShift) : s))
        : [...draft.shifts, result as ProductionShift],
    });
    this.open(
      'shift',
      value,
      (r) => calendarWithReplacement(this.calendar(), candidate(r)),
      (r) => {
        this.directEdit = false;
        this.draft.set(candidate(r));
      },
      shift ? () => this.removeShift(shift.id) : undefined,
    );
  }
  protected editException(
    exception?: CalendarException,
    proposed?: Partial<CalendarException>,
    dayEditor = false,
  ) {
    const draft = this.draft();
    if (!draft || this.saving()) return;
    const value = exception
      ? { ...exception, ...proposed }
      : {
          id: crypto.randomUUID(),
          date: draft.effectiveFrom,
          reason: 'Shutdown',
          windows: [],
          ...proposed,
        };
    const candidate = (result: CalendarEntryData['value']) => ({
      ...draft,
      exceptions: exception
        ? draft.exceptions.map((e) => (e.id === exception.id ? (result as CalendarException) : e))
        : [...draft.exceptions, result as CalendarException],
    });
    this.open(
      'exception',
      value,
      (r) => this.validateDraft(candidate(r)),
      (r) => this.draft.set(candidate(r)),
      exception ? () => this.removeException(exception.id) : undefined,
      dayEditor,
    );
  }
  protected removeShift(id: string) {
    if (!this.saving()) {
      this.directEdit = false;
      this.draft.update((d) => (d ? { ...d, shifts: d.shifts.filter((s) => s.id !== id) } : d));
    }
  }
  protected removeException(id: string) {
    if (!this.saving())
      this.draft.update((d) =>
        d ? { ...d, exceptions: d.exceptions.filter((s) => s.id !== id) } : d,
      );
  }
  protected discard() {
    if (!this.saving()) {
      this.holidayDraft.set(null);
      this.draft.set(null);
      this.error.set('');
      this.today();
    }
  }
  private validateDraft(draft: CalendarRevision) {
    return this.directEdit
      ? calendarWithPlanEdit(this.calendar(), draft)
      : calendarWithReplacement(this.calendar(), draft);
  }
  protected removeCalendar() {
    const previous = this.calendar();
    if (!previous || this.draft() || this.saving() || !this.hasSchedule()) return;
    const last = previous.revisions.at(-1)!;
    const tomorrow = addCalendarDays(localCalendarDate(last.timezone), 1);
    const minimum =
      last.effectiveFrom >= tomorrow ? addCalendarDays(last.effectiveFrom, 1) : tomorrow;
    this.dialog
      .open(RemoveCalendarDialog, {
        width: '460px',
        maxWidth: 'calc(100vw - 32px)',
        data: { minimum, timezone: last.timezone },
      })
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((date) => {
        if (!date || this.saving() || this.draft() || this.calendar() !== previous) return;
        try {
          const calendar = calendarWithoutSchedule(previous, date, crypto.randomUUID());
          this.persist(calendar, `Calendar removed from ${date}.`, previous);
        } catch (error) {
          this.error.set(error instanceof Error ? error.message : 'Could not remove calendar.');
          this.notifications.failure(this.error());
        }
      });
  }
  protected save() {
    const draft = this.draft();
    if (!draft || this.saving() || !this.machineId()) return;
    let calendar: ProductionCalendar;
    try {
      calendar = this.holidayDraft() ?? this.validateDraft(draft);
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Invalid calendar.');
      return;
    }
    const expected = this.calendar();
    const replaced =
      this.calendar()?.revisions.filter((r) => r.effectiveFrom >= draft.effectiveFrom) ?? [];
    const startsToday = draft.effectiveFrom === localCalendarDate(draft.timezone);
    if ((!this.directEdit && replaced.length) || (startsToday && this.calendar())) {
      this.dialog
        .open(ReplaceCalendarDialog, {
          width: '460px',
          maxWidth: 'calc(100vw - 32px)',
          data: {
            date: draft.effectiveFrom,
            count: this.directEdit ? 0 : replaced.length,
            startsToday,
          },
        })
        .afterClosed()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((confirmed) => {
          if (confirmed && this.draft() === draft && !this.saving())
            this.persist(calendar, 'Calendar saved.', expected);
        });
    } else this.persist(calendar, 'Calendar saved.', expected);
  }
  private persist(calendar: ProductionCalendar, message: string, expected = this.calendar()) {
    this.saving.set(true);
    this.busy.emit(true);
    this.error.set('');
    defer(() => this.api.saveProductionCalendar(this.machineId(), calendar, expected))
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.saving.set(false);
          this.busy.emit(false);
        }),
      )
      .subscribe({
        next: (saved) => {
          this.saved.emit(saved);
          const changed = this.draft()?.id ?? saved.revisions.at(-1)!.id;
          this.selectedRevision.set(changed);
          this.draft.set(null);
          this.holidayDraft.set(null);
          this.goToWeek(saved.revisions.find((r) => r.id === changed)!.effectiveFrom);
          this.notifications.success(message);
        },
        error: (e) => {
          this.error.set(e?.error?.message ?? e?.message ?? 'Could not save calendar.');
          this.notifications.failure(this.error());
        },
      });
  }
}
