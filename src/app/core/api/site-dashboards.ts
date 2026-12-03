import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import { AuthSession } from '../auth/auth-session';
import { EquipmentHierarchyApi } from './equipment-hierarchy';
import { ThingsBoardFactoryApi } from './thingsboard-factory-api';
import {
  parseSitePresentation,
  siteAssetIds,
  dashboardAssetIds,
  validateSiteBindings,
  type SitePresentation,
} from '../../factory/model/site-dashboards';
import { readJsonValue } from '../../factory/model/factory-model-validator';
import type { FactoryAsset } from '../../factory/model/factory-model';

function canonical(v: unknown): string {
  if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
  if (v && typeof v === 'object')
    return (
      '{' +
      Object.entries(v)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, x]) => JSON.stringify(k) + ':' + canonical(x))
        .join(',') +
      '}'
    );
  return JSON.stringify(v) ?? 'undefined';
}
export interface LoadedSitePresentation {
  raw: Record<string, unknown> | null;
  value: SitePresentation;
}
@Injectable({ providedIn: 'root' })
export class SiteDashboardsApi {
  private http = inject(HttpClient);
  private access = inject(AuthSession);
  private hierarchy = inject(EquipmentHierarchyApi);
  private factory = inject(ThingsBoardFactoryApi);
  private async checkSite(id: string) {
    if (!/^[a-f0-9-]{36}$/i.test(id)) throw new Error('Invalid site.');
    const rows = await firstValueFrom(
      this.http
        .get<Array<{ id: { id: string } | string; type: string }>>('/api/assets', {
          params: { assetIds: id },
        })
        .pipe(timeout(15000)),
    );
    if (
      !rows.some((a) => (typeof a.id === 'string' ? a.id : a.id.id) === id && a.type === 'FACTORY')
    )
      throw new Error('Site unavailable to this account.');
  }
  async load(id: string): Promise<LoadedSitePresentation> {
    await this.checkSite(id);
    const attrs = await firstValueFrom(
      this.http
        .get<Array<{ key: string; value: unknown }>>(
          `/api/plugins/telemetry/ASSET/${id}/values/attributes/SERVER_SCOPE`,
          { params: { keys: 'presentation' } },
        )
        .pipe(timeout(15000)),
    );
    const raw = readJsonValue(attrs.find((a) => a.key === 'presentation')?.value);
    if (raw !== undefined && raw !== null && (typeof raw !== 'object' || Array.isArray(raw)))
      throw new Error('Site presentation is invalid; existing data was retained.');
    const object = (raw ?? null) as Record<string, unknown> | null;
    return { raw: object, value: parseSitePresentation(object?.['siteDashboards']) };
  }
  async save(
    id: string,
    value: SitePresentation,
    expected: LoadedSitePresentation,
  ): Promise<LoadedSitePresentation> {
    const token = this.access.accessToken;
    if (!(await this.access.canEditAsset(id))) throw new Error('You cannot edit this site.');
    const parsed = parseSitePresentation(value);
    const h = await this.hierarchy.load(),
      allowed = siteAssetIds(h, id);
    const models = new Map<string, FactoryAsset>();
    const ids = [
      ...new Set(
        parsed.dashboards.flatMap((d) => d.widgets.flatMap((w) => (w.assetId ? [w.assetId] : []))),
      ),
    ];
    if (ids.some((id) => !allowed.has(id)))
      throw new Error('A widget asset is outside the configured site.');
    for (let i = 0; i < ids.length; i += 4)
      await Promise.all(
        ids
          .slice(i, i + 4)
          .map(async (assetId) =>
            models.set(
              assetId,
              await firstValueFrom(this.factory.loadMachine(assetId).pipe(timeout(15000))),
            ),
          ),
      );
    for (const d of parsed.dashboards)
      validateSiteBindings(
        { ...parsed, dashboards: [d], defaultDashboardId: d.id },
        dashboardAssetIds(h, id, d),
        models,
      );

    const before = await this.load(id);
    if (canonical(before.raw) !== canonical(expected.raw))
      throw new Error('Site dashboards changed. Reopen before saving.');
    if (token !== this.access.accessToken || !(await this.access.canEditAsset(id)))
      throw new Error('Access changed. Sign in again.');
    const presentation = { ...before.raw, siteDashboards: parsed };
    if (new TextEncoder().encode(JSON.stringify(presentation)).length > 180000)
      throw new Error('Site presentation exceeds the 180 KB limit.');
    await firstValueFrom(
      this.http
        .post(`/api/plugins/telemetry/ASSET/${id}/SERVER_SCOPE`, { presentation })
        .pipe(timeout(15000)),
    );
    const saved = await this.load(id);
    if (canonical(saved.raw) !== canonical(presentation))
      throw new Error('Save could not be confirmed. Reopen before retrying.');
    return saved;
  }
}
