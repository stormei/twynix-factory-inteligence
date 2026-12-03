import { ApplicationSettingsStore } from '../config/application-settings.js';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { AuthSession } from '../auth/auth-session.js';
import type { TelemetrySubscriptionGroup } from './telemetry-subscriptions.js';

export type RealtimeConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'unavailable';

export type TelemetryRealtimeEvent =
  | { type: 'connection'; state: RealtimeConnectionState; message?: string }
  | { type: 'telemetry'; signalIds: string[]; key: string; value: unknown; timestamp: number };

const RECONNECT_MIN_MS = 1_000;
const RECONNECT_MAX_MS = 30_000;

@Injectable({ providedIn: 'root' })
export class ThingsBoardRealtime {
  private readonly session = inject(AuthSession);
  private readonly settings = inject(ApplicationSettingsStore);

  subscribe(groups: readonly TelemetrySubscriptionGroup[]): Observable<TelemetryRealtimeEvent> {
    return new Observable((observer) => {
      const token = this.session.accessToken;
      if (!token) {
        observer.next({
          type: 'connection',
          state: 'unavailable',
          message: 'Sign in to receive live updates.',
        });
        observer.complete();
        return;
      }
      if (!groups.length) {
        observer.complete();
        return;
      }

      let socket: WebSocket | null = null;
      let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
      let reconnectDelay = RECONNECT_MIN_MS;
      let closedByOwner = false;
      let hasConnected = false;

      const clearReconnect = (): void => {
        if (reconnectTimer !== null) clearTimeout(reconnectTimer);
        reconnectTimer = null;
      };

      const scheduleReconnect = (): void => {
        if (closedByOwner || reconnectTimer !== null) return;
        observer.next({ type: 'connection', state: 'reconnecting' });
        const delay = reconnectDelay;
        reconnectDelay = Math.min(RECONNECT_MAX_MS, reconnectDelay * 2);
        reconnectTimer = setTimeout(() => {
          reconnectTimer = null;
          connect();
        }, delay);
      };

      const commands = groups.map((group, cmdId) => ({
        entityType: group.entity.entityType,
        entityId: group.entity.id,
        scope: 'LATEST_TELEMETRY',
        cmdId,
        keys: group.keys.join(','),
      }));
      const groupsByCommand = new Map<number, TelemetrySubscriptionGroup>();
      groups.forEach((group, cmdId) => groupsByCommand.set(cmdId, group));

      const connect = (): void => {
        if (closedByOwner) return;
        observer.next({ type: 'connection', state: hasConnected ? 'reconnecting' : 'connecting' });
        const url = this.settings.websocketUrl('/api/ws/plugins/telemetry');
        url.searchParams.set('token', token);

        try {
          socket = new WebSocket(url.toString());
        } catch {
          observer.next({
            type: 'connection',
            state: 'unavailable',
            message: 'Could not open the ThingsBoard live connection.',
          });
          scheduleReconnect();
          return;
        }

        const currentSocket = socket;
        currentSocket.onopen = () => {
          if (closedByOwner || socket !== currentSocket) return;
          reconnectDelay = RECONNECT_MIN_MS;
          hasConnected = true;
          try {
            currentSocket.send(
              JSON.stringify({ tsSubCmds: commands, historyCmds: [], attrSubCmds: [] }),
            );
            observer.next({ type: 'connection', state: 'connected' });
          } catch {
            currentSocket.close();
          }
        };
        currentSocket.onmessage = (message) =>
          this.processMessage(message.data, groupsByCommand, observer);
        currentSocket.onerror = () => currentSocket.close();
        currentSocket.onclose = () => {
          if (socket === currentSocket) socket = null;
          if (!closedByOwner) scheduleReconnect();
        };
      };

      connect();

      return () => {
        closedByOwner = true;
        clearReconnect();
        if (socket && socket.readyState === WebSocket.OPEN) {
          try {
            socket.send(
              JSON.stringify({
                tsSubCmds: commands.map((command) => ({ ...command, unsubscribe: true })),
                historyCmds: [],
                attrSubCmds: [],
              }),
            );
          } catch {
            // Closing the owning socket also releases all ThingsBoard subscriptions.
          }
        }
        socket?.close();
        socket = null;
      };
    });
  }

  private processMessage(
    raw: unknown,
    groupsByCommand: ReadonlyMap<number, TelemetrySubscriptionGroup>,
    observer: { next: (event: TelemetryRealtimeEvent) => void },
  ): void {
    let message: Record<string, unknown>;
    try {
      const parsed: unknown = JSON.parse(String(raw));
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;
      message = parsed as Record<string, unknown>;
    } catch {
      return;
    }

    if (typeof message['errorCode'] === 'number' && message['errorCode'] !== 0) {
      observer.next({
        type: 'connection',
        state: 'unavailable',
        message:
          typeof message['errorMsg'] === 'string'
            ? message['errorMsg']
            : 'ThingsBoard rejected the live subscription.',
      });
      return;
    }

    const commandId = Number(message['subscriptionId']);
    const group = groupsByCommand.get(commandId);
    const data = message['data'];
    if (!group || !data || typeof data !== 'object' || Array.isArray(data)) return;
    const values = data as Record<string, unknown>;

    for (const key of group.keys) {
      const samples = values[key];
      if (!Array.isArray(samples)) continue;
      let latest: { timestamp: number; value: unknown } | null = null;
      for (const sample of samples) {
        if (!Array.isArray(sample) || sample.length < 2) continue;
        const timestamp = Number(sample[0]);
        if (Number.isFinite(timestamp) && (!latest || timestamp > latest.timestamp)) {
          latest = { timestamp, value: sample[1] };
        }
      }
      if (!latest) continue;
      observer.next({
        type: 'telemetry',
        signalIds: group.signals.filter((signal) => signal.key === key).map((signal) => signal.id),
        key,
        value: latest.value,
        timestamp: latest.timestamp,
      });
    }
  }
}
