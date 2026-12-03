import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Subscription, catchError, from, map, mergeMap, of, timeout } from 'rxjs';
import { parseAssetImage } from '../model/asset-image';

/** View-scoped static presentation reads; never adds telemetry subscriptions. */
@Injectable()
export class FloorAssetImages {
  private readonly http = inject(HttpClient);
  readonly images = signal<Record<string, string>>({});
  readonly failed = signal(false);
  connect(ids: readonly string[]): Subscription {
    this.images.set({});
    this.failed.set(false);
    return from([...new Set(ids)])
      .pipe(
        mergeMap(
          (id) =>
            this.http
              .get<Array<{ key: string; value: unknown }>>(
                `/api/plugins/telemetry/ASSET/${encodeURIComponent(id)}/values/attributes/SERVER_SCOPE?keys=presentation`,
              )
              .pipe(
                timeout(15000),
                map((rows) => {
                  const raw = rows.find((row) => row.key === 'presentation')?.value;
                  const presentation = typeof raw === 'string' ? JSON.parse(raw) : raw;
                  const image: unknown = presentation?.image;
                  return { id, image: image === undefined ? '' : parseAssetImage(image) };
                }),
                catchError(() => {
                  this.failed.set(true);
                  return of({ id, image: '' });
                }),
              ),
          4,
        ),
      )
      .subscribe(({ id, image }) => {
        if (image) this.images.update((current) => ({ ...current, [id]: image }));
      });
  }
}
