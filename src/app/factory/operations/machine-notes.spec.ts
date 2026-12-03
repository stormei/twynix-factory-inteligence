import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { MachineNotes } from './machine-notes';
import { MachineNotesApi } from '../../core/api/machine-notes';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
import type { MachineNotesJournal } from '../model/machine-notes';
const asset = '11111111-1111-4111-8111-111111111111',
  other = '22222222-2222-4222-8222-222222222222';
const saved: MachineNotesJournal = {
  schemaVersion: 1,
  revision: 3,
  notes: [
    {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      kind: 'NOTE',
      text: '<img src=x onerror=alert(1)>',
      actorId: 'admin',
      actorLabel: 'Engineer',
      at: 1000,
    },
    {
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      kind: 'HANDOVER',
      text: 'Inspect tool',
      actorId: 'admin',
      actorLabel: 'Night shift',
      at: 2000,
    },
    {
      id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      kind: 'HANDOVER',
      text: 'Coolant checked',
      actorId: 'admin',
      actorLabel: 'Day shift',
      at: 3000,
      resolvedAt: 4000,
      resolvedBy: 'Supervisor',
    },
  ],
};
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}
describe('Asset notes workflow', () => {
  let api: { load: ReturnType<typeof vi.fn>; save: ReturnType<typeof vi.fn> },
    success: ReturnType<typeof vi.fn>,
    failure: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    api = {
      load: vi
        .fn()
        .mockResolvedValue({ journal: structuredClone(saved), canWrite: true, notice: '' }),
      save: vi.fn(),
    };
    success = vi.fn();
    failure = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        { provide: MachineNotesApi, useValue: api },
        { provide: OperationNotifications, useValue: { success, failure } },
      ],
    });
  });
  afterEach(() => vi.restoreAllMocks());
  async function open() {
    const fixture = TestBed.createComponent(MachineNotes);
    fixture.componentRef.setInput('machineId', asset);
    fixture.detectChanges();
    await TestBed.inject(ApplicationRef).whenStable();
    fixture.detectChanges();
    return { fixture, page: fixture.componentInstance, root: fixture.nativeElement as HTMLElement };
  }
  async function settle(fixture: { detectChanges(): void }) {
    await TestBed.inject(ApplicationRef).whenStable();
    fixture.detectChanges();
  }
  const button = (root: HTMLElement, text: string) =>
    Array.from(root.querySelectorAll('button')).find((b) => b.textContent?.trim() === text)!;
  it('renders native notes and resolution evidence newest first as escaped text without writing', async () => {
    const { page, root } = await open();
    expect(
      Array.from(root.querySelectorAll('article')).map(
        (a) => a.querySelector('strong')?.textContent,
      ),
    ).toEqual(['Resolved handover', 'Open handover', 'Note']);
    expect(root.textContent).toContain('Supervisor');
    expect(root.textContent).toContain(saved.notes[0].text);
    expect(root.querySelector('img')).toBeNull();
    expect(page.journal()).toEqual(saved);
    expect(api.save).not.toHaveBeenCalled();
  });
  it('opens the empty writable composer but keeps viewer controls read-only', async () => {
    api.load.mockResolvedValue({
      journal: { schemaVersion: 1, revision: 0, notes: [] },
      canWrite: true,
      notice: '',
    });
    const { page, fixture, root } = await open();
    expect(page.composing()).toBe(true);
    expect(button(root, 'Add note').disabled).toBe(true);
    api.load.mockResolvedValue({ journal: saved, canWrite: false, notice: '' });
    await page.load();
    await settle(fixture);
    expect(root.textContent).toContain('Read-only');
    expect(root.querySelector('textarea')).toBeNull();
    expect(button(root, 'Mark resolved')).toBeUndefined();
    page.text = 'Attempt';
    await page.save();
    await page.resolve(saved.notes[1].id);
    expect(api.save).not.toHaveBeenCalled();
  });
  it('preserves drafts when hiding and reopening the composer and exposes the existing navigation guard contract', async () => {
    const { page, fixture, root } = await open();
    button(root, 'Add note / handover').click();
    await settle(fixture);
    const textarea = root.querySelector('textarea')!;
    textarea.value = 'Unsent handover';
    textarea.dispatchEvent(new Event('input'));
    await settle(fixture);
    expect(page.hasUnsavedChanges()).toBe(true);
    button(root, 'Hide composer').click();
    await settle(fixture);
    expect(page.composing()).toBe(false);
    expect(page.text).toBe('Unsent handover');
    expect(button(root, 'Continue draft')).toBeTruthy();
    button(root, 'Continue draft').click();
    await settle(fixture);
    expect(textarea.value).toBe('Unsent handover');
    expect(api.save).not.toHaveBeenCalled();
    page.text = '  ';
    expect(page.hasUnsavedChanges()).toBe(false);
  });
  it('keeps composer focus and message accessibility hooks when toggling', async () => {
    const { page, fixture, root } = await open();
    button(root, 'Add note / handover').click();
    await settle(fixture);
    const textarea = root.querySelector('textarea')!;
    expect(textarea.maxLength).toBe(2000);
    expect(textarea.getAttribute('aria-describedby')).toBe('asset-note-count');
    expect(button(root, 'Hide composer').getAttribute('aria-controls')).toBe('asset-note-composer');
    expect(document.activeElement).toBe(textarea);
    page.text = 'Focus draft';
    fixture.changeDetectorRef.markForCheck();
    await settle(fixture);
    button(root, 'Hide composer').click();
    await settle(fixture);
    button(root, 'Continue draft').click();
    await settle(fixture);
    expect(document.activeElement).toBe(textarea);
  });
  it('submits trimmed text/type with journal revision and only clears a confirmed saved draft', async () => {
    const { page, fixture, root } = await open();
    button(root, 'Add note / handover').click();
    await settle(fixture);
    const select = root.querySelector('.note-compose select') as HTMLSelectElement;
    select.value = 'HANDOVER';
    select.dispatchEvent(new Event('change'));
    const text = root.querySelector('textarea')!;
    text.value = '  Check spindle  ';
    text.dispatchEvent(new Event('input'));
    await settle(fixture);
    const pending = deferred<MachineNotesJournal>();
    api.save.mockReturnValue(pending.promise);
    button(root, 'Add handover').click();
    await settle(fixture);
    expect(page.busy()).toBe(true);
    expect(page.text).toBe('  Check spindle  ');
    expect(api.save.mock.calls[0]).toEqual([
      asset,
      {
        requestId: expect.any(String),
        expectedRevision: 3,
        text: 'Check spindle',
        kind: 'HANDOVER',
      },
    ]);
    const updated = { ...saved, revision: 4 };
    pending.resolve(updated);
    await settle(fixture);
    expect(page.journal()).toEqual(updated);
    expect(page.text).toBe('');
    expect(page.composing()).toBe(false);
    expect(page.hasUnsavedChanges()).toBe(false);
    expect(success).toHaveBeenCalledWith('Asset note saved.');
    expect(document.activeElement).toBe(root.querySelector('.compose-toggle'));
  });
  it('retains failed drafts and stable request IDs for retry while changing content gets a new identity', async () => {
    const { page } = await open();
    page.text = 'Retry me';
    page.kind = 'HANDOVER';
    api.save.mockRejectedValue(new Error('Journal full'));
    await page.save();
    const first = api.save.mock.calls[0][1];
    expect(page.error()).toBe('Journal full');
    expect(page.text).toBe('Retry me');
    expect(page.journal()).toEqual(saved);
    await page.save();
    expect(api.save.mock.calls[1][1]).toEqual(first);
    page.text = 'Changed';
    await page.save();
    expect(api.save.mock.calls[2][1].requestId).not.toBe(first.requestId);
    expect(failure).toHaveBeenCalledWith('Journal full');
  });
  it('resolves only through a native journal update and retains an unrelated composer draft', async () => {
    const { page, fixture, root } = await open();
    page.text = 'Unsaved note';
    const resolved = {
      ...saved,
      revision: 4,
      notes: saved.notes.map((n) =>
        n.id === saved.notes[1].id ? { ...n, resolvedAt: 5000, resolvedBy: 'Admin' } : n,
      ),
    };
    api.save.mockResolvedValue(resolved);
    button(root, 'Mark resolved').click();
    await settle(fixture);
    expect(api.save.mock.calls[0][1]).toEqual({
      requestId: expect.any(String),
      expectedRevision: 3,
      resolveId: saved.notes[1].id,
    });
    expect(page.text).toBe('Unsaved note');
    expect(page.journal()).toEqual(resolved);
    expect(success).toHaveBeenCalledWith('Handover resolved.');
  });
  it('keeps previously loaded evidence on refresh failure and recovers without dropping a draft', async () => {
    const { page, fixture, root } = await open();
    page.text = 'Keep draft';
    api.load.mockRejectedValueOnce(new Error('Unavailable'));
    button(root, 'Refresh').click();
    await settle(fixture);
    expect(root.textContent).toContain('Showing previously loaded notes');
    expect(page.journal()).toEqual(saved);
    expect(page.text).toBe('Keep draft');
    expect(page.error()).toContain('Could not load notes');
    button(root, 'Refresh').click();
    await settle(fixture);
    expect(page.error()).toBe('');
    expect(page.text).toBe('Keep draft');
  });
  it('filters handovers and notes through real controls and clears an empty result without changing records', async () => {
    const evidence = {
      ...saved,
      notes: [
        ...saved.notes,
        ...Array.from({ length: 3 }, (_, i) => ({
          ...saved.notes[0],
          id: String(i).padStart(8, '0') + '-dddd-4ddd-8ddd-dddddddddddd',
          text: 'Extra note ' + i,
          at: 5000 + i,
        })),
      ],
    };
    api.load.mockResolvedValue({ journal: evidence, canWrite: true, notice: '' });
    const { page, fixture, root } = await open();
    const filter = root.querySelector('.note-toolbar select') as HTMLSelectElement;
    filter.value = 'open';
    filter.dispatchEvent(new Event('change'));
    await settle(fixture);
    expect(root.querySelectorAll('article')).toHaveLength(1);
    expect(root.textContent).toContain('Inspect tool');
    const search = root.querySelector('input[type="search"]') as HTMLInputElement;
    search.value = 'SUPERVISOR';
    search.dispatchEvent(new Event('input'));
    await settle(fixture);
    expect(root.textContent).toContain('No matching notes');
    button(root, 'Clear filters').click();
    await settle(fixture);
    expect(page.scope).toBe('all');
    expect(page.query).toBe('');
    expect(root.querySelectorAll('article')).toHaveLength(6);
    expect(page.journal()).toEqual(evidence);
  });
  it('ignores old asset loads and writes, resetting the draft only when the asset changes', async () => {
    const { page, fixture } = await open();
    page.text = 'Old asset draft';
    const pending = deferred<MachineNotesJournal>();
    api.save.mockReturnValue(pending.promise);
    const saving = page.save();
    api.load.mockResolvedValue({
      journal: { schemaVersion: 1, revision: 0, notes: [] },
      canWrite: false,
      notice: '',
    });
    fixture.componentRef.setInput('machineId', other);
    fixture.detectChanges();
    await settle(fixture);
    pending.resolve({ ...saved, revision: 99 });
    await saving;
    expect(page.journal().notes).toEqual([]);
    expect(page.canWrite()).toBe(false);
    expect(page.text).toBe('');
    expect(success).not.toHaveBeenCalled();
    const late = deferred<{ journal: MachineNotesJournal; canWrite: boolean; notice: string }>();
    api.load.mockReturnValue(late.promise);
    const loading = page.load();
    fixture.destroy();
    late.resolve({ journal: saved, canWrite: true, notice: '' });
    await loading;
    expect(page.journal().notes).toEqual([]);
  });
  it('blocks concurrent writes and keeps native notice separate from read evidence', async () => {
    api.load.mockResolvedValue({
      journal: saved,
      canWrite: false,
      notice: 'Shared notes require the updated TwynIX proxy.',
    });
    const { page, fixture, root } = await open();
    expect(root.textContent).toContain('Editing unavailable');
    expect(root.querySelectorAll('article')).toHaveLength(3);
    page.canWrite.set(true);
    page.text = 'One write';
    const pending = deferred<MachineNotesJournal>();
    api.save.mockReturnValue(pending.promise);
    const saving = page.save();
    await page.save();
    await page.resolve(saved.notes[1].id);
    expect(api.save).toHaveBeenCalledTimes(1);
    pending.resolve(saved);
    await saving;
    await settle(fixture);
  });
});
