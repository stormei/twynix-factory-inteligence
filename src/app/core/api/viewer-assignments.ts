import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import { AuthSession } from '../auth/auth-session';
import { parseViewerWorkspace, ViewerWorkspace } from '../../factory/model/viewer-workspace';
@Injectable({ providedIn: 'root' })
export class ViewerAssignmentsApi {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthSession);
  async users() {
    const users: Array<{ id: { id: string }; email: string }> = [];
    for (let page = 0; page < 50; page++) {
      const r = await firstValueFrom(
        this.http
          .get<{ data: Array<{ id: { id: string }; email: string }>; hasNext: boolean }>(
            `/api/userInfos/all?pageSize=100&page=${page}&sortProperty=email&sortOrder=ASC`,
          )
          .pipe(timeout(15000)),
      );
      users.push(...r.data);
      if (!r.hasNext) return users;
    }
    throw new Error('User directory exceeds the supported setup limit.');
  }
  async load(id: string) {
    const rows = await firstValueFrom(
      this.http
        .get<Array<{ key: string; value: unknown }>>(
          `/api/plugins/telemetry/USER/${id}/values/attributes/SERVER_SCOPE?keys=viewerWorkspace`,
        )
        .pipe(timeout(15000)),
    );
    return parseViewerWorkspace(rows.find((r) => r.key === 'viewerWorkspace')?.value);
  }
  async save(id: string, profile: ViewerWorkspace, expected: ViewerWorkspace | null) {
    if (!this.auth.canConfigure()) throw new Error('Administrator access required.');
    try {
      const saved = await firstValueFrom(
        this.http
          .put<unknown>(`/api/factory/viewers/${id}/workspace`, {
            profile: parseViewerWorkspace(profile),
            expected,
          })
          .pipe(timeout(20000)),
      );
      const verified = await this.load(id);
      if (JSON.stringify(verified) !== JSON.stringify(parseViewerWorkspace(saved)))
        throw new Error('Saved assignments could not be verified. Reload before retrying.');
      return verified!;
    } catch (e: any) {
      throw new Error(
        [404, 405].includes(e.status)
          ? 'Viewer assignment saves require the updated TwynIX proxy.'
          : e.error?.error || e.message || 'Assignments could not be saved.',
      );
    }
  }
}
