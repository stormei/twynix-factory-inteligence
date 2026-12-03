import {
  monitoringIdentity,
  type MonitoringPurpose,
} from '../../factory/model/monitoring-profile.js';
import {
  readEquipmentContext,
  type EquipmentContext,
} from '../../factory/model/equipment-context.js';
import { ApplicationSettingsStore } from '../config/application-settings.js';
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { EMPTY, Observable, Subscription, expand, map, scan, timeout } from 'rxjs';
import { AuthSession } from '../auth/auth-session.js';

export interface MachineOverviewValue {
  id: string;
  name?: string;
  label?: string;
  type?: string;
  equipmentContext?: EquipmentContext;
  monitoringPurpose?: MonitoringPurpose;
  equipmentType?: string;
  machineActive?: { value: string; timestamp: number };
  machineState?: { value: string; timestamp: number };
  availabilitySummary?: { value: string; timestamp: number } | null;
}

export type EntityDataEvent =
  | {
      type: 'connection';
      state: 'connecting' | 'connected' | 'reconnecting' | 'unavailable';
      message?: string;
    }
  | { type: 'snapshot'; machines: MachineOverviewValue[]; total?: number; loading?: boolean }
  | { type: 'update'; machines: MachineOverviewValue[] };

interface EntityDataQuery {
  entityFilter: { type: 'entityType'; entityType: 'ASSET' | 'DEVICE' | 'ENTITY_VIEW' };
  pageLink: {
    pageSize: number;
    page: number;
    textSearch?: string;
    sortOrder: { key: { type: 'ENTITY_FIELD'; key: 'name' }; direction: 'ASC' };
  };
  entityFields: Array<{ type: 'ENTITY_FIELD'; key: 'name' | 'label' | 'type' }>;
  latestValues: Array<{
    type: 'TIME_SERIES' | 'SERVER_ATTRIBUTE';
    key: 'machineActive' | 'machineState' | 'identity' | 'availabilitySummary';
  }>;
  keyFilters?: Array<{
    key: { type: 'ENTITY_FIELD'; key: 'type' };
    valueType: 'STRING';
    predicate: {
      type: 'STRING';
      operation: 'EQUAL';
      value: { defaultValue: 'MACHINE' | 'MACHINE_TEMPLATE' | 'FACTORY' };
      ignoreCase: true;
    };
  }>;
}

const COMMAND_ID = 1;
const RECONNECT_MIN_MS = 1_000;
const RECONNECT_MAX_MS = 30_000;
const PAGE_SIZE = 100;

@Injectable({ providedIn: 'root' })
export class ThingsBoardEntityData {
  private readonly http = inject(HttpClient);
  private readonly session = inject(AuthSession);
  private readonly settings = inject(ApplicationSettingsStore);

  subscribeMachineOverview(includeAvailability = false): Observable<EntityDataEvent> {
    return this.subscribeEntityQuery('ASSET', true, true, 0, PAGE_SIZE, includeAvailability, true);
  }

  loadMachineDirectory(
    page = 0,
    pageSize = PAGE_SIZE,
    textSearch = '',
  ): Observable<MachineOverviewValue[]> {
    const query = this.query('ASSET', false, true, page, pageSize);
    const search = textSearch.trim().slice(0, 256);
    if (search) query.pageLink.textSearch = search;
    return this.readSnapshot(query).pipe(
      map((event) => event.machines.filter((machine) => this.isMachine(machine))),
    );
  }

  loadEntityDirectory(
    entityType: 'ASSET' | 'DEVICE' | 'ENTITY_VIEW',
    page = 0,
    pageSize = PAGE_SIZE,
    assetType?: 'MACHINE_TEMPLATE' | 'FACTORY',
  ): Observable<MachineOverviewValue[]> {
    return this.readSnapshot(
      this.query(entityType, false, assetType ?? false, page, pageSize),
    ).pipe(map((event) => event.machines));
  }

  private readSnapshot(
    query: EntityDataQuery,
    progressive = false,
  ): Observable<Extract<EntityDataEvent, { type: 'snapshot' }>> {
    const read = (page: number) =>
      this.http
        .post<unknown>('/api/entitiesQuery/find', {
          ...query,
          pageLink: { ...query.pageLink, page },
        })
        .pipe(
          timeout(10000),
          map((value) => {
            const rows = this.parseRows(value);
            if (!rows || !value || typeof value !== 'object')
              throw new Error('Invalid ThingsBoard entity query response.');
            const payload = value as Record<string, unknown>;
            const hasNext = payload['hasNext'] === true;
            if (hasNext && !rows.length)
              throw new Error('ThingsBoard returned an empty unfinished page.');
            return {
              page,
              rows,
              hasNext,
              total:
                typeof payload['totalElements'] === 'number'
                  ? payload['totalElements']
                  : rows.length,
            };
          }),
        );
    return read(query.pageLink.page).pipe(
      expand((result) => (progressive && result.hasNext ? read(result.page + 1) : EMPTY), 1),
      scan((current, result) => ({ ...result, rows: [...current.rows, ...result.rows] }), {
        page: 0,
        rows: [] as MachineOverviewValue[],
        hasNext: false,
        total: 0,
      }),
      map((result) => ({
        type: 'snapshot' as const,
        machines: result.rows,
        total: result.total,
        loading: progressive && result.hasNext,
      })),
    );
  }

