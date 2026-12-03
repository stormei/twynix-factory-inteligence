import { Component, forwardRef, input } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
  FullCalendarModule,
  FullCalendarComponent,
  type CalendarOptions,
} from '@fullcalendar/angular';
import { MatDialog } from '@angular/material/dialog';
import { Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MachineCalendarGrid } from './machine-calendar-grid';
import { MachineCalendar } from './machine-calendar';
import { CalendarEntryDialog } from './calendar-entry-dialog';
import { HolidayDialog } from './holiday-dialog';
import { ThingsBoardFactoryApi } from '../../core/api/thingsboard-factory-api';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
import {
  addCalendarDays,
  localCalendarDate,
  type ProductionCalendar,
  type ProductionShift,
} from '../model/production-calendar';

@Component({
  selector: 'full-calendar',
  template: '',
  providers: [{ provide: FullCalendarComponent, useExisting: forwardRef(() => CalendarGridStub) }],
})
class CalendarGridStub {
  readonly options = input<CalendarOptions>();
  readonly gotoDate = vi.fn();
  readonly unselect = vi.fn();
  getApi() {
    return { gotoDate: this.gotoDate, unselect: this.unselect };
  }
}
const today = localCalendarDate('Europe/Oslo');
const tomorrow = addCalendarDays(today, 1);
const shift: ProductionShift = {
  id: 'day',
  name: 'Day shift',
  days: [1, 2, 3, 4, 5, 6, 7],
  start: '08:00',
  end: '16:00',
  breaks: [{ start: '12:00', end: '12:30' }],
};
const calendar: ProductionCalendar = {
  schemaVersion: 1,
  revisions: [
    {
      id: 'current',
      effectiveFrom: addCalendarDays(today, -7),
      timezone: 'Europe/Oslo',
      shifts: [shift],
      exceptions: [],
    },
  ],
};

