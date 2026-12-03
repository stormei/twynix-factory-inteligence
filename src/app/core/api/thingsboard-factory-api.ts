import {
  loadMachineCalculatedFields,
  type CalculatedFieldRecord,
} from './calculated-field-query.js';
import { machineReadRetry } from './machine-read-recovery.js';
import type { AvailabilityReading } from '../../factory/model/availability-report.js';
import {
  parseProductionCalendar,
  validateCalendarChange,
  type ProductionCalendar,
} from '../../factory/model/production-calendar.js';
import { numericHistorySamples } from '../../factory/model/numeric-history.js';
import { HttpClient, HttpParams, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, forkJoin, map, Observable, of, retry, switchMap, throwError } from 'rxjs';
import type {
  FactoryAsset,
  FactoryModel,
  TelemetryDefinition,
  TelemetryDataType,
} from '../../factory/model/factory-model.js';
import {
  buildMachineStateCalculatedField,
  findMachineStateCalculatedField,
  buildMachineStateTestExpression,
  machineStateTestValue,
  parseMachineStateCalculatedField,
  parseMachineStateCalculatedFieldSource,
  type MachineStateMapping,
} from '../../factory/model/machine-state-calculation.js';
import { parseFactoryModel, readJsonValue } from '../../factory/model/factory-model-validator.js';
import {
  stateHistorySamples,
  type HistoricalStatePoint,
} from '../../factory/model/state-history.js';
import { ThingsBoardEntityData } from '../realtime/thingsboard-entity-data.js';
import type { TelemetryEntity } from '../realtime/telemetry-subscriptions.js';

export interface MachineListItem {
  id: string;
  name: string;
  label?: string;
}

export interface TelemetrySource {
  id: string;
  name: string;
  label?: string;
  entityType: 'ASSET' | 'DEVICE' | 'ENTITY_VIEW';
}

export interface TelemetryKeyValue {
  key: string;
  value: string;
  timestamp: number;
  dataType?: TelemetryDataType;
}

export interface TelemetryPoint {
  value: boolean | number | string;
  timestamp: number;
}

export interface MachineActivityReading {
  signal: TelemetryDefinition | null;
  label: string;
  point: TelemetryPoint | null;
  source: TelemetryEntity | null;
}

export interface MachineStateReading {
  signal: TelemetryDefinition | null;
  point: TelemetryPoint | null;
  source: TelemetryEntity | null;
}

export interface MachineStateHistory {
  samples: HistoricalStatePoint[];
  limited: boolean;
}

export interface MachineMeasurementReading {
  signal: TelemetryDefinition;
  point: TelemetryPoint | null;
  source: TelemetryEntity | null;
  error?: string;
}

interface ThingsBoardAsset {
  id: string | { id?: string };
  name: string;
  label?: string;
  type: string;
  [key: string]: unknown;
}

interface Page<T> {
  data: T[];
  totalElements?: number;
  hasNext?: boolean;
}

interface KeyValueAttribute {
  key: string;
  value: unknown;
}

interface LatestTelemetryPoint {
  ts: number;
  value: unknown;
}

export interface SavedMachineStateMapping {
  id?: string;
  mapping: MachineStateMapping;
  warning?: string;
}

type ThingsBoardEntityType = 'ASSET' | 'DEVICE' | 'ENTITY_VIEW';

@Injectable({ providedIn: 'root' })
export class ThingsBoardFactoryApi {
  private readonly http = inject(HttpClient);
  private readonly entityData = inject(ThingsBoardEntityData);

  listMachines(page = 0, pageSize = 100, textSearch = ''): Observable<MachineListItem[]> {
    return this.entityData.loadMachineDirectory(page, pageSize, textSearch).pipe(
      map((rows) =>
        rows.map((machine) => ({
          id: machine.id,
          name: machine.name ?? machine.id,
          ...(machine.label ? { label: machine.label } : {}),
        })),
      ),
    );
  }

  listTelemetryDevices(page = 0, pageSize = 50): Observable<TelemetrySource[]> {
    return this.entityData.loadEntityDirectory('DEVICE', page, pageSize).pipe(
      map((devices) =>
        devices.map((device) => ({
          id: device.id,
          name: device.name ?? device.id,
          ...(device.label ? { label: device.label } : {}),
          entityType: 'DEVICE' as const,
        })),
      ),
    );
  }

