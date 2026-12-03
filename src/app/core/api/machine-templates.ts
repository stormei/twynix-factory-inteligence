import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import { ThingsBoardEntityData } from '../realtime/thingsboard-entity-data.js';
import { ThingsBoardFactoryApi } from './thingsboard-factory-api.js';
import { parseFactoryModel, readJsonValue } from '../../factory/model/factory-model-validator.js';
import {
  machineTemplateModel,
  exportMachineTemplate,
  instantiateMachineTemplate,
  type TemplateBinding,
} from '../../factory/model/machine-template.js';
import type { FactoryModel } from '../../factory/model/factory-model.js';

@Injectable({ providedIn: 'root' })
export class MachineTemplates {
  private readonly http = inject(HttpClient);
  private readonly directory = inject(ThingsBoardEntityData);
  private readonly machines = inject(ThingsBoardFactoryApi);
  async list() {
    const rows = [];
    for (let page = 0; page < 100; page++) {
      const batch = await firstValueFrom(
        this.directory
          .loadEntityDirectory('ASSET', page, 100, 'MACHINE_TEMPLATE')
          .pipe(timeout(20000)),
      );
      rows.push(...batch);
      if (batch.length < 100) return rows;
    }
    throw new Error('Too many templates. Narrow the template directory in ThingsBoard.');
  }
  async load(id: string): Promise<FactoryModel> {
    const assets = await firstValueFrom(
      this.http.get<Array<{ type: string }>>('/api/assets', {
        params: new HttpParams().set('assetIds', id),
      }),
    );
    if (assets.length !== 1 || assets[0]?.type !== 'MACHINE_TEMPLATE')
      throw new Error('Asset template is unavailable.');
    const attributes = await firstValueFrom(
      this.http.get<Array<{ key: string; value: unknown }>>(
        `/api/plugins/telemetry/ASSET/${encodeURIComponent(id)}/values/attributes/SERVER_SCOPE`,
        {
          params: new HttpParams().set(
            'keys',
            'schemaVersion,identity,telemetry,capabilities,presentation',
          ),
        },
      ),
    );
    return machineTemplateModel(
      parseFactoryModel(Object.fromEntries(attributes.map((a) => [a.key, readJsonValue(a.value)]))),
    );
  }
  async saveFromMachine(id: string, name: string): Promise<void> {
    if (!name.trim() || name.trim().length > 128)
      throw new Error('Enter a template name (up to 128 characters).');
    const source = await firstValueFrom(this.machines.loadMachine(id));
    const model = machineTemplateModel(source.model);
    const asset = await firstValueFrom(
      this.http.post<{ id: { id: string } }>('/api/asset', {
        name: name.trim(),
        type: 'MACHINE_TEMPLATE',
      }),
    );
    const templateId = asset.id.id;
    try {
      await firstValueFrom(
        this.http.post(`/api/plugins/telemetry/ASSET/${templateId}/SERVER_SCOPE`, model),
      );
      const saved = await this.load(templateId);
      if (JSON.stringify(saved) !== JSON.stringify(model))
        throw new Error('Template readback differs.');
    } catch {
      throw new Error(
        `Template ${templateId} was created but could not be verified. Check it before creating another.`,
      );
    }
  }
  async export(id: string) {
    const machine = await firstValueFrom(this.machines.loadMachine(id));
    return exportMachineTemplate(machine.label || machine.name, machine.model);
  }
  async create(
    templateId: string,
    name: string,
    label: string,
    bindings: TemplateBinding[],
    imported?: FactoryModel,
  ) {
    if (!name.trim() || name.trim().length > 128)
      throw new Error('Enter a technical name (up to 128 characters).');
    const template = templateId ? await this.load(templateId) : imported;
    if (!template) throw new Error('Choose an asset template.');
    const model = instantiateMachineTemplate(template, bindings);
    await Promise.all(
      model.telemetry.map(async (signal) => {
        const source = await firstValueFrom(this.machines.resolveTelemetryEntity(signal, ''));
        const keys = await firstValueFrom(
          this.machines.listTelemetryKeys({ ...source, name: signal.name }),
        );
        if (!keys.includes(signal.key))
          throw new Error(
            `The selected source for ${signal.name} is unavailable. Choose it again.`,
          );
      }),
    );
    const machine = await firstValueFrom(
      this.machines.saveMachine({ type: 'MACHINE', name: name.trim(), label: label.trim(), model }),
    );
    let warning = '';
    try {
      if (!templateId) return { machine, warning };
      const relation = {
        from: { id: machine.id, entityType: 'ASSET' },
        to: { id: templateId, entityType: 'ASSET' },
        type: 'UsesTemplate',
        typeGroup: 'COMMON',
      };
      await firstValueFrom(this.http.post('/api/relation', relation));
      const saved = await firstValueFrom(
        this.http.get<Array<{ to?: { id?: string }; type?: string }>>('/api/relations', {
          params: new HttpParams()
            .set('fromId', machine.id)
            .set('fromType', 'ASSET')
            .set('relationTypeGroup', 'COMMON'),
        }),
      );
      if (!saved.some((r) => r.type === 'UsesTemplate' && r.to?.id === templateId))
        throw new Error('Relation readback failed.');
    } catch {
      warning = 'Asset created, but template provenance could not be confirmed.';
    }
    return { machine, warning };
  }
}
