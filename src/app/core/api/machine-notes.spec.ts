import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { MachineNotesApi } from './machine-notes';
import { AuthSession } from '../auth/auth-session';
const id = '11111111-1111-4111-8111-111111111111',
  journal = { schemaVersion: 1, revision: 0, notes: [] };
describe('Native asset note transport', () => {
  let api: MachineNotesApi, http: HttpTestingController, canEdit: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    canEdit = vi.fn().mockResolvedValue(true);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthSession, useValue: { canEditAsset: canEdit } },
      ],
    });
    api = TestBed.inject(MachineNotesApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('requires both the proxy grant and native asset edit access for writes', async () => {
    const read = api.load(id);
    http.expectOne('/api/factory/machines/' + id + '/notes').flush({ journal, canWrite: true });
    expect((await read).canWrite).toBe(true);
    canEdit.mockResolvedValue(false);
    const denied = api.load(id);
    http.expectOne('/api/factory/machines/' + id + '/notes').flush({ journal, canWrite: true });
    expect((await denied).canWrite).toBe(false);
    await expect(api.save(id, {})).rejects.toThrow('Editing is not permitted.');
    http.expectNone('/api/factory/machines/' + id + '/notes');
  });
  it('uses the read-only native attribute fallback only for unsupported proxy routes', async () => {
    const loading = api.load(id);
    http
      .expectOne('/api/factory/machines/' + id + '/notes')
      .flush({}, { status: 404, statusText: 'Not found' });
    const read = await vi.waitFor(() =>
      http.expectOne(
        '/api/plugins/telemetry/ASSET/' + id + '/values/attributes/SERVER_SCOPE?keys=machineNotes',
      ),
    );
    read.flush([{ key: 'machineNotes', value: journal }]);
    expect(await loading).toEqual({
      journal,
      canWrite: false,
      notice: 'Shared notes require the updated TwynIX proxy.',
    });
    const failed = api.load(id);
    const assertion = expect(failed).rejects.toBeTruthy();
    http
      .expectOne('/api/factory/machines/' + id + '/notes')
      .flush({}, { status: 403, statusText: 'Forbidden' });
    await assertion;
  });
  it('preserves exact idempotent payloads and surfaces native save failures without attribute replacement', async () => {
    const body = { requestId: 'request', expectedRevision: 0, text: 'Test', kind: 'NOTE' };
    const saving = api.save(id, body);
    const write = await vi.waitFor(() => http.expectOne('/api/factory/machines/' + id + '/notes'));
    expect(write.request.method).toBe('POST');
    expect(write.request.body).toEqual(body);
    write.flush(journal);
    expect(await saving).toEqual(journal);
    const retry = api.save(id, body);
    const assertion = expect(retry).rejects.toThrow('Revision conflict');
    (await vi.waitFor(() => http.expectOne('/api/factory/machines/' + id + '/notes'))).flush(
      { error: 'Revision conflict' },
      { status: 409, statusText: 'Conflict' },
    );
    await assertion;
  });
});