  listTelemetryEntityViews(page = 0, pageSize = 100): Observable<TelemetrySource[]> {
    return this.entityData.loadEntityDirectory('ENTITY_VIEW', page, pageSize).pipe(
      map((rows) =>
        rows.map((row) => ({
          id: row.id,
          name: row.name ?? row.id,
          ...(row.label ? { label: row.label } : {}),
          entityType: 'ENTITY_VIEW' as const,
        })),
      ),
    );
  }

  listTelemetryAssets(page = 0, pageSize = 50): Observable<TelemetrySource[]> {
    return this.entityData.loadEntityDirectory('ASSET', page, pageSize).pipe(
      map((assets) =>
        assets.map((asset) => ({
          id: asset.id,
          name: asset.name ?? asset.id,
          ...(asset.label ? { label: asset.label } : {}),
          entityType: 'ASSET' as const,
        })),
      ),
    );
  }

  listTelemetryKeys(source: TelemetrySource): Observable<string[]> {
    return this.http
      .get<unknown>(
        `/api/plugins/telemetry/${source.entityType}/${encodeURIComponent(source.id)}/keys/timeseries`,
      )
      .pipe(
        map((response) => {
          const values = Array.isArray(response) ? response : [];
          return [
            ...new Set(
              values.filter(
                (value): value is string => typeof value === 'string' && value.length > 0,
              ),
            ),
          ].sort((left, right) => left.localeCompare(right, undefined, { sensitivity: 'base' }));
        }),
      );
  }

  loadDailyAvailability(
    machineId: string,
    start: number,
    end: number,
  ): Observable<AvailabilityReading[]> {
    return this.http
      .get<Record<string, LatestTelemetryPoint[]>>(
        `/api/plugins/telemetry/ASSET/${encodeURIComponent(machineId)}/values/timeseries`,
        {
          params: new HttpParams()
            .set('keys', 'availabilityDailyReport')
            .set('startTs', start)
            .set('endTs', end)
            .set('agg', 'NONE')
            .set('orderBy', 'DESC')
            .set('limit', 100),
        },
      )
      .pipe(
        map((values) =>
          (values['availabilityDailyReport'] ?? []).map((p) => ({
            value: p.value,
            timestamp: p.ts,
          })),
        ),
      );
  }
  loadShiftAvailability(
    machineId: string,
    start: number,
    end: number,
  ): Observable<AvailabilityReading[]> {
    return this.http
      .get<Record<string, LatestTelemetryPoint[]>>(
        `/api/plugins/telemetry/ASSET/${encodeURIComponent(machineId)}/values/timeseries`,
        {
          params: new HttpParams()
            .set('keys', 'availabilityShiftReport')
            .set('startTs', start)
            .set('endTs', end)
            .set('agg', 'NONE')
            .set('orderBy', 'DESC')
            .set('limit', 400),
        },
      )
      .pipe(
        map((values) =>
          (values['availabilityShiftReport'] ?? []).map((p) => ({
            value: p.value,
            timestamp: p.ts,
          })),
        ),
      );
  }

  loadAvailability(machineId: string): Observable<AvailabilityReading | null> {
    return this.http
      .get<Record<string, LatestTelemetryPoint[]>>(
        `/api/plugins/telemetry/ASSET/${encodeURIComponent(machineId)}/values/timeseries`,
        { params: new HttpParams().set('keys', 'availabilitySummary') },
      )
      .pipe(
        map((values) => {
          const point = values['availabilitySummary']?.[0];
          return point && Number.isFinite(point.ts)
            ? { value: point.value, timestamp: point.ts }
            : null;
        }),
      );
  }

  latestTelemetryKey(source: TelemetrySource, key: string): Observable<TelemetryKeyValue | null> {
    const params = new HttpParams().set('keys', key);
    return this.http
      .get<Record<string, LatestTelemetryPoint[]>>(
        `/api/plugins/telemetry/${source.entityType}/${encodeURIComponent(source.id)}/values/timeseries`,
        { params },
      )
      .pipe(
        map((values) => {
          const point = values[key]?.[0];
          if (!point || !Number.isFinite(point.ts)) return null;
          const parsed = readJsonValue(point.value);
          return {
            key,
            value: String(parsed ?? point.value),
            timestamp: point.ts,
            ...(typeof parsed === 'boolean'
              ? { dataType: 'boolean' as const }
              : typeof parsed === 'number'
                ? {
                    dataType: Number.isInteger(parsed) ? ('integer' as const) : ('number' as const),
                  }
                : typeof parsed === 'string'
                  ? { dataType: 'string' as const }
                  : {}),
          };
        }),
      );
  }

