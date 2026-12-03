import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom, timeout, takeUntil, NEVER, type Observable } from 'rxjs';
import {
  parseMachineAlarm,
  alarmQueryParameters,
  type AlarmListOptions,
} from '../../factory/model/machine-alarms';
@Injectable({ providedIn: 'root' })
export class MachineAlarmsApi {
  private readonly http = inject(HttpClient);
  async load(
    id: string,
    status: string,
    page: number,
    start?: number,
    end?: number,
    options: AlarmListOptions = {},
    cancelled?: Observable<void>,
  ) {
    if (!/^[a-f0-9-]{36}$/i.test(id)) throw new Error('Select a saved machine.');
    const query = alarmQueryParameters(options);
    let params = new HttpParams()
      .set('pageSize', 50)
      .set('page', page)
      .set('searchStatus', status)
      .set('sortProperty', query.sortProperty)
      .set('sortOrder', query.sortOrder)
      .set('fetchOriginator', true);
    if (query.textSearch) params = params.set('textSearch', query.textSearch);
    if (start !== undefined && end !== undefined)
      params = params.set('startTime', start).set('endTime', end);
    const response = await firstValueFrom(
      this.http
        .get<{ data: unknown[]; hasNext: boolean; totalElements: number }>(
          `/api/alarm/ASSET/${id}`,
          { params },
        )
        .pipe(timeout(15000), takeUntil(cancelled ?? NEVER)),
    );
    if (
      !Array.isArray(response.data) ||
      typeof response.hasNext !== 'boolean' ||
      !Number.isSafeInteger(response.totalElements) ||
      response.totalElements < 0
    )
      throw new Error('Invalid alarm page.');
    return { ...response, data: response.data.map(parseMachineAlarm) };
  }
  async acknowledge(id: string) {
    if (!/^[a-f0-9-]{36}$/i.test(id)) throw new Error('Invalid alarm.');
    await firstValueFrom(this.http.post(`/api/alarm/${id}/ack`, {}).pipe(timeout(15000)));
    const result = parseMachineAlarm(
      await firstValueFrom(this.http.get(`/api/alarm/${id}`).pipe(timeout(15000))),
    );
    if (!result.status.endsWith('_ACK'))
      throw new Error('Acknowledgement could not be confirmed. Refresh before retrying.');
  }
}