  private query(
    entityType: 'ASSET' | 'DEVICE' | 'ENTITY_VIEW',
    includeActivity: boolean,
    onlyMachines: boolean | 'MACHINE_TEMPLATE' | 'FACTORY',
    page: number,
    pageSize: number,
    includeAvailability = false,
  ): EntityDataQuery {
    return {
      entityFilter: { type: 'entityType', entityType },
      pageLink: {
        pageSize,
        page,
        sortOrder: { key: { type: 'ENTITY_FIELD', key: 'name' }, direction: 'ASC' },
      },
      entityFields: [
        { type: 'ENTITY_FIELD', key: 'name' },
        { type: 'ENTITY_FIELD', key: 'label' },
        { type: 'ENTITY_FIELD', key: 'type' },
      ],
      latestValues: includeActivity
        ? [
            { type: 'TIME_SERIES', key: 'machineActive' },
            { type: 'TIME_SERIES', key: 'machineState' },
            { type: 'SERVER_ATTRIBUTE', key: 'identity' },
            ...(includeAvailability
              ? [{ type: 'TIME_SERIES' as const, key: 'availabilitySummary' as const }]
              : []),
          ]
        : onlyMachines === true
          ? [{ type: 'SERVER_ATTRIBUTE', key: 'identity' }]
          : [],
      ...(onlyMachines
        ? {
            keyFilters: [
              {
                key: { type: 'ENTITY_FIELD', key: 'type' },
                valueType: 'STRING',
                predicate: {
                  type: 'STRING',
                  operation: 'EQUAL',
                  value: {
                    defaultValue: typeof onlyMachines === 'string' ? onlyMachines : 'MACHINE',
                  },
                  ignoreCase: true,
                },
              },
            ],
          }
        : {}),
    };
  }