  loadMachineStateMapping(machineId: string): Observable<SavedMachineStateMapping | null> {
    return this.machineStateCalculatedFields(machineId).pipe(
      switchMap((page) => {
        const field = findMachineStateCalculatedField(page.data ?? []);
        if (!field) return of(null);
        const restored = parseMachineStateCalculatedField(field);
        if (!restored) {
          const configuration = isRecord(field.configuration) ? field.configuration : {};
          if (
            typeof configuration['expression'] !== 'string' &&
            typeof configuration['script'] !== 'string'
          ) {
            const source = parseMachineStateCalculatedFieldSource(field);
            if (source) {
              const telemetrySource: TelemetrySource = {
                id: source.entityId,
                name: source.entityId,
                entityType: source.entityType,
              };
              return this.latestTelemetryKey(telemetrySource, source.key).pipe(
                map((point) => {
                  if (!point?.dataType)
                    throw new Error(
                      'The state mapping was not stored. The source is restored; select its latest value, add the mapping rows, test, and save.',
                    );
                  return {
                    id: this.calculatedFieldId(field.id),
                    mapping: { source: { ...source, dataType: point.dataType }, mappings: [] },
                    warning:
                      'ThingsBoard did not store the mapping expression. The source is restored; add the value-to-state rows, test, and save once.',
                  };
                }),
              );
            }
            throw new Error(
              'ThingsBoard saved this calculated field without its expression, so the value-to-state mapping was not stored. Re-enter the source and rows, test, and save once.',
            );
          }
          throw new Error(
            'The saved state calculation cannot be opened as a visual mapping. Choose its source and map the values again.',
          );
        }
        return of(restored);
      }),
    );
  }

  testMachineStateMapping(mapping: MachineStateMapping): Observable<unknown[]> {
    const expression = buildMachineStateTestExpression(mapping);
    const latestTimestamp = Date.now();
    return forkJoin(
      mapping.mappings.map((row) =>
        this.http.post<unknown>('/api/calculatedField/testScript', {
          expression,
          arguments: {
            rawState: {
              type: 'SINGLE_VALUE',
              ts: latestTimestamp,
              value: machineStateTestValue(row.rawValue, mapping.source.dataType),
            },
          },
        }),
      ),
    ).pipe(
      map((results) =>
        results.map((result, index) => {
          if (!isRecord(result))
            throw new Error('ThingsBoard returned an invalid calculated-field test result.');
          if (result['error']) throw new Error(String(result['error']));
          if (result['output'] === undefined)
            throw new Error(
              `ThingsBoard did not produce a result for “${mapping.mappings[index]?.rawValue ?? ''}”.`,
            );
          return result['output'];
        }),
      ),
    );
  }

  saveMachineStateMapping(
    machineId: string,
    mapping: MachineStateMapping,
  ): Observable<CalculatedFieldRecord> {
    // Do not require successful visual import to save: older or partially
    // written fields can still be replaced in place by their ThingsBoard ID.
    return this.machineStateCalculatedFields(machineId).pipe(
      switchMap((page) => {
        const existing = findMachineStateCalculatedField(page.data ?? []);
        const existingId = this.calculatedFieldId(existing?.id);
        const field = buildMachineStateCalculatedField(machineId, mapping, existingId);
        return this.http.post<CalculatedFieldRecord>('/api/calculatedField', field).pipe(
          switchMap((saved) =>
            this.machineStateCalculatedFields(machineId).pipe(
              map((updatedPage) => {
                const savedId = this.calculatedFieldId(saved.id) ?? existingId;
                const persisted = updatedPage.data?.find(
                  (candidate) =>
                    (savedId && this.calculatedFieldId(candidate.id) === savedId) ||
                    candidate.name === field.name,
                );
                const restored = persisted && parseMachineStateCalculatedField(persisted);
                if (
                  !persisted ||
                  !restored ||
                  !sameMachineStateMapping(restored.mapping, mapping)
                ) {
                  throw new Error(
                    'ThingsBoard accepted the request but did not save the state mapping. No mapping was confirmed; retry after checking the calculated-field configuration.',
                  );
                }
                return persisted;
              }),
            ),
          ),
        );
      }),
    );
  }

