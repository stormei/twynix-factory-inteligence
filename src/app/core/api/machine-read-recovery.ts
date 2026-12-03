import { throwError, timer } from 'rxjs';

/** Retry only transient reads, never authorization/model failures or writes. */
export function machineReadRetry(delayMs = 600) {
  return {
    count: 2,
    delay: (error: unknown, attempt: number) => {
      const status =
        typeof error === 'object' && error !== null && 'status' in error ? error.status : undefined;
      return [0, 502, 503, 504].includes(status as number)
        ? timer(delayMs * attempt)
        : throwError(() => error);
    },
  };
}

export function machineLoadErrorMessage(error: unknown): string {
  const status =
    typeof error === 'object' && error !== null && 'status' in error
      ? Number(error.status)
      : undefined;
  if (status === 401) return 'Session expired. Sign in again.';
  if (status === 403) return 'You do not have access to this asset.';
  if (status === 0) return 'Could not reach the data service. Check the connection and retry.';
  if (status === 404) return 'Asset not found.';
  if (status !== undefined && status >= 500) return 'ThingsBoard request failed. Try again.';
  if (error instanceof Error) return error.message;
  return 'Could not load asset data.';
}
