import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ViewerAssignmentsApi } from './viewer-assignments';
import { AuthSession } from '../auth/auth-session';

const empty = {
  schemaVersion: 1 as const,
  assets: [],
  landing: null,
  display: { rotate: false, intervalSeconds: 60 },
};
const url =
  '/api/plugins/telemetry/USER/viewer/values/attributes/SERVER_SCOPE?keys=viewerWorkspace';
describe('Viewer assignment native persistence boundary', () => {
  const allowed = signal(true);
  let http: HttpTestingController, api: ViewerAssignmentsApi;
  beforeEach(() => {
    allowed.set(true);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthSession, useValue: { canConfigure: allowed } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(ViewerAssignmentsApi);
  });
  afterEach(() => http.verify());
  it('sends the expected baseline and waits for matching native readback before returning success', async () => {
    let resolved = false;
    const save = api.save('viewer', empty, null);
    void save.then(() => {
      resolved = true;
    });
    const write = http.expectOne('/api/factory/viewers/viewer/workspace');
    expect(write.request.method).toBe('PUT');
    expect(write.request.body).toEqual({ profile: empty, expected: null });
    write.flush(empty);
    await Promise.resolve();
    expect(resolved).toBe(false);
    http.expectOne(url).flush([{ key: 'viewerWorkspace', value: empty }]);
    expect(await save).toEqual(empty);
  });
  it('denies saves without native configuration permission before any HTTP write', async () => {
    allowed.set(false);
    await expect(api.save('viewer', empty, null)).rejects.toThrow('Administrator access required.');
    http.expectNone('/api/factory/viewers/viewer/workspace');
  });
  it('rejects unverified writes and retains the explicit old-proxy compatibility failure', async () => {
    const save = api.save('viewer', empty, null);
    const rejected = expect(save).rejects.toThrow('could not be verified');
    http.expectOne('/api/factory/viewers/viewer/workspace').flush(empty);
    await Promise.resolve();
    http.expectOne(url).flush([]);
    await rejected;
    const unsupported = api.save('viewer', empty, null);
    const failed = expect(unsupported).rejects.toThrow('updated TwynIX proxy');
    http
      .expectOne('/api/factory/viewers/viewer/workspace')
      .flush({}, { status: 405, statusText: 'Method not allowed' });
    await failed;
  });
  it('paginates the existing native user directory without confusing an absent profile with an empty one', async () => {
    const users = api.users();
    http
      .expectOne('/api/userInfos/all?pageSize=100&page=0&sortProperty=email&sortOrder=ASC')
      .flush({ data: [{ id: { id: 'one' }, email: 'one@example.test' }], hasNext: true });
    await Promise.resolve();
    http
      .expectOne('/api/userInfos/all?pageSize=100&page=1&sortProperty=email&sortOrder=ASC')
      .flush({ data: [], hasNext: false });
    expect(await users).toHaveLength(1);
    const missing = api.load('viewer');
    http.expectOne(url).flush([]);
    expect(await missing).toBeNull();
    const explicit = api.load('viewer');
    http.expectOne(url).flush([{ key: 'viewerWorkspace', value: empty }]);
    expect(await explicit).toEqual(empty);
  });
});