  private machineStateCalculatedFields(
    machineId: string,
  ): Observable<{ data: CalculatedFieldRecord[] }> {
    return loadMachineCalculatedFields(this.http, machineId);
  }

  private calculatedFieldId(id: CalculatedFieldRecord['id']): string | undefined {
    return typeof id === 'string' ? id : id?.id;
  }

  loadMachine(machineId: string): Observable<FactoryAsset> {
    return this.getMachineAsset(machineId).pipe(
      switchMap((rawAsset) =>
        this.loadFactoryModelWithMetadata(machineId).pipe(
          map(({ model, cameraConfigurationPending }) => ({
            ...(cameraConfigurationPending ? { cameraConfigurationPending: true } : {}),
            id: machineId,
            name: rawAsset.name,
            ...(rawAsset.label ? { label: rawAsset.label } : {}),
            type: 'MACHINE' as const,
            model,
          })),
        ),
      ),
    );
  }

  /** Presentation-only write: never replace identity, sources, capabilities or native asset fields. */
  saveMachinePresentation(
    assetId: string,
    presentation: FactoryModel['presentation'],
    expected: FactoryModel['presentation'],
  ): Observable<FactoryAsset> {
    return this.loadMachine(assetId).pipe(
      switchMap((current) => {
        if (canonicalJson(current.model.presentation) !== canonicalJson(expected))
          return throwError(
            () => new Error('Asset presentation changed since opening. Reload before saving.'),
          );
        const validated = parseFactoryModel({ ...current.model, presentation });
        return this.http
          .post<void>(`/api/plugins/telemetry/ASSET/${encodeURIComponent(assetId)}/SERVER_SCOPE`, {
            presentation: validated.presentation,
          })
          .pipe(
            switchMap(() => this.loadMachine(assetId)),
            map((saved) => {
              if (canonicalJson(saved.model.presentation) !== canonicalJson(validated.presentation))
                throw new Error('Presentation write could not be verified. Reload before retrying.');
              return saved;
            }),
          );
      }),
    );
  }

  saveMachine(machine: Omit<FactoryAsset, 'id'> & { id?: string }): Observable<FactoryAsset> {
    const attributes = {
      schemaVersion: machine.model.schemaVersion,
      identity: machine.model.identity,
      telemetry: machine.model.telemetry,
      capabilities: machine.model.capabilities,
      presentation: machine.model.presentation,
    };
    const writeAttributes = (id: string) =>
      this.http
        .post<void>(
          `/api/plugins/telemetry/ASSET/${encodeURIComponent(id)}/SERVER_SCOPE`,
          attributes,
        )
        .pipe(
          switchMap(() =>
            this.loadMachine(id).pipe(
              map((saved) => {
                const expected = parseFactoryModel(attributes);
                const comparable = (model: FactoryModel) => ({
                  schemaVersion: model.schemaVersion,
                  identity: model.identity,
                  telemetry: model.telemetry,
                  capabilities: model.capabilities,
                  presentation: model.presentation,
                });
                if (
                  saved.name !== machine.name ||
                  (saved.label ?? '') !== (machine.label ?? '') ||
                  canonicalJson(comparable(saved.model)) !== canonicalJson(comparable(expected))
                )
                  throw new Error(
                    'Saved asset configuration differs from the submitted changes. Reopen the asset before retrying.',
                  );
                return saved;
              }),
              catchError(() => throwError(() => new MachineSaveVerificationError(id))),
            ),
          ),
        );

    if (machine.id) {
      return this.getMachineAsset(machine.id).pipe(
        switchMap((existing) =>
          this.http.post<ThingsBoardAsset>('/api/asset', {
            ...existing,
            name: machine.name,
            label: machine.label ?? '',
            type: 'MACHINE',
          }),
        ),
        switchMap((updated) => writeAttributes(this.entityId(updated.id))),
      );
    }

    return this.http
      .post<ThingsBoardAsset>('/api/asset', {
        name: machine.name,
        label: machine.label ?? '',
        type: 'MACHINE',
      })
      .pipe(
        switchMap((created) => {
          const id = this.entityId(created.id);
          return writeAttributes(id).pipe(
            catchError((writeError: unknown) => {
              if (writeError instanceof MachineSaveVerificationError)
                return throwError(() => writeError);
              return this.http.delete<void>(`/api/asset/${encodeURIComponent(id)}`).pipe(
                map(() => undefined),
                catchError((cleanupError: unknown) =>
                  throwError(
                    () =>
                      new Error(
                        `Machine ${id} was created, but its model could not be saved or rolled back. Open the machine and save again. ${cleanupError instanceof Error ? cleanupError.message : ''}`,
                      ),
                  ),
                ),
                switchMap(() => throwError(() => writeError)),
              );
            }),
          );
        }),
      );
  }

