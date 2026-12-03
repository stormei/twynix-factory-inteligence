import test from 'node:test';
import assert from 'node:assert/strict';
import { defer, throwError, of, retry, firstValueFrom } from 'rxjs';
import {
  machineReadRetry,
  machineLoadErrorMessage,
} from '../dist/app/core/api/machine-read-recovery.js';
test('transient machine reads recover within two bounded retries', async () => {
  let attempts = 0;
  const value = await firstValueFrom(
    defer(() => (++attempts < 3 ? throwError(() => ({ status: 0 })) : of('machine'))).pipe(
      retry(machineReadRetry(0)),
    ),
  );
  assert.equal(value, 'machine');
  assert.equal(attempts, 3);
});
test('persistent connection failures stop after three attempts', async () => {
  let attempts = 0;
  await assert.rejects(
    firstValueFrom(
      defer(() => {
        attempts++;
        return throwError(() => new ErrorWithStatus(503));
      }).pipe(retry(machineReadRetry(0))),
    ),
  );
  assert.equal(attempts, 3);
});
test('authorization and model failures are never retried or described as outages', async () => {
  for (const failure of [
    new ErrorWithStatus(401),
    new ErrorWithStatus(403),
    new Error('Invalid dashboard layout'),
  ]) {
    let attempts = 0;
    await assert.rejects(
      firstValueFrom(
        defer(() => {
          attempts++;
          return throwError(() => failure);
        }).pipe(retry(machineReadRetry(0))),
      ),
    );
    assert.equal(attempts, 1);
  }
  assert.equal(
    machineLoadErrorMessage(new Error('Invalid dashboard layout')),
    'Invalid dashboard layout',
  );
  assert.match(machineLoadErrorMessage({ status: 0 }), /connection/i);
  assert.match(machineLoadErrorMessage({ status: 401 }), /Sign in/);
});
class ErrorWithStatus extends Error {
  constructor(status) {
    super('HTTP failure');
    this.status = status;
  }
}
