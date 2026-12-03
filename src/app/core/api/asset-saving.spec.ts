import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { describe, it, beforeEach, afterEach, expect } from 'vitest';
import { ThingsBoardFactoryApi } from './thingsboard-factory-api';
import { ThingsBoardEntityData } from '../realtime/thingsboard-entity-data';
import type { FactoryModel } from '../../factory/model/factory-model';

const id = '11111111-1111-4111-8111-111111111111';
const native = {
  id: { id, entityType: 'ASSET' },
  name: 'M1',
  label: 'Mill',
  type: 'MACHINE',
  additionalInfo: { keep: 'native metadata' },
  assetProfileId: { id: 'profile' },
};
const model: FactoryModel = {
  schemaVersion: 1,
  identity: { manufacturer: 'Existing', attributes: { floor: 1 } },
  telemetry: [],
  capabilities: {},
  presentation: { dashboards: [], launchDashboard: null },
};
const attributesUrl = `/api/plugins/telemetry/ASSET/${id}/SERVER_SCOPE`;

describe('asset persistence through native HTTP', () => {
  let http: HttpTestingController;
  let api: ThingsBoardFactoryApi;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ThingsBoardEntityData, useValue: {} },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(ThingsBoardFactoryApi);
  });
  afterEach(() => http.verify());
  function readback(value = model, name = 'M1') {
    http.expectOne(`/api/assets?assetIds=${id}`).flush([{ ...native, name }]);
    http
      .expectOne((request) => request.url.endsWith('/values/attributes/SERVER_SCOPE'))
      .flush(Object.entries(value).map(([key, value]) => ({ key, value })));
  }
  it('preserves native metadata and all unrelated model fields while verifying an update', async () => {
    const result = firstValueFrom(
      api.saveMachine({ id, name: 'M1', label: 'Mill', type: 'MACHINE', model }),
    );
    http.expectOne(`/api/assets?assetIds=${id}`).flush([native]);
    const asset = http.expectOne('/api/asset');
    expect(asset.request.method).toBe('POST');
    expect(asset.request.body).toEqual(native);
    asset.flush(native);
    const write = http.expectOne(attributesUrl);
    expect(write.request.body).toEqual(model);
    write.flush(null);
    let settled = false;
    void result.then(() => (settled = true));
    await Promise.resolve();
    expect(settled).toBe(false);
    readback();
    expect((await result).model).toEqual(model);
  });
  it('reports an attribute write failure without claiming success or deleting an existing asset', async () => {
    const result = firstValueFrom(
      api.saveMachine({ id, name: 'M1', label: 'Mill', type: 'MACHINE', model }),
    );
    const rejected = expect(result).rejects.toMatchObject({ status: 403 });
    http.expectOne(`/api/assets?assetIds=${id}`).flush([native]);
    http.expectOne('/api/asset').flush(native);
    http
      .expectOne(attributesUrl)
      .flush({ message: 'Denied' }, { status: 403, statusText: 'Forbidden' });
    await rejected;
    http.expectNone((request) => request.method === 'DELETE');
  });
  it('retains a created asset ID when write readback disagrees, instead of deleting it', async () => {
    const result = firstValueFrom(
      api.saveMachine({ name: 'M1', label: 'Mill', type: 'MACHINE', model }),
    );
    const rejected = expect(result).rejects.toThrow(`Machine ${id} was written`);
    http.expectOne('/api/asset').flush(native);
    http.expectOne(attributesUrl).flush(null);
    readback({ ...model, identity: { manufacturer: 'Unexpected' } });
    await rejected;
    http.expectNone((request) => request.method === 'DELETE');
  });
  it('saves only presentation and retains dashboard references when changing the asset image', async () => {
    const presentation = {
      ...model.presentation,
      image:
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
    };
    const result = firstValueFrom(
      api.saveMachinePresentation(id, presentation, model.presentation),
    );
    readback();
    const write = http.expectOne(attributesUrl);
    expect(write.request.body).toEqual({ presentation });
    write.flush(null);
    readback({ ...model, presentation });
    await result;
    http.expectNone('/api/asset');
  });
  it('rejects stale presentation before issuing any write', async () => {
    const result = firstValueFrom(
      api.saveMachinePresentation(id, model.presentation, model.presentation),
    );
    const rejected = expect(result).rejects.toThrow('changed since opening');
    readback({ ...model, presentation: { dashboards: [] } });
    await rejected;
    http.expectNone((request) => request.method === 'POST');
  });
});