  deleteMachine(machineId: string): Observable<void> {
    return this.http.delete<void>(`/api/asset/${encodeURIComponent(machineId)}`);
  }

  loadActivity(machine: FactoryAsset): Observable<MachineActivityReading> {
    const capability = machine.model.capabilities.activityMonitoring;
    if (!capability?.enabled) {
      return of({
        signal: null,
        label: 'Activity monitoring is not configured',
        point: null,
        source: null,
      });
    }
    const signal = machine.model.telemetry.find((item) => item.id === capability.active);
    if (!signal)
      return of({
        signal: null,
        label: 'Activity signal is not configured',
        point: null,
        source: null,
      });

    return this.resolveTelemetryEntity(signal, machine.id).pipe(
      switchMap((entity) =>
        this.latestTelemetry(entity.entityType, entity.id, signal).pipe(
          map((point) => ({ signal, label: capability.label, point, source: entity })),
        ),
      ),
    );
  }

  loadMachineState(machine: FactoryAsset): Observable<MachineStateReading> {
    const capability = machine.model.capabilities.stateMonitoring;
    if (!capability?.enabled) return of({ signal: null, point: null, source: null });
    const signal = machine.model.telemetry.find((item) => item.id === capability.signal);
    if (!signal) return of({ signal: null, point: null, source: null });
    return this.resolveTelemetryEntity(signal, machine.id).pipe(
      switchMap((entity) =>
        this.latestTelemetry(entity.entityType, entity.id, signal).pipe(
          map((point) => ({ signal, point, source: entity })),
        ),
      ),
    );
  }

  loadMeasurementHistory(
    signal: TelemetryDefinition,
    machineId: string,
    start: number,
    end: number,
  ) {
    const limit = 1000;
    const params = new HttpParams()
      .set('keys', signal.key)
      .set('startTs', String(start))
      .set('endTs', String(end))
      .set('limit', String(limit))
      .set('agg', 'NONE')
      .set('orderBy', 'DESC');
    return this.resolveTelemetryEntity(signal, machineId).pipe(
      switchMap((source) =>
        this.http
          .get<Record<string, LatestTelemetryPoint[]>>(
            `/api/plugins/telemetry/${source.entityType}/${encodeURIComponent(source.id)}/values/timeseries`,
            { params },
          )
          .pipe(
            map((response) => ({
              samples: numericHistorySamples(response[signal.key], start, end),
              limited: (response[signal.key]?.length ?? 0) >= limit,
            })),
          ),
      ),
    );
  }

  loadMachineStateHistory(
    machine: FactoryAsset,
    start: number,
    end: number,
  ): Observable<MachineStateHistory> {
    const capability = machine.model.capabilities.stateMonitoring;
    const signal = machine.model.telemetry.find((item) => item.id === capability?.signal);
    if (!capability?.enabled || !signal || signal.entityId || signal.key !== 'machineState')
      return of({ samples: [], limited: false });
    const limit = 5000;
    const params = new HttpParams()
      .set('keys', signal.key)
      .set('startTs', String(start))
      .set('endTs', String(end))
      .set('limit', String(limit))
      .set('agg', 'NONE')
      .set('orderBy', 'DESC');
    return this.http
      .get<Record<string, LatestTelemetryPoint[]>>(
        `/api/plugins/telemetry/ASSET/${encodeURIComponent(machine.id)}/values/timeseries`,
        { params },
      )
      .pipe(
        map((response) => ({
          samples: stateHistorySamples(response[signal.key], start, end),
          limited: (response[signal.key]?.length ?? 0) >= limit,
        })),
      );
  }

