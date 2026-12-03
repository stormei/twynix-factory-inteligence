import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import {
  catchError,
  defer,
  EMPTY,
  expand,
  map,
  Observable,
  of,
  reduce,
  switchMap,
  throwError,
} from 'rxjs';

export interface CalculatedFieldRecord {
  id?: string | { id?: string };
  name?: string;
  type?: string;
  configuration?: Record<string, unknown>;
}
export interface CalculatedFieldPage {
  data: CalculatedFieldRecord[];
  hasNext: boolean;
}

/** Caller-authorized reads only. Never mask permission failures or retry writes. */
export function loadMachineCalculatedFields(
  http: HttpClient,
  machineId: string,
): Observable<{ data: CalculatedFieldRecord[] }> {
  const id = encodeURIComponent(machineId);
  const modern = `/api/calculatedField/ASSET/${id}`;
  const legacy = `/api/ASSET/${id}/calculatedFields`;
  const read = (path: string, page: number) =>
    http
      .get<CalculatedFieldPage>(path, {
        params: new HttpParams().set('pageSize', 100).set('page', page).set('type', 'SCRIPT'),
      })
      .pipe(
        map((result) => {
          if (
            !result ||
            !Array.isArray(result.data) ||
            typeof result.hasNext !== 'boolean' ||
            (result.hasNext && result.data.length === 0)
          )
            throw new Error('Invalid ThingsBoard calculated-field page.');
          return { path, page, result };
        }),
      );
  return defer(() => read(modern, 0)).pipe(
    catchError((error: unknown) =>
      error instanceof HttpErrorResponse &&
      [404, 405].includes(error.status) &&
      !/Asset with id .* is not found/i.test(String(error.error?.message ?? ''))
        ? read(legacy, 0)
        : throwError(() => error),
    ),
    switchMap((first) =>
      of(first).pipe(
        expand((current) => {
          if (!current.result.hasNext) return EMPTY;
          if (current.page >= 999)
            return throwError(() => new Error('Too many calculated fields.'));
          return read(current.path, current.page + 1);
        }, 1),
        reduce(
          (fields, current) => [...fields, ...current.result.data],
          [] as CalculatedFieldRecord[],
        ),
      ),
    ),
    map((data) => ({ data })),
  );
}
