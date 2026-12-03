import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import {
  dashboardDirectoryQuery,
  type DashboardOwner,
} from '../../factory/model/dashboard-library';
@Injectable({ providedIn: 'root' })
export class DashboardLibraryApi {
  private readonly http = inject(HttpClient);
  async load(type: 'MACHINE' | 'FACTORY', ids?: readonly string[]): Promise<DashboardOwner[]> {
    if (ids && !ids.length) return [];
    const owners: DashboardOwner[] = [];
    for (let page = 0; page < 100; page++) {
      const result = await firstValueFrom(
        this.http
          .post<{ data: unknown[]; hasNext: boolean }>(
            '/api/entitiesQuery/find',
            dashboardDirectoryQuery(type, page, ids),
          )
          .pipe(timeout(15000)),
      );
      if (
        !Array.isArray(result.data) ||
        typeof result.hasNext !== 'boolean' ||
        (result.hasNext && !result.data.length)
      )
        throw new Error('Invalid dashboard directory page.');
      for (const raw of result.data) {
        const r = raw as {
          entityId?: { id?: string };
          latest?: {
            ENTITY_FIELD?: Record<string, { value?: unknown }>;
            SERVER_ATTRIBUTE?: Record<string, { value?: unknown }>;
          };
        };
        const fields = r.latest?.ENTITY_FIELD;
        const id = r.entityId?.id;
        if (
          !id ||
          !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id) ||
          fields?.['type']?.value !== type
        )
          throw new Error('Invalid dashboard owner.');
        const name = fields?.['label']?.value || fields?.['name']?.value;
        if (typeof name !== 'string' || !name)
          throw new Error('Dashboard owner name is unavailable.');
        owners.push({
          id,
          name,
          type,
          presentation: r.latest?.SERVER_ATTRIBUTE?.['presentation']?.value ?? null,
        });
      }
      if (!result.hasNext) return owners;
    }
    throw new Error('Dashboard directory limit reached.');
  }
}
