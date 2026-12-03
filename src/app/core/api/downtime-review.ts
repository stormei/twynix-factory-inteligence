import { AuthSession } from '../auth/auth-session.js';
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom, timeout, takeUntil, NEVER, type Observable } from 'rxjs';
import { parseDowntimeJournal, type DowntimeReason } from '../../factory/model/downtime-review';
import { decodeDowntimeStorage } from '../../factory/model/downtime-journal-storage';
@Injectable({ providedIn: 'root' })
export class DowntimeReviewApi {
  private readonly access = inject(AuthSession);
  private readonly http = inject(HttpClient);
  private path(machineId: string) {
    if (!/^[a-f0-9-]{36}$/i.test(machineId)) throw new Error('Select a saved machine.');
    return `/api/factory/machines/${machineId}/downtime`;
  }
  private async request(url: string, body?: unknown) {
    try {
      const result = await firstValueFrom(
        (body === undefined
          ? this.http.get<unknown>(url)
          : this.http.post<unknown>(url, body)
        ).pipe(timeout(30000)),
      );
      return parseDowntimeJournal(result);
    } catch (e) {
      if (e instanceof HttpErrorResponse) {
        if (e.status === 404 || e.status === 405)
          throw new Error('Downtime review requires the updated TwynIX proxy.');
        if (e.status === 409 && /storage is full/i.test(String(e.error?.error)))
          throw new Error(
            'This update exceeds the review storage limit. Saved detail is retained. An administrator must resolve capacity before continuing.',
          );
        throw new Error(
          typeof e.error?.error === 'string'
            ? e.error.error
            : 'Could not complete downtime review. Try again.',
        );
      }
      throw e;
    }
  }
  async load(machineId: string, cancelled?: Observable<void>) {
    // Existing attribute reads remain available before the guarded write extension is deployed.
    this.path(machineId);
    const attributes = await firstValueFrom(
      this.http
        .get<Array<{ key: string; value: unknown }>>(
          `/api/plugins/telemetry/ASSET/${machineId}/values/attributes/SERVER_SCOPE?keys=downtimeReview`,
        )
        .pipe(timeout(30000), takeUntil(cancelled ?? NEVER)),
    );
    const raw = attributes.find((a) => a.key === 'downtimeReview')?.value;
    let journal = parseDowntimeJournal(
      raw === undefined
        ? { schemaVersion: 1, revision: 0, periods: [] }
        : await decodeDowntimeStorage(raw),
    );
    const permissions = await this.permissions(machineId, cancelled);
    return {
      journal,
      canWrite: permissions.canAnnotate,
      canPrepare: permissions.canPrepare,
      notice: permissions.notice,
    };
  }
  async permissions(machineId: string, cancelled?: Observable<void>) {
    try {
      const result = await firstValueFrom(
        this.http
          .get<{ canAnnotate: boolean; canPrepare: boolean }>(`${this.path(machineId)}/access`)
          .pipe(timeout(15000), takeUntil(cancelled ?? NEVER)),
      );
      if (typeof result.canAnnotate !== 'boolean' || typeof result.canPrepare !== 'boolean')
        throw new Error('Invalid permissions response.');
      return { ...result, notice: '' };
    } catch (e) {
      // Legacy deployment: retain the existing administrator flow, never delegate by a frontend label.
      if (e instanceof HttpErrorResponse && [404, 405].includes(e.status)) {
        const admin = this.access.canConfigure() && (await this.access.canEditAsset(machineId));
        return { canAnnotate: admin, canPrepare: admin, notice: '' };
      }
      return {
        canAnnotate: false,
        canPrepare: false,
        notice: 'Reason permissions are unavailable. You can still inspect saved stops.',
      };
    }
  }

  async prepare(machineId: string, day: string) {
    if (!this.access.canConfigure() || !(await this.access.canEditAsset(machineId)))
      throw new Error('Editing is not permitted.');
    return this.request(`${this.path(machineId)}/${encodeURIComponent(day)}/prepare`, {});
  }
  async save(
    machineId: string,
    day: string,
    eventId: string,
    expectedRevision: number,
    reasonId: DowntimeReason | null,
    note: string,
    requestId: string,
  ) {
    if (!(await this.permissions(machineId)).canAnnotate)
      throw new Error('Assigning downtime reasons is not permitted.');
    return this.request(`${this.path(machineId)}/${encodeURIComponent(day)}/reason`, {
      eventId,
      expectedRevision,
      reasonId,
      note,
      requestId,
    });
  }
}
