import { ApplicationRef, Component, input, output } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { MatDialog, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { of, Subject } from 'rxjs';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { DowntimeReasonDialog } from './reason-dialog';
import { DowntimeReview } from './downtime-review';
import { DowntimeReasonBreakdown } from './downtime-reason-breakdown';
import { LossPareto } from './loss-pareto';
import { DowntimeReviewApi } from '../../core/api/downtime-review';
import { AuthSession } from '../../core/auth/auth-session';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
import { ReportPdf } from '../reports/report-pdf';
import type { DailyAvailability } from '../model/daily-availability';
import type { DowntimeJournal, DowntimePeriod } from '../model/downtime-review';
@Component({ selector: 'factory-loss-pareto', template: '' })
class ParetoStub {
  readonly groups = input<unknown[]>([]);
  readonly selected = output<string | null>();
}
const period: DowntimePeriod = {
  periodId: '2026-11-09',
  reportFingerprint: 'frozen',
  reportRevision: 1,
  calendarRevision: 'r1',
  timezone: 'UTC',
  periodStart: 1794182400000,
  periodEnd: 1794268800000,
  downtimeSeconds: 30,
  status: 'READY',
  events: [
    { id: 'a'.repeat(64), start: 1794182400000, end: 1794182410000, state: 'STOPPED', seconds: 10 },
    { id: 'b'.repeat(64), start: 1794182420000, end: 1794182440000, state: 'FAULT', seconds: 20 },
  ],
  history: [
    {
      eventId: 'a'.repeat(64),
      revision: 1,
      reasonId: 'BREAKDOWN',
      note: '=diagnosis',
      requestId: 'r',
      actorId: 'u',
      actorLabel: 'Engineer',
      at: 1794268800000,
    },
  ],
};
const saved: DowntimeJournal = { schemaVersion: 1, revision: 1, periods: [period] };
const reports = [period as unknown as DailyAvailability];
function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}
describe('Downtime review workflow', () => {
  let api: {
    load: ReturnType<typeof vi.fn>;
    prepare: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  let dialog: { open: ReturnType<typeof vi.fn> };
  let notices: { success: ReturnType<typeof vi.fn>; failure: ReturnType<typeof vi.fn> };
  let downloads: { download: ReturnType<typeof vi.fn> };
  let admin: boolean;
  beforeEach(() => {
    admin = true;
    api = {
      load: vi.fn().mockResolvedValue({
        journal: structuredClone(saved),
        canWrite: true,
        canPrepare: true,
        notice: '',
      }),
      prepare: vi.fn(),
      save: vi.fn(),
    };
    dialog = { open: vi.fn().mockReturnValue({ afterClosed: () => of(undefined) }) };
    notices = { success: vi.fn(), failure: vi.fn() };
    downloads = { download: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: DowntimeReviewApi, useValue: api },
        { provide: MatDialog, useValue: dialog },
        { provide: AuthSession, useValue: { canConfigure: () => admin } },
        { provide: OperationNotifications, useValue: notices },
        { provide: ReportPdf, useValue: downloads },
      ],
    });
    TestBed.overrideComponent(DowntimeReasonBreakdown, {
      remove: { imports: [LossPareto] },
      add: { imports: [ParetoStub] },
    });
  });
  afterEach(() => vi.restoreAllMocks());
  async function open() {
    const fixture = TestBed.createComponent(DowntimeReview);
    fixture.componentRef.setInput('machineId', '11111111-1111-4111-8111-111111111111');
    fixture.componentRef.setInput('reports', reports);
    fixture.detectChanges();
    await TestBed.inject(ApplicationRef).whenStable();
    fixture.detectChanges();
    return {
      fixture,
      page: fixture.componentInstance,
      text: () => fixture.nativeElement.textContent as string,
    };
  }
  it('renders exact frozen intervals, annotations and ready count without mutating saved detail', async () => {
    const { page, text } = await open();
    expect(page.rows().map((r) => r.event.seconds)).toEqual([20, 10]);
    expect(text()).toContain('1 / 1 days ready');
    expect(text()).toContain('Engineer');
    expect(text()).toContain('Assign reason');
    expect(page.journal()).toEqual(saved);
    expect(api.save).not.toHaveBeenCalled();
    expect(api.prepare).not.toHaveBeenCalled();
  });
  it('filters and resets pagination while preserving URL context and investigation bounds', async () => {
    const { page, fixture } = await open();
    page.page.set(3);
    page.updateFilters(period.periodId, 'BREAKDOWN', false);
    await TestBed.inject(ApplicationRef).whenStable();
    fixture.detectChanges();
    expect(page.page()).toBe(0);
    expect(page.rows()).toHaveLength(1);
    expect(TestBed.inject(Router).url).toContain('reason=BREAKDOWN');
    expect(page.investigation(period.events[0], period, 'trends')).toMatchObject({
      view: 'trends',
      reviewSelectionDay: period.periodId,
      reviewReason: 'BREAKDOWN',
      from: period.events[0].start - 300000,
      to: period.events[0].end + 300000,
    });
  });
  it('keeps viewers read-only and passes native revision and request identity only through the dialog save callback', async () => {
    admin = false;
    api.load.mockResolvedValue({ journal: saved, canWrite: false, canPrepare: false, notice: '' });
    const { page, text } = await open();
    expect(text()).toContain('View reason');
    expect(text()).not.toContain('Download saved review');
    await page.prepare();
    expect(api.prepare).not.toHaveBeenCalled();
    await page.edit(period, period.events[0]);
    const data = dialog.open.mock.calls[0][1].data;
    expect(data.readOnly).toBe(true);
    expect(page.journal()).toEqual(saved);
  });
  it('commits a confirmed annotation result and retains the journal when the dialog is cancelled', async () => {
    const { page } = await open();
    await page.edit(period, period.events[0]);
    expect(page.journal()).toEqual(saved);
    const updated = { ...saved, revision: 2 };
    dialog.open.mockReturnValue({ afterClosed: () => of(updated) });
    await page.edit(period, period.events[0]);
    const data = dialog.open.mock.calls[1][1].data;
    await data.save({
      reasonId: 'OTHER',
      note: 'Checked',
      expectedRevision: 1,
      requestId: 'request-unique',
    });
    expect(api.save).toHaveBeenCalledWith(
      '11111111-1111-4111-8111-111111111111',
      period.periodId,
      period.events[0].id,
      1,
      'OTHER',
      'Checked',
      'request-unique',
    );
    expect(page.journal()).toEqual(updated);
    expect(notices.success).toHaveBeenCalledWith('Downtime reason saved.');
  });
  it('retains processing detail on preparation failure and permits retry', async () => {
    const processing = {
      ...saved,
      periods: [{ ...period, status: 'PROCESSING' as const, events: [], history: [] }],
    };
    api.load.mockResolvedValue({
      journal: processing,
      canWrite: true,
      canPrepare: true,
      notice: '',
    });
    const { page } = await open();
    api.prepare.mockRejectedValue(new Error('Capacity unavailable'));
    await page.prepare();
    expect(page.error()).toBe('Capacity unavailable');
    expect(page.journal()).toEqual(processing);
    expect(page.working()).toBe(false);
    api.prepare.mockResolvedValue(saved);
    await page.prepare();
    expect(page.journal()).toEqual(saved);
    expect(page.completedInRun()).toBe(1);
  });
  it('pauses after a confirmed batch and preserves server progress', async () => {
    api.load.mockResolvedValue({
      journal: { ...saved, periods: [] },
      canWrite: true,
      canPrepare: true,
      notice: '',
    });
    const { page } = await open();
    const batch = deferred<DowntimeJournal>();
    api.prepare.mockReturnValue(batch.promise);
    const run = page.prepare();
    page.requestStop();
    const partial = {
      ...saved,
      periods: [{ ...period, status: 'PROCESSING' as const, events: [], history: [] }],
    };
    batch.resolve(partial);
    await run;
    expect(page.paused()).toBe(true);
    expect(page.journal()).toEqual(partial);
    expect(api.prepare).toHaveBeenCalledTimes(1);
  });
  it('ignores stale asset loads and annotation results after destruction', async () => {
    const { page, fixture } = await open();
    const late = deferred<{
      journal: DowntimeJournal;
      canWrite: boolean;
      canPrepare: boolean;
      notice: string;
    }>();
    api.load.mockReturnValueOnce(late.promise);
    const load = page.load();
    fixture.destroy();
    late.resolve({
      journal: { ...saved, revision: 99 },
      canWrite: true,
      canPrepare: true,
      notice: '',
    });
    await load;
    expect(page.journal()?.revision).toBe(1);
  });
  it('excludes mismatched native reports and exports the complete saved journal only for administrators', async () => {
    const { page, fixture } = await open();
    const original = structuredClone(page.journal());
    (page as unknown as { downloadSnapshot(): void }).downloadSnapshot();
    expect(downloads.download).toHaveBeenCalledTimes(1);
    expect(downloads.download.mock.calls[0][1]).toBe(
      'downtime-review-11111111-1111-4111-8111-111111111111-r1.json',
    );
    fixture.componentRef.setInput('reports', [{ ...reports[0], calendarRevision: 'changed' }]);
    fixture.detectChanges();
    expect(page.ready()).toEqual([]);
    expect(page.journal()).toEqual(original);
  });
  it('wires rendered reason, pagination and clear-filter controls to the coordinator', async () => {
    const { page, fixture } = await open();
    const click = (label: string) => {
      const button = Array.from(
        fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
      ).find((b) => b.textContent?.trim() === label)!;
      expect(button).toBeTruthy();
      button.click();
    };
    click('Assign reason');
    await TestBed.inject(ApplicationRef).whenStable();
    expect(dialog.open.mock.calls[0][1].data.event.id).toBe(period.events[1].id);
    const many = {
      ...period,
      events: Array.from({ length: 51 }, (_, i) => ({
        ...period.events[0],
        id: i.toString(16).padStart(64, '0'),
      })),
      history: [],
    };
    page.journal.set({ ...saved, periods: [many] });
    fixture.detectChanges();
    (
      fixture.nativeElement.querySelector('[aria-label="Next downtime page"]') as HTMLButtonElement
    ).click();
    fixture.detectChanges();
    expect(page.page()).toBe(1);
    expect(fixture.nativeElement.querySelectorAll('tbody tr')).toHaveLength(1);
    page.updateFilters('all', 'OTHER');
    await TestBed.inject(ApplicationRef).whenStable();
    fixture.detectChanges();
    click('Clear filters');
    await TestBed.inject(ApplicationRef).whenStable();
    fixture.detectChanges();
    expect(page.reasonFilter()).toBe('');
    expect(page.page()).toBe(0);
  });
  it('applies rendered day, sort and unassigned controls and clears an empty reason filter', async () => {
    const { page, fixture } = await open();
    const root = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      await TestBed.inject(ApplicationRef).whenStable();
      fixture.detectChanges();
    };
    const select = async (label: string, value: string) => {
      const element = Array.from(root.querySelectorAll('label'))
        .find((e) => e.textContent?.trim().startsWith(label))!
        .querySelector('select')!;
      element.value = value;
      element.dispatchEvent(new Event('change'));
      await settle();
    };
    await select('Day', period.periodId);
    expect(page.selectedDay()).toBe(period.periodId);
    await select('Sort', 'time');
    expect(page.sort()).toBe('time');
    const unassigned = root.querySelector('input[type="checkbox"]') as HTMLInputElement;
    unassigned.click();
    await settle();
    expect(page.onlyUnassigned()).toBe(true);
    expect(root.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(root.querySelector('tbody')!.textContent).toContain('FAULT');
    expect(TestBed.inject(Router).url).toContain('unassigned=true');
    page.updateFilters(period.periodId, 'BREAKDOWN', true);
    await settle();
    expect(root.querySelector('tbody')!.textContent).toContain('All reasons assigned.');
    Array.from(root.querySelectorAll('button'))
      .find((b) => b.textContent?.trim() === 'Clear filters')!
      .click();
    await settle();
    expect(page.onlyUnassigned()).toBe(false);
    expect(page.reasonFilter()).toBe('');
    expect(root.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(page.journal()).toEqual(saved);
  });
  it('renders both investigation destinations with exact asset, range and return-filter context', async () => {
    const { page, fixture } = await open();
    page.updateFilters(period.periodId, 'BREAKDOWN');
    await TestBed.inject(ApplicationRef).whenStable();
    fixture.detectChanges();
    (
      fixture.nativeElement.querySelector(
        'button[aria-label^="Investigate event"]',
      ) as HTMLButtonElement
    ).click();
    await TestBed.inject(ApplicationRef).whenStable();
    fixture.detectChanges();
    for (const [label, view] of [
      ['State timeline', 'timeline'],
      ['Measurement trends', 'trends'],
    ]) {
      const anchor = Array.from(document.body.querySelectorAll('a')).find(
        (a) => a.textContent?.trim() === label,
      )!;
      expect(anchor).toBeTruthy();
      const url = new URL(anchor.getAttribute('href')!, 'http://localhost');
      expect(url.pathname).toBe('/machines/11111111-1111-4111-8111-111111111111');
      expect(Object.fromEntries(url.searchParams)).toMatchObject({
        view,
        reviewDay: period.periodId,
        reviewSelectionDay: period.periodId,
        reviewDays: '7',
        reviewReason: 'BREAKDOWN',
        from: String(period.events[0].start - 300000),
        to: String(period.events[0].end + 300000),
      });
    }
    expect(page.journal()).toEqual(saved);
    expect(api.save).not.toHaveBeenCalled();
  });
  it('exports filtered UTC evidence with CSV injection protection and leaves annotations unchanged', async () => {
    const { page, fixture } = await open();
    let captured!: Blob;
    const create = vi.fn((blob: Blob) => {
      captured = blob;
      return 'blob:review';
    });
    class ReviewURL extends URL {
      static override createObjectURL = create;
      static override revokeObjectURL = vi.fn();
    }
    vi.stubGlobal('URL', ReviewURL);
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    try {
      page.updateFilters('all', 'BREAKDOWN');
      await TestBed.inject(ApplicationRef).whenStable();
      fixture.detectChanges();
      Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
        .find((b) => b.textContent?.trim() === 'Export filtered CSV')!
        .click();
      const csv = await new Promise<string>((resolve) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result));
        r.readAsText(captured);
      });
      expect(csv).toContain('"Scheduled downtime seconds"');
      expect(csv).toContain(`"10","Breakdown","'=diagnosis","1","Engineer"`);
      expect(csv).not.toContain('"FAULT"');
      expect((click.mock.instances[0] as HTMLAnchorElement).download).toBe(
        'downtime-11111111-1111-4111-8111-111111111111-all.csv',
      );
      expect(page.journal()).toEqual(saved);
    } finally {
      await new Promise((resolve) => setTimeout(resolve, 1100));
      vi.unstubAllGlobals();
    }
  });
});

