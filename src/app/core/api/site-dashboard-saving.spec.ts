import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SiteDashboardsApi, type LoadedSitePresentation } from './site-dashboards';
import { AuthSession } from '../auth/auth-session';
import { EquipmentHierarchyApi } from './equipment-hierarchy';
import { ThingsBoardFactoryApi } from './thingsboard-factory-api';

const id = '11111111-1111-4111-8111-111111111111';
const value: LoadedSitePresentation['value'] = {
  schemaVersion: 1,
  defaultDashboardId: 'main',
  dashboards: [
    { id: 'main', schemaVersion: 2, name: 'Workshop', scope: { kind: 'site' }, widgets: [] },
  ],
};
const expected: LoadedSitePresentation = {
  raw: { keep: { nested: 'original' }, siteDashboards: value },
  value,
};
describe('Site dashboard native presentation persistence', () => {
  let http: HttpTestingController;
  let api: SiteDashboardsApi;
  const canEdit = vi.fn();
  beforeEach(() => {
    canEdit.mockReset().mockResolvedValue(true);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthSession, useValue: { canEditAsset: canEdit, accessToken: 'test-only' } },
        {
          provide: EquipmentHierarchyApi,
          useValue: {
            load: async () => ({ assets: [{ id, name: 'Workshop', type: 'FACTORY' }], links: [] }),
          },
        },
        { provide: ThingsBoardFactoryApi, useValue: {} },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(SiteDashboardsApi);
  });
  afterEach(() => http.verify());
  async function read(raw: Record<string, unknown>) {
    const identity = await vi.waitFor(() => http.expectOne(`/api/assets?assetIds=${id}`));
    identity.flush([{ id: { id }, type: 'FACTORY' }]);
    const attributes = await vi.waitFor(() =>
      http.expectOne((r) => r.url.endsWith('/values/attributes/SERVER_SCOPE')),
    );
    expect(attributes.request.params.get('keys')).toBe('presentation');
    attributes.flush([{ key: 'presentation', value: raw }]);
  }
  it('merges only siteDashboards into the original presentation and waits for confirmed readback', async () => {
    const updated = {
      ...structuredClone(value),
      dashboards: [{ ...value.dashboards[0], name: 'Renamed' }],
    };
    let done = false;
    const result = api.save(id, updated, structuredClone(expected));
    void result.then(() => (done = true));
    await read(expected.raw!);
    const write = await vi.waitFor(() =>
      http.expectOne(`/api/plugins/telemetry/ASSET/${id}/SERVER_SCOPE`),
    );
    expect(write.request.method).toBe('POST');
    expect(write.request.body).toEqual({
      presentation: { keep: { nested: 'original' }, siteDashboards: updated },
    });
    write.flush(null);
    expect(done).toBe(false);
    await read({ keep: { nested: 'original' }, siteDashboards: updated });
    expect((await result).value).toEqual(updated);
    expect(canEdit).toHaveBeenCalledTimes(2);
  });
  it('rejects stale expected presentation before issuing a write', async () => {
    const result = api.save(id, structuredClone(value), structuredClone(expected));
    const rejection = expect(result).rejects.toThrow(
      'Site dashboards changed. Reopen before saving.',
    );
    await read({ ...expected.raw, keep: { nested: 'changed elsewhere' } });
    await rejection;
    http.expectNone((r) => r.method === 'POST');
  });
  it('requires native Site edit permission before any persistence request', async () => {
    canEdit.mockResolvedValue(false);
    await expect(api.save(id, structuredClone(value), structuredClone(expected))).rejects.toThrow(
      'You cannot edit this site.',
    );
    http.expectNone(() => true);
  });
  it('reports an unconfirmed write rather than claiming save success', async () => {
    const result = api.save(id, structuredClone(value), structuredClone(expected));
    const rejection = expect(result).rejects.toThrow(
      'Save could not be confirmed. Reopen before retrying.',
    );
    await read(expected.raw!);
    (
      await vi.waitFor(() => http.expectOne(`/api/plugins/telemetry/ASSET/${id}/SERVER_SCOPE`))
    ).flush(null);
    await read({ ...expected.raw, keep: 'unexpected readback' });
    await rejection;
  });
});
