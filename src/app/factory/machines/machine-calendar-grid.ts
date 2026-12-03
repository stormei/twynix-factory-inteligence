import { Component, computed, input, output, signal, viewChild } from '@angular/core';
import {
  FullCalendarModule,
  FullCalendarComponent,
  type CalendarOptions,
  type DateSelectInfo,
  type EventClickInfo,
  type EventDropInfo,
  type EventResizeDoneInfo,
} from '@fullcalendar/angular';
import timeGridPlugin from '@fullcalendar/angular/timegrid';
import dayGridPlugin from '@fullcalendar/angular/daygrid';
import interactionPlugin from '@fullcalendar/angular/interaction';
import themePlugin from '@fullcalendar/angular/themes/classic';
import { scheduleEvents } from '../model/calendar-events';
import {
  localCalendarDate,
  type CalendarRevision,
  type ProductionCalendar,
} from '../model/production-calendar';

/** FullCalendar presentation only. The parent owns editing policy, dialogs and persistence. */
@Component({
  selector: 'factory-machine-calendar-grid',
  imports: [FullCalendarModule],
  templateUrl: './machine-calendar-grid.html',
  styleUrl: './machine-calendar-grid.scss',
})
export class MachineCalendarGrid {
  readonly calendar = input<ProductionCalendar>();
  readonly revision = input.required<CalendarRevision>();
  readonly draft = input<CalendarRevision | null>(null);
  readonly holiday = input(false);
  readonly week = input('');
  readonly saving = input(false);
  readonly daySelected = output<string>();
  readonly timeSelected = output<DateSelectInfo>();
  readonly eventSelected = output<EventClickInfo>();
  readonly eventMoved = output<EventDropInfo>();
  readonly eventResized = output<EventResizeDoneInfo>();
  private readonly fullCalendar = viewChild(FullCalendarComponent);
  private readonly visibleRange = signal({ from: '', to: '' });

  unselect(): void {
    this.fullCalendar()?.getApi().unselect();
  }
  goToDate(date: string): void {
    this.fullCalendar()?.getApi().gotoDate(date);
  }
  protected readonly calendarOptions = computed<CalendarOptions>(() => ({
    plugins: [themePlugin, timeGridPlugin, dayGridPlugin, interactionPlugin],
    className: 'machine-schedule',
    initialView: 'timeGridWeek',
    initialDate: this.week() || undefined,
    timeZone: this.revision().timezone,
    firstDay: 1,
    navLinks: true,
    navLinkHint: (label) => `Edit schedule for ${label}`,
    navLinkDayClick: (date) =>
      this.daySelected.emit(localCalendarDate(this.revision().timezone, date)),
    headerToolbar: {
      left: 'prev,next today',
      center: 'title',
      right: 'timeGridWeek,timeGridDay,dayGridMonth',
    },
    buttons: {
      today: { text: 'Today' },
      timeGridWeek: { text: 'Week' },
      timeGridDay: { text: 'Day' },
      dayGridMonth: { text: 'Month' },
    },
    height: 600,
    scrollTime: '06:00:00',
    slotDuration: '00:30:00',
    snapDuration: '00:15:00',
    slotHeaderFormat: { hour: '2-digit', minute: '2-digit', hour12: false },
    eventTimeFormat: { hour: '2-digit', minute: '2-digit', hour12: false },
    editable: !this.saving() && !this.holiday(),
    selectable: !this.saving() && !this.holiday(),
    selectMinDistance: 5,
    eventResizableFromStart: true,
    selectMirror: true,
    eventDisplay: 'block',
    events: scheduleEvents(
      this.calendar(),
      this.visibleRange().from,
      this.visibleRange().to,
      this.draft()?.id,
    ).map((event) => ({
      ...event,
      editable:
        !this.saving() &&
        !event.display &&
        !!event.extendedProps.originDate &&
        event.extendedProps.originDate >= localCalendarDate(this.revision().timezone) &&
        !event.allDay &&
        !event.extendedProps.clipped,
    })),
    datesSet: (info) => {
      const from = info.startStr.slice(0, 10),
        to = info.endStr.slice(0, 10);
      const current = this.visibleRange();
      if (current.from !== from || current.to !== to) this.visibleRange.set({ from, to });
    },
    select: (info) => this.timeSelected.emit(info),
    dateClick: (info) => this.daySelected.emit(info.dateStr.slice(0, 10)),
    eventClick: (info) => this.eventSelected.emit(info),
    eventDrop: (info) => this.eventMoved.emit(info),
    eventResize: (info) => this.eventResized.emit(info),
    eventDidMount: (info) => {
      info.el.title = info.event.title;
    },
  }));
}
