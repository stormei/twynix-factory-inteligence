import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { from, mergeMap, map, catchError, of, toArray, timeout } from 'rxjs';
@Injectable({ providedIn: 'root' })
export class ViewerAlarmCounts {
  private http = inject(HttpClient);
  load(ids: readonly string[]) {
    return from(ids.slice(0, 60)).pipe(
      mergeMap(
        (id) =>
          this.http
            .get<{ totalElements: number }>(`/api/alarm/ASSET/${id}`, {
              params: new HttpParams()
                .set('pageSize', 1)
                .set('page', 0)
                .set('searchStatus', 'ACTIVE')
                .set('sortProperty', 'createdTime')
                .set('sortOrder', 'DESC'),
            })
            .pipe(
              timeout(15000),
              map((r) => {
                if (!Number.isSafeInteger(r.totalElements) || r.totalElements < 0)
                  throw new Error('Invalid alarm count');
                return { id, count: r.totalElements as number | null, readAt: Date.now() };
              }),
              catchError(() => of({ id, count: null as number | null, readAt: Date.now() })),
            ),
        4,
      ),
      toArray(),
    );
  }
}
