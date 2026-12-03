import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Subject } from 'rxjs';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { MachineAlarmsApi } from './machine-alarms';
const asset = '11111111-1111-4111-8111-111111111111';
const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const alarm = {
  id: { id },
  type: 'Temperature',
  severity: 'MAJOR',
  status: 'ACTIVE_ACK',
  startTs: 1000,
  endTs: 0,
  createdTime: 1000,
  ackTs: 2000,
};
describe('Native alarm transport', () => {
  let api: MachineAlarmsApi, http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(MachineAlarmsApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('sends filtering and bounded history to ThingsBoard before pagination without writing attributes', async () => {
    const loading = api.load(asset, 'ANY', 3, 100, 200, { search: ' pressure ', sort: 'severity' });
    const request = http.expectOne((r) => r.url === '/api/alarm/ASSET/' + asset);
    expect(request.request.method).toBe('GET');
    expect(
      Object.fromEntries(
        request.request.params.keys().map((k) => [k, request.request.params.get(k)]),
      ),
    ).toEqual({
      pageSize: '50',
      page: '3',
      searchStatus: 'ANY',
      sortProperty: 'severity',
      sortOrder: 'ASC',
      fetchOriginator: 'true',
      textSearch: 'pressure',
      startTime: '100',
      endTime: '200',
    });
    request.flush({ data: [alarm], hasNext: false, totalElements: 1 });
    expect((await loading).data).toEqual([alarm]);
  });
  it('waits for native acknowledgement readback and rejects an unconfirmed result', async () => {
    let finished = false;
    const ack = api.acknowledge(id);
    void ack.then(() => (finished = true));
    const post = http.expectOne('/api/alarm/' + id + '/ack');
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual({});
    post.flush({});
    expect(finished).toBe(false);
    const read = await vi.waitFor(() => http.expectOne('/api/alarm/' + id));
    expect(read.request.method).toBe('GET');
    read.flush(alarm);
    await ack;
    expect(finished).toBe(true);
    const retry = api.acknowledge(id);
    const assertion = expect(retry).rejects.toThrow('could not be confirmed');
    http.expectOne('/api/alarm/' + id + '/ack').flush({});
    (await vi.waitFor(() => http.expectOne('/api/alarm/' + id))).flush({
      ...alarm,
      status: 'ACTIVE_UNACK',
    });
    await assertion;
  });
  it('cancels the native read and rejects malformed native pages', async () => {
    const cancel = new Subject<void>();
    const read = api.load(asset, 'ACTIVE', 0, undefined, undefined, {}, cancel);
    const rejected = expect(read).rejects.toThrow();
    const request = http.expectOne((r) => r.url === '/api/alarm/ASSET/' + asset);
    cancel.next();
    expect(request.cancelled).toBe(true);
    await rejected;
    const malformed = api.load(asset, 'ACTIVE', 0);
    const invalid = expect(malformed).rejects.toThrow('Invalid alarm page');
    http
      .expectOne((r) => r.url === '/api/alarm/ASSET/' + asset)
      .flush({ data: [], hasNext: false, totalElements: -1 });
    await invalid;
  });
});