// The existing reason dialog remains intact. These checks protect failed-save drafts and
// the same close guard reached by Cancel, Escape and backdrop clicks.
describe('Downtime reason draft safety', () => {
  let save: ReturnType<typeof vi.fn>;
  let close: ReturnType<typeof vi.fn>;
  let confirmDiscard: ReturnType<typeof vi.fn>;
  let backdrop: Subject<MouseEvent>;
  let keys: Subject<KeyboardEvent>;
  beforeEach(() => {
    save = vi.fn().mockResolvedValue(saved);
    close = vi.fn();
    confirmDiscard = vi.fn().mockReturnValue({ afterClosed: () => of(false) });
    backdrop = new Subject();
    keys = new Subject();
    TestBed.configureTestingModule({
      providers: [
        {
          provide: MAT_DIALOG_DATA,
          useValue: { event: period.events[0], period, readOnly: false, duration: '10s', save },
        },
        {
          provide: MatDialogRef,
          useValue: {
            close,
            disableClose: true,
            backdropClick: () => backdrop,
            keydownEvents: () => keys,
          },
        },
        { provide: MatDialog, useValue: { open: confirmDiscard } },
        { provide: OperationNotifications, useValue: { failure: vi.fn() } },
      ],
    });
    TestBed.overrideComponent(DowntimeReasonDialog, {
      add: { providers: [{ provide: MatDialog, useValue: { open: confirmDiscard } }] },
    });
  });
  it('retains the failed draft and reuses its request identity on retry', async () => {
    const fixture = TestBed.createComponent(DowntimeReasonDialog);
    const draft = fixture.componentInstance;
    draft.reason = 'OTHER';
    draft.note = '  Inspected  ';
    save.mockRejectedValueOnce(new Error('Revision conflict'));
    await draft.confirm();
    expect(draft.error()).toBe('Revision conflict');
    expect(draft.note).toBe('  Inspected  ');
    expect(close).not.toHaveBeenCalled();
    await draft.confirm();
    expect(save.mock.calls[1][0]).toEqual(save.mock.calls[0][0]);
    expect(save.mock.calls[0][0]).toMatchObject({
      reasonId: 'OTHER',
      note: 'Inspected',
      expectedRevision: 1,
    });
    expect(close).toHaveBeenCalledWith(saved);
  });
  it('guards Escape/backdrop and discards only after an explicit confirmation', async () => {
    const fixture = TestBed.createComponent(DowntimeReasonDialog);
    const draft = fixture.componentInstance;
    draft.note = 'Draft';
    const escape = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
    keys.next(escape);
    await TestBed.inject(ApplicationRef).whenStable();
    expect(escape.defaultPrevented).toBe(true);
    expect(close).not.toHaveBeenCalled();
    backdrop.next(new MouseEvent('click'));
    await TestBed.inject(ApplicationRef).whenStable();
    expect(close).not.toHaveBeenCalled();
    confirmDiscard.mockReturnValue({ afterClosed: () => of(true) });
    await draft.requestClose();
    expect(close).toHaveBeenCalledOnce();
    expect(save).not.toHaveBeenCalled();
  });
  it('blocks writes in read-only mode and closes without a draft prompt', async () => {
    TestBed.overrideProvider(MAT_DIALOG_DATA, {
      useValue: { event: period.events[0], period, readOnly: true, duration: '10s', save },
    });
    const fixture = TestBed.createComponent(DowntimeReasonDialog);
    fixture.detectChanges();
    const draft = fixture.componentInstance;
    await TestBed.inject(ApplicationRef).whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('select').disabled).toBe(true);
    draft.note = 'Attempt';
    await draft.confirm();
    await draft.requestClose();
    expect(save).not.toHaveBeenCalled();
    expect(confirmDiscard).not.toHaveBeenCalled();
    expect(close).toHaveBeenCalledOnce();
  });
  it('cancels a rendered reason draft without a save and preserves the frozen baseline', async () => {
    const original = structuredClone(period);
    const fixture = TestBed.createComponent(DowntimeReasonDialog);
    fixture.detectChanges();
    await TestBed.inject(ApplicationRef).whenStable();
    fixture.detectChanges();
    const textarea = fixture.nativeElement.querySelector('textarea') as HTMLTextAreaElement;
    textarea.value = 'Discard this test draft';
    textarea.dispatchEvent(new Event('input'));
    await TestBed.inject(ApplicationRef).whenStable();
    fixture.detectChanges();
    confirmDiscard.mockReturnValue({ afterClosed: () => of(true) });
    Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
      .find((b) => b.textContent?.trim() === 'Cancel')!
      .click();
    await TestBed.inject(ApplicationRef).whenStable();
    expect(close).toHaveBeenCalledOnce();
    expect(save).not.toHaveBeenCalled();
    expect(period).toEqual(original);
  });
});
