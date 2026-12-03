import { AuthSession } from '../auth/auth-session.js';
import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import { ThingsBoardEntityData } from '../realtime/thingsboard-entity-data';
import { parseFloorPlan, emptyFloorPlan, type FloorPlan } from '../../factory/model/floor-plan';
@Injectable({ providedIn: 'root' })
export class FloorPlans {
  private readonly access = inject(AuthSession);
  private readonly http = inject(HttpClient);
  private readonly directory = inject(ThingsBoardEntityData);
  private get<T>(url: string) {
    return firstValueFrom(this.http.get<T>(url).pipe(timeout(15000)));
  }
  async list() {
    const rows = [];
    for (let page = 0; page < 100; page++) {
      const batch = await firstValueFrom(
        this.directory.loadEntityDirectory('ASSET', page, 100, 'FACTORY'),
      );
      rows.push(...batch);
      if (batch.length < 100) return rows;
    }
    throw new Error('Factory directory limit reached.');
  }
  async load(id: string) {
    if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id))
      throw new Error('Choose a factory.');
    const asset = await this.get<Array<{ type: string }>>('/api/assets?assetIds=' + id);
    if (asset.length !== 1 || asset[0]?.type !== 'FACTORY') throw new Error('Factory unavailable.');
    const attrs = await this.get<Array<{ key: string; value: unknown }>>(
      `/api/plugins/telemetry/ASSET/${id}/values/attributes/SERVER_SCOPE?keys=floorPlan`,
    );
    return parseFloorPlan(attrs.find((a) => a.key === 'floorPlan')?.value ?? emptyFloorPlan());
  }
  async canEdit() {
    return this.access.canConfigure();
  }
  async create(name: string) {
    if (!this.access.canConfigure() || !this.access.canCreateAssets())
      throw new Error('Creating factories is not permitted.');
    if (!name.trim() || name.trim().length > 128)
      throw new Error('Enter a factory name (up to 128 characters).');
    return firstValueFrom(
      this.http
        .post<{ id: { id: string }; name: string }>('/api/asset', {
          name: name.trim(),
          type: 'FACTORY',
        })
        .pipe(timeout(20000)),
    );
  }
  async save(id: string, draft: FloorPlan, base: FloorPlan) {
    if (!this.access.canConfigure() || !(await this.access.canEditAsset(id)))
      throw new Error('Editing this layout is not permitted.');
    const current = await this.load(id);
    if (JSON.stringify(current) !== JSON.stringify(base))
      throw new Error('Layout changed. Your draft is retained; reload before saving.');
    const next = parseFloorPlan({ ...draft, revision: base.revision + 1 });
    await firstValueFrom(
      this.http
        .post(`/api/plugins/telemetry/ASSET/${id}/SERVER_SCOPE`, { floorPlan: next })
        .pipe(timeout(20000)),
    );
    const readback = await this.load(id);
    if (JSON.stringify(next) !== JSON.stringify(readback))
      throw new Error('Save could not be confirmed. Reload to review the stored layout.');
    return readback;
  }
}
