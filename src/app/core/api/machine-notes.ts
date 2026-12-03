import { AuthSession } from '../auth/auth-session.js';
import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import { parseMachineNotes } from '../../factory/model/machine-notes';
@Injectable({ providedIn: 'root' })
export class MachineNotesApi {
  private readonly access = inject(AuthSession);
  private readonly http = inject(HttpClient);
  private path(id: string) {
    if (!/^[a-f0-9-]{36}$/i.test(id)) throw new Error('Select a machine.');
    return `/api/factory/machines/${id}/notes`;
  }
  async load(id: string) {
    try {
      const result = await firstValueFrom(
        this.http.get<{ journal: unknown; canWrite: boolean }>(this.path(id)).pipe(timeout(15000)),
      );
      return {
        journal: parseMachineNotes(result.journal),
        canWrite: result.canWrite === true && (await this.access.canEditAsset(id)),
        notice: '',
      };
    } catch (e) {
      if (!(e instanceof HttpErrorResponse) || ![404, 405].includes(e.status)) throw e;
      const attrs = await firstValueFrom(
        this.http
          .get<Array<{ key: string; value: unknown }>>(
            `/api/plugins/telemetry/ASSET/${id}/values/attributes/SERVER_SCOPE?keys=machineNotes`,
          )
          .pipe(timeout(15000)),
      );
      return {
        journal: parseMachineNotes(
          attrs.find((a) => a.key === 'machineNotes')?.value ?? {
            schemaVersion: 1,
            revision: 0,
            notes: [],
          },
        ),
        canWrite: false,
        notice: 'Shared notes require the updated TwynIX proxy.',
      };
    }
  }
  async save(id: string, body: unknown) {
    if (!(await this.access.canEditAsset(id))) throw new Error('Editing is not permitted.');
    try {
      return parseMachineNotes(
        await firstValueFrom(this.http.post(this.path(id), body).pipe(timeout(20000))),
      );
    } catch (e) {
      if (e instanceof HttpErrorResponse)
        throw new Error(e.error?.error || 'Could not save the note. Refresh and retry.');
      throw e;
    }
  }
}