  private subscribeEntityQuery(
    entityType: 'ASSET' | 'DEVICE' | 'ENTITY_VIEW',
    includeActivity: boolean,
    onlyMachines: boolean | 'MACHINE_TEMPLATE' | 'FACTORY',
    page: number,
    pageSize: number,
    includeAvailability = false,
    progressive = false,
  ): Observable<EntityDataEvent> {
    return new Observable((observer) => {
      const token = this.session.accessToken;
      if (!token) {
        observer.next({
          type: 'connection',
          state: 'unavailable',
          message: 'Sign in to view machine data.',
        });
        observer.complete();
        return;
      }

      let socket: WebSocket | null = null;
      let timer: ReturnType<typeof setTimeout> | null = null;
      let delay = RECONNECT_MIN_MS;
      let stopped = false;
      let connectedOnce = false;
      const requested = new Set<number>();
      const pages = new Map<number, Map<string, MachineOverviewValue>>();
      let responseTimer: ReturnType<typeof setTimeout> | null = null;
      let fallback: Subscription | null = null;
      const clearResponseTimer = () => {
        if (responseTimer !== null) clearTimeout(responseTimer);
        responseTimer = null;
      };
      let receivedSnapshot = false;
      const startFallback = () => {
        if (stopped || (fallback && !fallback.closed)) return;
        fallback = this.readSnapshot(query, progressive).subscribe({
          next: (result) => {
            if (!stopped) observer.next(result);
          },
          error: () => {
            if (!stopped)
              observer.next({
                type: 'connection',
                state: 'unavailable',
                message: 'Machine data could not be loaded. Retry.',
              });
          },
        });
      };
      const waitForReply = (current: WebSocket) => {
        clearResponseTimer();
        responseTimer = setTimeout(() => {
          if (stopped || socket !== current) return;
          responseTimer = null;
          observer.next({
            type: 'connection',
            state: 'unavailable',
            message: 'Live query timed out. Reconnecting…',
          });
          // The close handler starts the bounded REST read while reconnecting.
          current.close();
        }, 8000);
      };

      const query = this.query(
        entityType,
        includeActivity,
        onlyMachines,
        page,
        pageSize,
        includeAvailability,
      );

      const reconnect = (): void => {
        if (stopped || timer !== null) return;
        observer.next({ type: 'connection', state: 'reconnecting' });
        const wait = delay;
        delay = Math.min(RECONNECT_MAX_MS, delay * 2);
        timer = setTimeout(() => {
          timer = null;
          connect();
        }, wait);
      };

      const connect = (): void => {
        if (stopped) return;
        observer.next({ type: 'connection', state: connectedOnce ? 'reconnecting' : 'connecting' });
        const url = this.settings.websocketUrl('/api/ws');

        try {
          socket = new WebSocket(url.toString());
        } catch {
          observer.next({
            type: 'connection',
            state: 'unavailable',
            message: 'Could not open the ThingsBoard live connection.',
          });
          reconnect();
          return;
        }

        const current = socket;
        receivedSnapshot = false;
        waitForReply(current);
        current.onopen = () => {
          if (stopped || socket !== current) return;
          // Reset backoff only after query data, not merely an open socket.
          connectedOnce = true;
          requested.clear();
          pages.clear();
          requested.add(COMMAND_ID);
          try {
            current.send(
              JSON.stringify({
                authCmd: { cmdId: 0, token },
                cmds: [{ cmdId: COMMAND_ID, type: 'ENTITY_DATA', query }],
              }),
            );
          } catch {
            current.close();
          }
        };
        current.onmessage = (event) => {
          if (stopped || socket !== current) return;
          if (!progressive) {
            this.handleMessage(event.data, {
              next: (result) => {
                if (result.type === 'snapshot') {
                  receivedSnapshot = true;
                  clearResponseTimer();
                  delay = RECONNECT_MIN_MS;
                  fallback?.unsubscribe();
                  fallback = null;
                }
                observer.next(result);
              },
            });
            return;
          }
          let message: Record<string, unknown>;
          try {
            message = JSON.parse(String(event.data));
          } catch {
            return;
          }
          if (!message || typeof message !== 'object') return;
          const commandId = message['cmdId'];
          if (commandId === 0) {
            this.handleMessage(event.data, observer);
            return;
          }
          if (typeof commandId !== 'number' || !requested.has(commandId)) return;
          this.handleMessage(
            event.data,
            {
              next: (result) => {
                if (result.type === 'connection') {
                  observer.next(result);
                  return;
                }
                receivedSnapshot = true;
                clearResponseTimer();
                delay = RECONNECT_MIN_MS;
                fallback?.unsubscribe();
                fallback = null;
                const values =
                  result.type === 'snapshot'
                    ? new Map<string, MachineOverviewValue>()
                    : (pages.get(commandId) ?? new Map<string, MachineOverviewValue>());
                for (const row of result.machines)
                  values.set(row.id, { ...values.get(row.id), ...row });
                pages.set(commandId, values);
                if (result.type === 'update') {
                  observer.next(result);
                  return;
                }
                const data = message['data'] as Record<string, unknown> | undefined;
                const hasNext = data?.['hasNext'] === true;
                const nextId = commandId + 1;
                const loading = hasNext || [...requested].some((id) => !pages.has(id));
                const combined = new Map<string, MachineOverviewValue>();
                for (const entries of pages.values())
                  for (const [id, row] of entries) combined.set(id, row);
                observer.next({
                  type: 'snapshot',
                  machines: [...combined.values()],
                  loading,
                  ...(typeof data?.['totalElements'] === 'number'
                    ? { total: data['totalElements'] }
                    : {}),
                });
                if (hasNext && !requested.has(nextId)) {
                  requested.add(nextId);
                  waitForReply(current);
                  current.send(
                    JSON.stringify({
                      cmds: [
                        {
                          cmdId: nextId,
                          type: 'ENTITY_DATA',
                          query: {
                            ...query,
                            pageLink: { ...query.pageLink, page: page + nextId - 1 },
                          },
                        },
                      ],
                    }),
                  );
                }
              },
            },
            commandId,
          );
        };
        current.onerror = () => current.close();
        current.onclose = () => {
          if (stopped || socket !== current) return;
          clearResponseTimer();
          socket = null;
          if (!receivedSnapshot) startFallback();
          reconnect();
        };
      };

      connect();
      return () => {
        stopped = true;
        clearResponseTimer();
        fallback?.unsubscribe();
        if (timer !== null) clearTimeout(timer);
        timer = null;
        if (socket?.readyState === WebSocket.OPEN) {
          try {
            socket.send(
              JSON.stringify({
                cmds: [...requested].map((cmdId) => ({ cmdId, type: 'ENTITY_DATA_UNSUBSCRIBE' })),
              }),
            );
          } catch {
            // Closing the socket also releases the ThingsBoard query subscription.
          }
        }
        socket?.close();
        socket = null;
      };
    });
  }

