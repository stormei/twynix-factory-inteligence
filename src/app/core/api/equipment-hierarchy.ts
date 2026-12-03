import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import { AuthSession } from '../auth/auth-session.js';
import { ThingsBoardEntityData } from '../realtime/thingsboard-entity-data.js';
import {
  AREA_PURPOSES,
  placementIssue,
  samePlacement,
  type AreaPurpose,
  type EquipmentHierarchy,
  type HierarchyAsset,
} from '../../factory/model/equipment-hierarchy.js';
interface Relation {
  from: { id: string; entityType: string };
  to: { id: string; entityType: string };
  type: string;
  typeGroup?: string;
}
export interface LocationDetails {
  asset: {
    id: { id: string };
    name: string;
    label?: string;
    type: 'FACTORY' | 'AREA';
    [key: string]: unknown;
  };
  profile: Record<string, unknown> | null;
}
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
@Injectable({ providedIn: 'root' })
export class EquipmentHierarchyApi {
  private readonly http = inject(HttpClient);
  private readonly directory = inject(ThingsBoardEntityData);
  private readonly access = inject(AuthSession);
  private request<T>(read: import('rxjs').Observable<T>) {
    return firstValueFrom(read.pipe(timeout(15000)));
  }
  private checkId(id: string) {
    if (!uuid.test(id)) throw new Error('Invalid equipment identifier.');
  }
  private relations(id: string, direction: 'from' | 'to') {
    this.checkId(id);
    return this.request(
      this.http.get<Relation[]>('/api/relations', {
        params: new HttpParams()
          .set(direction + 'Id', id)
          .set(direction + 'Type', 'ASSET')
          .set('relationTypeGroup', 'COMMON'),
      }),
    );
  }
  async load(): Promise<EquipmentHierarchy> {
    const assets: HierarchyAsset[] = [];
    for (let page = 0; page < 100; page++) {
      const rows = await this.request(this.directory.loadEntityDirectory('ASSET', page, 100));
      for (const a of rows)
        if (a.type === 'FACTORY' || a.type === 'AREA' || a.type === 'MACHINE')
          assets.push({ id: a.id, name: a.label || a.name || 'Unnamed asset', type: a.type });
      if (rows.length < 100) break;
      if (page === 99) throw new Error('Location directory limit reached.');
    }
    const result: EquipmentHierarchy = { assets, links: [] };
    const containers = assets.filter((a) => a.type !== 'MACHINE');
    // Four independent reads at a time; no telemetry requests or subscriptions.
    for (let offset = 0; offset < containers.length; offset += 4)
      await Promise.all(
        containers.slice(offset, offset + 4).map(async (a) => {
          const relations = await this.relations(a.id, 'from');
          result.links.push(
            ...relations
              .filter(
                (r) => r.type === 'Contains' && r.to.entityType === 'ASSET' && r.from.id === a.id,
              )
              .map((r) => ({ parent: a.id, child: r.to.id })),
          );
          if (a.type === 'AREA') {
            const attrs = await this.request(
              this.http.get<Array<{ key: string; value: unknown }>>(
                `/api/plugins/telemetry/ASSET/${a.id}/values/attributes/SERVER_SCOPE`,
                { params: { keys: 'areaProfile' } },
              ),
            );
            let profile = attrs.find((v) => v.key === 'areaProfile')?.value;
            if (typeof profile === 'string') {
              try {
                profile = JSON.parse(profile);
              } catch {
                profile = null;
              }
            }
            if (
              profile &&
              typeof profile === 'object' &&
              'purpose' in profile &&
              AREA_PURPOSES.includes(profile.purpose as AreaPurpose)
            )
              a.purpose = profile.purpose as AreaPurpose;
          }
        }),
      );
    return result;
  }
  private async writable(id?: string) {
    if (!this.access.canConfigure() || (id && !(await this.access.canEditAsset(id))))
      throw new Error('Location changes require administrator access.');
  }
  async locationDetails(id: string): Promise<LocationDetails> {
    this.checkId(id);
    await this.writable(id);
    const asset = await this.request(this.http.get<LocationDetails['asset']>(`/api/asset/${id}`));
    if (asset.id?.id !== id || !['FACTORY', 'AREA'].includes(asset.type))
      throw new Error('Choose a site or area.');
    let profile: unknown = null;
    if (asset.type === 'AREA') {
      const attrs = await this.request(
        this.http.get<Array<{ key: string; value: unknown }>>(
          `/api/plugins/telemetry/ASSET/${id}/values/attributes/SERVER_SCOPE`,
          { params: { keys: 'areaProfile' } },
        ),
      );
      profile = attrs.find((a) => a.key === 'areaProfile')?.value ?? null;
      if (typeof profile === 'string') {
        try {
          profile = JSON.parse(profile);
        } catch {
          throw new Error('The saved area details could not be read.');
        }
      }
      if (
        profile !== null &&
        (typeof profile !== 'object' ||
          Array.isArray(profile) ||
          ('schemaVersion' in profile && profile.schemaVersion !== 1) ||
          ('purpose' in profile && !AREA_PURPOSES.includes(profile.purpose as AreaPurpose)))
      )
        throw new Error('The saved area profile is unsupported. It has not been changed.');
    }
    return { asset, profile: profile as Record<string, unknown> | null };
  }
  async updateLocation(
    expected: LocationDetails,
    displayName: string,
    purpose: AreaPurpose,
  ): Promise<void> {
    const id = expected.asset.id.id;
    if (!displayName.trim() || displayName.trim().length > 128)
      throw new Error('Enter a display name of up to 128 characters.');
    if (expected.asset.type === 'AREA' && !AREA_PURPOSES.includes(purpose))
      throw new Error('Choose an area purpose.');
    const current = await this.locationDetails(id);
    if (JSON.stringify(current) !== JSON.stringify(expected))
      throw new Error('Location details changed. Close and reopen the editor before trying again.');
    const label = displayName.trim();
    const rename = label !== (current.asset.label || current.asset.name);
    const changePurpose =
      current.asset.type === 'AREA' && purpose !== (current.profile?.['purpose'] ?? 'Production');
    if (!rename && !changePurpose) return;
    const profile = changePurpose
      ? { ...current.profile, schemaVersion: 1, purpose }
      : current.profile;
    try {
      if (rename) await this.request(this.http.post('/api/asset', { ...current.asset, label }));
      if (changePurpose)
        await this.request(
          this.http.post(`/api/plugins/telemetry/ASSET/${id}/SERVER_SCOPE`, {
            areaProfile: profile,
          }),
        );
      const saved = await this.locationDetails(id);
      if (
        saved.asset.name !== current.asset.name ||
        saved.asset.type !== current.asset.type ||
        (saved.asset.label || saved.asset.name) !== label ||
        JSON.stringify(saved.profile) !== JSON.stringify(profile)
      )
        throw new Error('Saved details could not be confirmed.');
    } catch (error) {
      throw new Error(
        `Location details may be partially saved. Close and reopen to review before retrying. ${error instanceof Error ? error.message : ''}`,
      );
    }
  }
  async create(
    name: string,
    type: 'FACTORY' | 'AREA',
    parentId = '',
    purpose: AreaPurpose = 'Production',
  ): Promise<string> {
    await this.writable();
    if (!this.access.canCreateAssets()) throw new Error('Creating locations is not permitted.');
    if (type !== 'FACTORY' && type !== 'AREA') throw new Error('Choose Site or Area.');
    if (type === 'FACTORY' && parentId)
      throw new Error('Sites are top-level locations. Create an area inside a site instead.');
    if (!name.trim() || name.trim().length > 128)
      throw new Error('Enter a name of up to 128 characters.');
    if (type === 'AREA') {
      this.checkId(parentId);
      await this.writable(parentId);
      const h = await this.load();
      if (!h.assets.some((a) => a.id === parentId && a.type !== 'MACHINE'))
        throw new Error('Choose an accessible site or area.');
      if (!AREA_PURPOSES.includes(purpose)) throw new Error('Choose an area purpose.');
    }
    const saved = await this.request(
      this.http.post<{ id: { id: string } }>('/api/asset', { name: name.trim(), type }),
    );
    const id = saved.id.id;
    this.checkId(id);
    try {
      if (type === 'AREA') {
        await this.request(
          this.http.post(`/api/plugins/telemetry/ASSET/${id}/SERVER_SCOPE`, {
            areaProfile: { schemaVersion: 1, purpose },
          }),
        );
        await this.move(id, parentId);
      }
      const h = await this.load();
      if (
        !h.assets.some(
          (a) =>
            a.id === id &&
            a.name === name.trim() &&
            a.type === type &&
            (type !== 'AREA' || a.purpose === purpose),
        )
      )
        throw new Error('Location readback failed.');
      return id;
    } catch (e) {
      throw new Error(
        `Location created (${id}), but setup could not be confirmed. Refresh before retrying. ${e instanceof Error ? e.message : ''}`,
      );
    }
  }
  async parentIds(childId: string): Promise<string[]> {
    return [
      ...new Set(
        (await this.relations(childId, 'to'))
          .filter((r) => r.type === 'Contains' && r.from.entityType === 'ASSET')
          .map((r) => r.from.id),
      ),
    ];
  }
  async move(
    childId: string,
    parentId: string,
    expectedParents?: readonly string[],
  ): Promise<void> {
    this.checkId(childId);
    this.checkId(parentId);
    await this.writable(childId);
    await this.writable(parentId);
    const h = await this.load();
    const issue = placementIssue(h, childId, parentId);
    if (issue) throw new Error(issue);
    const before = (await this.relations(childId, 'to')).filter(
      (r) => r.type === 'Contains' && r.from.entityType === 'ASSET',
    );
    if (
      expectedParents &&
      !samePlacement(
        expectedParents,
        before.map((r) => r.from.id),
      )
    )
      throw new Error(
        'Placement changed while this dialog was open. Refresh locations before trying again.',
      );
    for (const r of before) {
      if (!h.assets.some((a) => a.id === r.from.id))
        throw new Error('An existing parent is inaccessible; placement cannot be changed.');
      await this.writable(r.from.id);
    }
    if (before.length === 1 && before[0]?.from.id === parentId) return;
    const unchanged = (await this.relations(childId, 'to'))
      .filter((r) => r.type === 'Contains' && r.from.entityType === 'ASSET')
      .map((r) => r.from.id)
      .sort();
    if (
      !samePlacement(
        unchanged,
        before.map((r) => r.from.id),
      )
    )
      throw new Error('Placement changed. Refresh before trying again.');
    // Add first so a failed removal retains placement. Partial writes require explicit reconciliation.
    try {
      if (!before.some((r) => r.from.id === parentId))
        await this.request(
          this.http.post('/api/relation', {
            from: { id: parentId, entityType: 'ASSET' },
            to: { id: childId, entityType: 'ASSET' },
            type: 'Contains',
            typeGroup: 'COMMON',
          }),
        );
      const added = await this.relations(childId, 'to');
      if (!added.some((r) => r.type === 'Contains' && r.from.id === parentId))
        throw new Error('New placement could not be confirmed.');
      for (const old of before.filter((r) => r.from.id !== parentId))
        await this.request(
          this.http.delete('/api/relation', {
            params: {
              fromId: old.from.id,
              fromType: 'ASSET',
              toId: childId,
              toType: 'ASSET',
              relationType: 'Contains',
              relationTypeGroup: 'COMMON',
            },
          }),
        );
      const after = (await this.relations(childId, 'to')).filter(
        (r) => r.type === 'Contains' && r.from.entityType === 'ASSET',
      );
      if (after.length !== 1 || after[0]?.from.id !== parentId)
        throw new Error('Placement readback failed.');
    } catch (e) {
      throw new Error(
        `Placement may be partially saved. Refresh and review before retrying. ${e instanceof Error ? e.message : ''}`,
      );
    }
  }
}