  loadMachineMeasurements(
    machine: FactoryAsset,
    signalIds?: ReadonlySet<string>,
    includeManaged = false,
  ): Observable<MachineMeasurementReading[]> {
    const managedIds = new Set(
      [
        machine.model.capabilities.activityMonitoring?.active,
        machine.model.capabilities.stateMonitoring?.signal,
      ].filter((id): id is string => !!id),
    );
    const signals = machine.model.telemetry.filter(
      (signal) =>
        (includeManaged || !managedIds.has(signal.id)) && (!signalIds || signalIds.has(signal.id)),
    );
    if (!signals.length) return of([]);
    return forkJoin(
      signals.map((signal) =>
        this.resolveTelemetryEntity(signal, machine.id).pipe(
          switchMap((source) =>
            this.latestTelemetry(source.entityType, source.id, signal).pipe(
              map((point) => ({ signal, point, source })),
            ),
          ),
          catchError((error: unknown) =>
            of({
              signal,
              point: null,
              source: null,
              error:
                error instanceof HttpErrorResponse && error.status === 403
                  ? 'Source access required'
                  : error instanceof Error &&
                      error.message === 'Telemetry source is not available to this account.'
                    ? 'Source unavailable to this account'
                    : 'Measurement unavailable',
            }),
          ),
        ),
      ),
    );
  }

  parseRealtimeValue(value: unknown, dataType: TelemetryDataType): TelemetryPoint['value'] | null {
    return this.parseTelemetryValue(value, dataType);
  }

  private getMachineAsset(id: string): Observable<ThingsBoardAsset> {
    const params = new HttpParams().set('assetIds', id);
    return this.http.get<ThingsBoardAsset[]>('/api/assets', { params }).pipe(
      retry(machineReadRetry()),
      map((assets) => {
        const asset = Array.isArray(assets)
          ? assets.find((item) => this.entityId(item.id) === id)
          : undefined;
        if (!asset || asset.type !== 'MACHINE') throw new Error('Asset not found.');
        return asset;
      }),
    );
  }

  private loadFactoryModelWithMetadata(
    machineId: string,
  ): Observable<{ model: FactoryModel; cameraConfigurationPending: boolean }> {
    const params = new HttpParams().set(
      'keys',
      'schemaVersion,identity,telemetry,capabilities,presentation,productionCalendar',
    );
    return this.http
      .get<KeyValueAttribute[]>(
        `/api/plugins/telemetry/ASSET/${encodeURIComponent(machineId)}/values/attributes/SERVER_SCOPE`,
        { params },
      )
      .pipe(
        retry(machineReadRetry()),
        map((attributes) => {
          if (!Array.isArray(attributes))
            throw new Error('ThingsBoard returned invalid Factory model attributes.');
          const values: Record<string, unknown> = {};
          for (const attribute of attributes)
            values[attribute.key] = readJsonValue(attribute.value);
          const model = parseFactoryModel(values);
          const capabilities = values['capabilities'] as Record<string, unknown>;
          return {
            model,
            cameraConfigurationPending:
              capabilities['cameraMonitoring'] === undefined &&
              !!model.capabilities.cameraMonitoring?.cameras.length,
          };
        }),
      );
  }

  private loadFactoryModel(machineId: string): Observable<FactoryModel> {
    return this.loadFactoryModelWithMetadata(machineId).pipe(map((result) => result.model));
  }

  saveProductionCalendar(
    machineId: string,
    calendar: ProductionCalendar,
    expected: ProductionCalendar | undefined,
  ): Observable<ProductionCalendar> {
    const validated = parseProductionCalendar(calendar)!;
    validateCalendarChange(expected, validated);
    return this.loadFactoryModel(machineId).pipe(
      switchMap((model) => {
        if (JSON.stringify(model.productionCalendar) !== JSON.stringify(expected))
          return throwError(
            () => new Error('Calendar changed since loading. Reopen the asset before saving.'),
          );
        return this.http.post<void>(
          `/api/plugins/telemetry/ASSET/${encodeURIComponent(machineId)}/SERVER_SCOPE`,
          { productionCalendar: validated },
        );
      }),
      switchMap(() => this.loadFactoryModel(machineId)),
      map((model) => {
        if (JSON.stringify(model.productionCalendar) !== JSON.stringify(validated))
          throw new Error(
            'The saved calendar could not be confirmed. Reopen the asset to check it.',
          );
        return model.productionCalendar!;
      }),
    );
  }