describe('production calendar editor regression', () => {
  const save = vi.fn();
  const dialog = vi.fn();
  const notices = { success: vi.fn(), warning: vi.fn(), failure: vi.fn() };
  let entryResult: unknown;
  let confirmed: boolean;
  beforeEach(() => {
    vi.clearAllMocks();
    entryResult = {
      ...structuredClone(shift),
      id: 'evening',
      start: '17:00',
      end: '20:00',
      breaks: [],
    };
    confirmed = true;
    save.mockImplementation((_id, candidate) => of(candidate));
    dialog.mockImplementation((kind) => ({
      afterClosed: () =>
        of(
          kind === CalendarEntryDialog
            ? entryResult
            : kind === HolidayDialog
              ? { from: tomorrow, to: addCalendarDays(tomorrow, 1), name: 'Holiday' }
              : confirmed,
        ),
    }));
    TestBed.configureTestingModule({
      providers: [
        { provide: ThingsBoardFactoryApi, useValue: { saveProductionCalendar: save } },
        { provide: MatDialog, useValue: { open: dialog, openDialogs: [] } },
        { provide: OperationNotifications, useValue: notices },
      ],
    });
    // Replace only FullCalendar's browser layout engine; retain the real options, callbacks and forms.
    TestBed.overrideComponent(MachineCalendarGrid, {
      remove: { imports: [FullCalendarModule] },
      add: { imports: [CalendarGridStub] },
    });
  });
  async function create(value: ProductionCalendar | null = structuredClone(calendar)) {
    const fixture = TestBed.createComponent(MachineCalendar);
    fixture.componentRef.setInput('machineId', 'asset-id');
    fixture.componentRef.setInput('calendar', value ?? undefined);
    await fixture.whenStable();
    return fixture;
  }
  function button(root: HTMLElement, text: string) {
    return Array.from(root.querySelectorAll('button')).find(
      (item) => item.textContent?.trim() === text,
    )!;
  }
  function dateClick(fixture: Awaited<ReturnType<typeof create>>, date: string) {
    const options = (
      fixture.debugElement.query(By.directive(CalendarGridStub))
        .componentInstance as CalendarGridStub
    ).options()!;
    (options.dateClick as (info: { dateStr: string }) => void)({ dateStr: date });
  }
  it('shows saved weekly patterns and date overrides without starting a draft', async () => {
    const source = structuredClone(calendar);
    source.revisions[0]!.exceptions = [
      { id: 'closed', date: tomorrow, reason: 'Holiday', windows: [] },
    ];
    const fixture = await create(source);
    button(fixture.nativeElement, 'Weekly patterns').click();
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Mon, Tue, Wed, Thu, Fri, Sat, Sun');
    expect(fixture.nativeElement.textContent).toContain('1 excluded breaks');
    button(fixture.nativeElement, 'Date overrides').click();
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Holiday');
    expect(fixture.nativeElement.textContent).toContain('No production');
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(false);
    expect(save).not.toHaveBeenCalled();
  });
  it('protects completed days while a future day opens the existing day editor', async () => {
    const fixture = await create();
    dateClick(fixture, addCalendarDays(today, -1));
    expect(dialog).not.toHaveBeenCalled();
    expect(notices.warning).toHaveBeenCalledWith(
      'Completed days are read-only. Choose today or a future date.',
    );
    entryResult = undefined;
    dateClick(fixture, tomorrow);
    await fixture.whenStable();
    expect(dialog).toHaveBeenCalledWith(
      CalendarEntryDialog,
      expect.objectContaining({
        data: expect.objectContaining({ kind: 'exception', dayEditor: true, minimum: today }),
      }),
    );
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(false);
    expect(save).not.toHaveBeenCalled();
  });
  it('cancels a new period without creating a hidden draft or persisting it', async () => {
    entryResult = undefined;
    const fixture = await create(null);
    button(fixture.nativeElement, 'Add period').click();
    await fixture.whenStable();
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('No production calendar configured.');
    expect(save).not.toHaveBeenCalled();
  });
  it('saves through the existing calendar API with expected revision and confirms only after completion', async () => {
    const pending = new Subject<ProductionCalendar>();
    save.mockReturnValue(pending);
    const original = structuredClone(calendar);
    const fixture = await create(original);
    const saved = vi.fn();
    const busy = vi.fn();
    fixture.componentInstance.saved.subscribe(saved);
    fixture.componentInstance.busy.subscribe(busy);
    button(fixture.nativeElement, 'Add period').click();
    await fixture.whenStable();
    button(fixture.nativeElement, 'Save calendar').click();
    await fixture.whenStable();
    expect(save).toHaveBeenCalledWith(
      'asset-id',
      expect.objectContaining({ schemaVersion: 1 }),
      original,
    );
    const candidate = save.mock.calls[0]![1] as ProductionCalendar;
    expect(candidate.revisions.at(-1)!.effectiveFrom).toBe(today);
    expect(candidate.revisions.at(-1)!.shifts.at(-1)!.days).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(original).toEqual(calendar);
    expect(saved).not.toHaveBeenCalled();
    expect(notices.success).not.toHaveBeenCalled();
    expect(busy).toHaveBeenLastCalledWith(true);
    expect(button(fixture.nativeElement, 'Discard').disabled).toBe(true);
    pending.next(candidate);
    pending.complete();
    await fixture.whenStable();
    expect(saved).toHaveBeenCalledWith(candidate);
    expect(busy).toHaveBeenLastCalledWith(false);
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(false);
    expect(notices.success).toHaveBeenCalledWith('Calendar saved.');
  });
  it('retains a failed draft for retry and allows Discard without rewriting saved schedules', async () => {
    const fixture = await create();
    button(fixture.nativeElement, 'Add period').click();
    await fixture.whenStable();
    save.mockReturnValueOnce(throwError(() => new Error('Calendar changed since opening')));
    button(fixture.nativeElement, 'Save calendar').click();
    await fixture.whenStable();
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Calendar changed since opening');
    expect(notices.success).not.toHaveBeenCalled();
    button(fixture.nativeElement, 'Discard').click();
    await fixture.whenStable();
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(false);
    expect(fixture.componentInstance.calendar()).toEqual(calendar);
    expect(save).toHaveBeenCalledOnce();
  });
  it('does not save when replacement confirmation is cancelled', async () => {
    const fixture = await create();
    confirmed = false;
    button(fixture.nativeElement, 'Add period').click();
    await fixture.whenStable();
    button(fixture.nativeElement, 'Save calendar').click();
    await fixture.whenStable();
    expect(save).not.toHaveBeenCalled();
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(true);
  });
  it('forwards grid selection and rejected moves to the existing controller without writing a schedule', async () => {
    const fixture = await create();
    const grid = fixture.debugElement.query(By.directive(CalendarGridStub))
      .componentInstance as CalendarGridStub;
    const options = grid.options()!;
    (options.select as (info: object) => void)({
      allDay: false,
      startStr: tomorrow + 'T08:00:00',
      endStr: addCalendarDays(tomorrow, 2) + 'T10:00:00',
    });
    expect(grid.unselect).toHaveBeenCalledOnce();
    expect(notices.warning).toHaveBeenCalledWith('Select production hours within one day.');
    const revert = vi.fn();
    (options.eventDrop as (info: object) => void)({
      revert,
      event: {
        startStr: tomorrow + 'T08:00:00',
        endStr: tomorrow + 'T16:00:00',
        extendedProps: { shiftId: 'day', originDate: today },
      },
    });
    expect(revert).toHaveBeenCalledOnce();
    expect(notices.warning).toHaveBeenCalledWith(
      'Change the scheduled weekdays in the period editor.',
    );
    expect(dialog).not.toHaveBeenCalled();
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(false);
    expect(save).not.toHaveBeenCalled();
  });
  it('retains bounded grid event projection, weekday repetition and busy interaction flags', async () => {
    const fixture = await create();
    const grid = fixture.debugElement.query(By.directive(CalendarGridStub))
      .componentInstance as CalendarGridStub;
    (grid.options()!.datesSet as (info: object) => void)({
      startStr: today,
      endStr: addCalendarDays(today, 7),
    });
    await fixture.whenStable();
    const events = grid.options()!.events as {
      start: string;
      display?: string;
      editable: boolean;
    }[];
    expect(
      events.filter((event) => !event.display && event.start.slice(0, 10) >= today),
    ).toHaveLength(7);
    expect(
      events.filter((event) => event.start.slice(0, 10) < today).every((event) => !event.editable),
    ).toBe(true);
    fixture.componentInstance['saving'].set(true);
    await fixture.whenStable();
    expect(grid.options()!.editable).toBe(false);
    expect(grid.options()!.selectable).toBe(false);
    expect(
      (grid.options()!.events as { editable: boolean }[]).every((event) => !event.editable),
    ).toBe(true);
    expect(save).not.toHaveBeenCalled();
  });
  it('stages a holiday as no-production date overrides without changing the saved weekly pattern', async () => {
    const fixture = await create();
    button(fixture.nativeElement, 'Holiday / shutdown').click();
    await fixture.whenStable();
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(true);
    expect(fixture.componentInstance.calendar()).toEqual(calendar);
    button(fixture.nativeElement, 'Date overrides').click();
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Holiday');
    expect(fixture.nativeElement.textContent).toContain('No production');
    expect(save).not.toHaveBeenCalled();
    button(fixture.nativeElement, 'Discard').click();
    await fixture.whenStable();
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(false);
  });
});