  private handleMessage(
    raw: unknown,
    observer: { next: (event: EntityDataEvent) => void },
    commandId = COMMAND_ID,
  ): void {
    let message: Record<string, unknown>;
    try {
      const parsed: unknown = JSON.parse(String(raw));
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;
      message = parsed as Record<string, unknown>;
    } catch {
      return;
    }

    if (message['cmdId'] === 0) {
      if (message['errorCode'] !== 0)
        observer.next({
          type: 'connection',
          state: 'unavailable',
          message:
            typeof message['errorMsg'] === 'string'
              ? message['errorMsg']
              : 'ThingsBoard rejected the live connection.',
        });
      return;
    }
    if (message['cmdId'] !== commandId) return;
    if (typeof message['errorCode'] === 'number' && message['errorCode'] !== 0) {
      observer.next({
        type: 'connection',
        state: 'unavailable',
        message:
          typeof message['errorMsg'] === 'string'
            ? message['errorMsg']
            : 'ThingsBoard rejected the entity query.',
      });
      return;
    }

    const updateType = message['cmdUpdateType'];
    const payload =
      updateType === 'ENTITY_DATA' && message['update'] && typeof message['update'] === 'object'
        ? message['update']
        : message['data'];
    const parsed = this.parseRows(payload);
    if (!parsed) return;
    observer.next({ type: 'connection', state: 'connected' });
    observer.next({
      type: updateType === 'ENTITY_DATA' && message['update'] ? 'update' : 'snapshot',
      machines: parsed,
    });
  }

  private parseRows(value: unknown): MachineOverviewValue[] | null {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    const result = value as Record<string, unknown>;
    const rows = Array.isArray(result['data'])
      ? result['data']
      : result['entityId'] && typeof result['entityId'] === 'object'
        ? [result]
        : null;
    if (!rows) return null;
    return rows.flatMap((row): MachineOverviewValue[] => {
      if (!row || typeof row !== 'object' || Array.isArray(row)) return [];
      const item = row as Record<string, unknown>;
      const entityId = item['entityId'];
      if (!entityId || typeof entityId !== 'object' || Array.isArray(entityId)) return [];
      const id = (entityId as Record<string, unknown>)['id'];
      if (typeof id !== 'string' || !id) return [];

      const latest =
        item['latest'] && typeof item['latest'] === 'object' && !Array.isArray(item['latest'])
          ? (item['latest'] as Record<string, unknown>)
          : {};
      const fields =
        latest['ENTITY_FIELD'] && typeof latest['ENTITY_FIELD'] === 'object'
          ? (latest['ENTITY_FIELD'] as Record<string, unknown>)
          : {};
      const telemetry =
        latest['TIME_SERIES'] && typeof latest['TIME_SERIES'] === 'object'
          ? (latest['TIME_SERIES'] as Record<string, unknown>)
          : {};
      const serverAttributes =
        latest['SERVER_ATTRIBUTE'] && typeof latest['SERVER_ATTRIBUTE'] === 'object'
          ? (latest['SERVER_ATTRIBUTE'] as Record<string, unknown>)
          : {};
      const identity = serverAttributes['identity'];
      const context =
        identity && typeof identity === 'object' && !Array.isArray(identity) && 'value' in identity
          ? {
              equipmentContext: readEquipmentContext(identity.value),
              ...monitoringIdentity(identity.value),
            }
          : {};
      const name = this.fieldValue(fields['name']);
      const label = this.fieldValue(fields['label']);
      const type = this.fieldValue(fields['type']);
      const machineActive = this.timestampedValue(telemetry['machineActive']);
      const machineState = this.timestampedValue(telemetry['machineState']);
      return [
        {
          id,
          ...context,
          ...(name ? { name } : {}),
          ...(label ? { label } : {}),
          ...(type ? { type } : {}),
          ...(machineActive ? { machineActive } : {}),
          ...(machineState ? { machineState } : {}),
          ...(Object.hasOwn(telemetry, 'availabilitySummary')
            ? {
                availabilitySummary:
                  this.timestampedValue(telemetry['availabilitySummary']) ?? null,
              }
            : {}),
        },
      ];
    });
  }

  private fieldValue(value: unknown): string | undefined {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
    const raw = (value as Record<string, unknown>)['value'];
    return typeof raw === 'string' && raw ? raw : undefined;
  }

  isMachine(machine: MachineOverviewValue): boolean {
    return machine.type?.toUpperCase() === 'MACHINE';
  }

  private timestampedValue(value: unknown): { value: string; timestamp: number } | undefined {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
    const sample = value as Record<string, unknown>;
    const timestamp = Number(sample['ts']);
    if (!Number.isFinite(timestamp) || typeof sample['value'] !== 'string') return undefined;
    return { value: sample['value'], timestamp };
  }
}