  resolveTelemetryEntity(
    signal: TelemetryDefinition,
    machineId: string,
  ): Observable<TelemetryEntity> {
    if (!signal.entityId) return of({ entityType: 'ASSET', id: machineId });
    const sourceId = signal.entityId;
    const params = new HttpParams().set('assetIds', sourceId);
    const deviceParams = new HttpParams().set('deviceIds', sourceId);
    const unavailable = (error: unknown) => {
      if (error instanceof HttpErrorResponse && [403, 404].includes(error.status)) return of([]);
      return throwError(() => error);
    };
    return forkJoin({
      views: this.http
        .get<{ id: { id: string } }>('/api/entityView/' + encodeURIComponent(sourceId))
        .pipe(
          map((view) => (view.id?.id === sourceId ? [view] : [])),
          catchError(unavailable),
        ),
      assets: this.http
        .get<ThingsBoardAsset[]>('/api/assets', { params })
        .pipe(catchError(unavailable)),
      devices: this.http
        .get<Array<{ id: string | { id?: string } }>>('/api/devices', {
          params: deviceParams,
        })
        .pipe(catchError(unavailable)),
    }).pipe(
      map(({ assets, devices, views }) => {
        const matchingAssets = (assets ?? []).filter((item) => this.entityId(item.id) === sourceId);
        const matchingDevices = (devices ?? []).filter(
          (item) => this.entityId(item.id) === sourceId,
        );
        if (views.length === 1 && !matchingAssets.length && !matchingDevices.length)
          return { entityType: 'ENTITY_VIEW' as const, id: sourceId };
        if (matchingAssets.length === 1 && matchingDevices.length === 0 && !views.length)
          return { entityType: 'ASSET' as const, id: sourceId };
        if (matchingDevices.length === 1 && matchingAssets.length === 0 && !views.length)
          return { entityType: 'DEVICE' as const, id: sourceId };
        throw new Error(
          matchingAssets.length + matchingDevices.length + views.length > 1
            ? 'Telemetry source is ambiguous.'
            : 'Telemetry source is not available to this account.',
        );
      }),
    );
  }

  private latestTelemetry(
    type: ThingsBoardEntityType,
    entityId: string,
    signal: TelemetryDefinition,
  ): Observable<TelemetryPoint | null> {
    const params = new HttpParams().set('keys', signal.key);
    return this.http
      .get<Record<string, LatestTelemetryPoint[]>>(
        `/api/plugins/telemetry/${type}/${encodeURIComponent(entityId)}/values/timeseries`,
        { params },
      )
      .pipe(
        map((values) => {
          const point = values[signal.key]?.[0];
          if (!point || !Number.isFinite(point.ts)) return null;
          const value = this.parseTelemetryValue(point.value, signal.dataType);
          return value === null ? null : { value, timestamp: point.ts };
        }),
      );
  }

  private parseTelemetryValue(
    value: unknown,
    dataType: TelemetryDataType,
  ): boolean | number | string | null {
    if (dataType === 'string') return typeof value === 'string' ? value : null;
    const parsed = readJsonValue(value);
    if (dataType === 'boolean') {
      if (parsed === true || parsed === 'true') return true;
      if (parsed === false || parsed === 'false') return false;
      return null;
    }
    if (dataType === 'integer' || dataType === 'number') {
      if (
        typeof parsed === 'number' &&
        Number.isFinite(parsed) &&
        (dataType !== 'integer' || Number.isInteger(parsed))
      )
        return parsed;
      if (typeof parsed === 'string' && parsed.trim() !== '') {
        const number = Number(parsed);
        if (Number.isFinite(number) && (dataType !== 'integer' || Number.isInteger(number)))
          return number;
      }
      return null;
    }
    return null;
  }

  private entityId(value: string | { id?: string }): string {
    const id = typeof value === 'string' ? value : value?.id;
    if (typeof id !== 'string' || !id)
      throw new Error('ThingsBoard returned an invalid entity ID.');
    return id;
  }
}

function sameMachineStateMapping(left: MachineStateMapping, right: MachineStateMapping): boolean {
  return (
    left.source.entityId === right.source.entityId &&
    left.source.entityType === right.source.entityType &&
    left.source.key === right.source.key &&
    left.source.dataType === right.source.dataType &&
    JSON.stringify(left.mappings) === JSON.stringify(right.mappings)
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

class MachineSaveVerificationError extends Error {
  constructor(id: string) {
    super(
      `Machine ${id} was written, but its saved configuration could not be confirmed. Reopen it before retrying.`,
    );
  }
}
function canonicalJson(value: unknown): string {
  const normalize = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(normalize)
      : isRecord(v)
        ? Object.fromEntries(
            Object.keys(v)
              .sort()
              .map((k) => [k, normalize(v[k])]),
          )
        : v;
  return JSON.stringify(normalize(value));
}
