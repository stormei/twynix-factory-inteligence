import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import { AuthSession } from '../auth/auth-session';
import type { DiagnosticCheck } from '../../factory/model/engineering-diagnostics';
interface Fixture {
  name: string;
  calendar: unknown;
  runTs: number;
  maxSampleAgeSeconds: number;
  rows: unknown[];
  expected: Record<string, unknown>;
}
@Injectable({ providedIn: 'root' })
export class MonitoringValidation {
  private readonly http = inject(HttpClient);
  private readonly access = inject(AuthSession);
  private async execute(
    script: string,
    msg: unknown,
    metadata: unknown,
  ): Promise<{ msg: Record<string, unknown>; metadata: Record<string, unknown>; msgType: string }> {
    const response = await firstValueFrom(
      this.http
        .post<{ output: unknown; error?: string }>('/api/calculatedField/testScript', {
          expression:
            'var msg=JSON.parse(body);var metadata=JSON.parse(meta);var msgType="TEST";\n' + script,
          arguments: {
            body: { type: 'SINGLE_VALUE', ts: 1, value: JSON.stringify(msg) },
            meta: { type: 'SINGLE_VALUE', ts: 1, value: JSON.stringify(metadata) },
          },
        })
        .pipe(timeout(20000)),
    );
    if (response.error) throw new Error('Native script test failed.');
    const value =
      typeof response.output === 'string' ? JSON.parse(response.output) : response.output;
    if (
      !value ||
      typeof value !== 'object' ||
      !value.msg ||
      !value.metadata ||
      value.msgType === 'FACTORY_AVAILABILITY_ERROR'
    )
      throw new Error('Native script returned an invalid or failed fixture.');
    return value;
  }
  async run(update: (result: DiagnosticCheck) => void): Promise<void> {
    if (!this.access.canConfigure())
      throw new Error('A tenant administrator must run calculation validation.');
    const spec = await firstValueFrom(
      this.http
        .get<{ schemaVersion: number; prepare: string; integrate: string; cases: Fixture[] }>(
          '/monitoring-validation-v1.json',
        )
        .pipe(timeout(10000)),
    );
    if (spec.schemaVersion !== 1 || !Array.isArray(spec.cases) || spec.cases.length > 10)
      throw new Error('Invalid validation fixtures.');
    for (const [index, c] of spec.cases.entries()) {
      try {
        const prepared = await this.execute(
          spec.prepare,
          { runTs: c.runTs, maxSampleAgeSeconds: c.maxSampleAgeSeconds },
          { ss_productionCalendar: JSON.stringify(c.calendar), availabilitySummary: '' },
        );
        const result = await this.execute(spec.integrate, prepared.msg, {
          ...prepared.metadata,
          machineState: JSON.stringify(c.rows),
        });
        const envelope = result.msg as { ts?: number; values?: Record<string, unknown> };
        const summary = envelope.values?.['availabilitySummary'] as
          Record<string, unknown> | undefined;
        if (
          result.msgType !== 'POST_TELEMETRY_REQUEST' ||
          !summary ||
          envelope.ts !== summary['calculatedAt']
        )
          throw new Error('Unexpected native output.');
        for (const [key, expected] of Object.entries(c.expected))
          if (summary[key] !== expected)
            throw new Error('Native result did not match the controlled fixture.');
        if (
          !summary['availabilityValid'] &&
          ('availabilityPercent' in summary || 'availabilityPercent' in envelope.values!)
        )
          throw new Error('Invalid fixture exposed a percentage.');
        // A repeated test invocation must not change any output or write telemetry.
        const retry = await this.execute(spec.integrate, prepared.msg, {
          ...prepared.metadata,
          machineState: JSON.stringify(c.rows),
        });
        if (JSON.stringify(retry.msg) !== JSON.stringify(result.msg))
          throw new Error('Retry changed the fixture output.');
        update({
          id: `fixture-${index}`,
          label: c.name,
          status: 'ok',
          detail: 'Native script fixture passed; no telemetry was written',
        });
      } catch (e) {
        update({
          id: `fixture-${index}`,
          label: c.name,
          status: 'attention',
          detail: e instanceof Error ? e.message : 'Validation failed',
        });
      }
    }
  }
}
