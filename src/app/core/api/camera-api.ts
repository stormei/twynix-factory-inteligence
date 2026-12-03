import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, timeout, throwError } from 'rxjs';

/** Safe camera metadata from TwynIX; provider URLs and credentials remain server-side. */
export interface CameraAsset {
  id: string;
  name: string;
  label?: string;
  location?: string;
  enabled?: boolean;
  supportsSnapshot?: boolean;
}

@Injectable({ providedIn: 'root' })
export class CameraApi {
  private readonly http = inject(HttpClient);
  list() {
    return this.http
      .get<{ data: CameraAsset[]; hasNext?: boolean }>('/api/cameras', {
        params: { pageSize: 1000, page: 0 },
      })
      .pipe(
        timeout(20000),
        map((result) => ({
          cameras: (result.data ?? []).filter(
            (camera) => camera.enabled !== false && camera.supportsSnapshot !== false,
          ),
          limited: result.hasNext === true,
        })),
      );
  }
  snapshot(id: string) {
    if (!/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id))
      return throwError(() => new Error('Select a cameran asset.'));
    return this.http.get(`/api/cameras/${id}/snapshot`, { responseType: 'blob' }).pipe(
      timeout(20000),
      map((blob) => {
        if (
          !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(
            blob.type.split(';')[0]!.trim().toLowerCase(),
          ) ||
          !blob.size ||
          blob.size > 10 * 1024 * 1024
        )
          throw new Error('The camera returned an unsupported snapshot.');
        return blob;
      }),
    );
  }
}
