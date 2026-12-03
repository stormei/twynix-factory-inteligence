import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import { AuthSession } from '../auth/auth-session';
import { ThingsBoardFactoryApi } from './thingsboard-factory-api';
import {
  measurementAlarmPayload,
  sameAlarmConfiguration,
  type MeasurementAlarm,
} from '../../factory/model/measurement-alarm';
interface NativeRule {
  id?: { id: string };
  version?: number;
  entityId: { id: string; entityType: string };
  name: string;
  configuration: unknown;
  additionalInfo?: { factoryMeasurementAlarm?: MeasurementAlarm };
  [key: string]: unknown;
}
@Injectable({ providedIn: 'root' })
export class MeasurementAlarmsApi {
  private readonly http = inject(HttpClient);
  private readonly access = inject(AuthSession);
  private readonly api = inject(ThingsBoardFactoryApi);
  async list(assetId: string): Promise<NativeRule[]> {
    if (!/^[0-9a-f-]{36}$/i.test(assetId)) throw new Error('Select a saved asset.');
    const rows: NativeRule[] = [];
    try {
      for (let page = 0; page < 20; page++) {
        const result = await firstValueFrom(
          this.http
            .get<{ data: NativeRule[]; hasNext: boolean }>(
              `/api/alarm/rules/ASSET/${assetId}?pageSize=100&page=${page}`,
            )
            .pipe(timeout(15000)),
        );
        if (!Array.isArray(result.data) || typeof result.hasNext !== 'boolean')
          throw new Error('Invalid alarm-rule response.');
        if (result.data.some((r) => r.entityId?.id !== assetId))
          throw new Error('Alarm rules returned for another asset.');
        rows.push(...result.data);
        if (!result.hasNext) return rows;
      }
      throw new Error('Alarm-rule inventory exceeds the supported limit.');
    } catch (e) {
      if (e instanceof HttpErrorResponse && [403, 404, 405].includes(e.status))
        throw new Error(
          'Alarm-rule access is unavailable. Verify ThingsBoard compatibility and the TwynIX policy.',
        );
      throw e;
    }
  }
  async save(assetId: string, alarm: MeasurementAlarm, expected: NativeRule | null): Promise<void> {
    if (!this.access.canConfigure() || !(await this.access.canEditAsset(assetId)))
      throw new Error('A tenant administrator must configure alarm rules.');
    const asset = await firstValueFrom(this.api.loadMachine(assetId).pipe(timeout(15000)));
    const signal = asset.model.telemetry.find((s) => s.id === alarm.measurementId);
    if (!signal) throw new Error('Save the measurement before configuring its alarm.');
    const source = await firstValueFrom(
      this.api.resolveTelemetryEntity(signal, assetId).pipe(timeout(15000)),
    );
    const payload = measurementAlarmPayload(assetId, signal, source, alarm);
    const matches = (await this.list(assetId)).filter(
      (r) => r.additionalInfo?.factoryMeasurementAlarm?.measurementId === signal.id,
    );
    if (matches.length > 1) throw new Error('Duplicate rules found. Review them in ThingsBoard.');
    const current = matches[0] ?? null;
    if (!sameAlarmConfiguration(current, expected))
      throw new Error('The rule changed. Reopen it before saving.');
    if (current) {
      const old = current.additionalInfo?.factoryMeasurementAlarm;
      if (
        !old ||
        !sameAlarmConfiguration(
          current.configuration,
          measurementAlarmPayload(assetId, signal, source, old).configuration,
        )
      )
        throw new Error(
          'The native rule or measurement binding changed. Review it in ThingsBoard before replacing it.',
        );
    }
    // Validate generated expressions through the native script engine before a rule write.
    const create = Object.values(payload.configuration.createRules)[0]!.condition.expression
      .expression;
    const clear = payload.configuration.clearRule.condition.expression.expression;
    for (const [expression, value, expectedOutput] of [
      [create, alarm.threshold, false],
      [clear, alarm.clearAt, true],
    ] as const) {
      const tested = await firstValueFrom(
        this.http
          .post<{ output?: unknown; error?: unknown }>('/api/alarm/rule/testScript', {
            expression,
            arguments: { reading: { type: 'SINGLE_VALUE', ts: Date.now(), value } },
          })
          .pipe(timeout(15000)),
      );
      const output = typeof tested.output === 'string' ? tested.output.trim() : tested.output;
      if (tested.error || (output !== expectedOutput && output !== String(expectedOutput)))
        throw new Error('ThingsBoard could not validate the alarm expression. No rule was saved.');
    }
    const body = {
      ...payload,
      name: current?.name ?? payload.name,
      additionalInfo: { ...current?.additionalInfo, ...payload.additionalInfo },
      ...(current?.id ? { id: current.id } : {}),
      ...(current?.version !== undefined ? { version: current.version } : {}),
    };
    let saved: NativeRule;
    try {
      saved = await firstValueFrom(
        this.http.post<NativeRule>('/api/alarm/rule', body).pipe(timeout(20000)),
      );
    } catch {
      throw new Error('The save could not be confirmed. Reopen the rule before retrying.');
    }
    if (!saved.id?.id || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(saved.id.id))
      throw new Error('The save returned no valid rule ID. Refresh before retrying.');
    const read = await firstValueFrom(
      this.http.get<NativeRule>(`/api/alarm/rule/${saved.id.id}`).pipe(timeout(15000)),
    );
    if (
      read.entityId?.id !== assetId ||
      !sameAlarmConfiguration(read.configuration, payload.configuration) ||
      !sameAlarmConfiguration(read.additionalInfo?.factoryMeasurementAlarm, alarm)
    )
      throw new Error('Alarm-rule readback did not match. Reopen it before retrying.');
  }
}
