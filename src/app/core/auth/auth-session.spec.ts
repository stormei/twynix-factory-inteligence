import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { firstValueFrom } from 'rxjs';
import { AuthSession } from './auth-session';
import type { NativePermissions } from './permissions';

const permissionUrl = '/api/permissions/allowedPermissions';
const engineer: NativePermissions = {
  genericPermissions: { ASSET: ['CREATE'] },
  groupPermissions: {
    workshop: { entityType: 'ASSET', operations: ['READ', 'WRITE_ATTRIBUTES'] },
  },
};

describe('Native authentication session boundaries', () => {
  let session: AuthSession;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    session = TestBed.inject(AuthSession);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  function denyEditing(): void {
    expect(session.canConfigure()).toBe(false);
    expect(session.canCreateAssets()).toBe(false);
    expect(session.canEngineerAssets()).toBe(false);
    expect(session.canDeleteAssets()).toBe(false);
    expect(session.canProvisionAvailability()).toBe(false);
  }

  function finishAccount(userId = 'user-1', email = 'operator@example.test'): void {
    backend.expectOne('/api/auth/user').flush({ id: { id: userId }, email });
    backend.expectOne('/access-level-labels.json').flush({ userGroups: {} });
    backend.expectOne(`/api/entityGroups/USER/${userId}`).flush([]);
  }

  async function login(permissions: NativePermissions, token = 'session-token'): Promise<void> {
    const signingIn = firstValueFrom(session.login('operator', 'fixture-only'));
    backend.expectOne('/api/auth/login').flush({ token });
    backend.expectOne(permissionUrl).flush({ userPermissions: permissions });
    finishAccount();
    await signingIn;
  }

  it('starts unauthenticated with no inferred permissions', async () => {
    expect(session.isAuthenticated()).toBe(false);
    expect(session.accessToken).toBeNull();
    expect(session.accessLevel()).toBe('Access unavailable');
    denyEditing();
    expect(await session.canEditAsset('asset-1')).toBe(false);
    backend.expectNone('/api/entityGroups/ASSET/asset-1');
  });

  it('rejects a login response without an access token', async () => {
    const signingIn = firstValueFrom(session.login('operator', 'fixture-only'));
    const rejected = expect(signingIn).rejects.toThrow(
      'ThingsBoard did not return an access token',
    );
    backend.expectOne('/api/auth/login').flush({ refreshToken: 'not-an-access-token' });
    await rejected;
    expect(session.isAuthenticated()).toBe(false);
    denyEditing();
    backend.expectNone(permissionUrl);
  });

  it('retains no editing grants when native permission loading fails', async () => {
    const signingIn = firstValueFrom(session.login('operator', 'fixture-only'));
    backend.expectOne('/api/auth/login').flush({ token: 'session-token' });
    backend.expectOne(permissionUrl).flush({}, { status: 503, statusText: 'Unavailable' });
    await signingIn;
    expect(session.isAuthenticated()).toBe(true);
    expect(session.accessLevel()).toBe('Access unavailable');
    denyEditing();
  });

  it('does not treat native permission vocabulary as user grants', async () => {
    const signingIn = firstValueFrom(session.login('operator', 'fixture-only'));
    backend.expectOne('/api/auth/login').flush({ token: 'session-token' });
    backend.expectOne(permissionUrl).flush({
      operations: ['ALL'],
      resources: ['TENANT', 'ASSET', 'RULE_CHAIN'],
    });
    finishAccount();
    await signingIn;
    denyEditing();
  });

  it('clears the token, identity and native grants on logout', async () => {
    await login({ genericPermissions: { ALL: ['ALL'] } });
    expect(session.canConfigure()).toBe(true);
    expect(session.userId()).toBe('user-1');
    session.logout();
    expect(session.isAuthenticated()).toBe(false);
    expect(session.accessToken).toBeNull();
    expect(session.userId()).toBeNull();
    expect(session.username()).toBeNull();
    denyEditing();
  });

  it('requires actual asset group membership and denies a failed native membership read', async () => {
    await login(engineer);
    expect(session.canCreateAssets()).toBe(true);
    expect(session.canConfigure()).toBe(false);
    const permitted = session.canEditAsset('asset-1');
    backend
      .expectOne('/api/entityGroups/ASSET/asset-1')
      .flush([{ entityType: 'ENTITY_GROUP', id: 'workshop' }]);
    expect(await permitted).toBe(true);
    const other = session.canEditAsset('asset-2');
    backend.expectOne('/api/entityGroups/ASSET/asset-2').flush([
      { entityType: 'ENTITY_GROUP', id: 'other' },
      { entityType: 'ASSET', id: 'workshop' },
    ]);
    expect(await other).toBe(false);
    const unavailable = session.canEditAsset('asset-3');
    backend
      .expectOne('/api/entityGroups/ASSET/asset-3')
      .flush({}, { status: 403, statusText: 'Forbidden' });
    expect(await unavailable).toBe(false);
  });

  it('does not grant editing from an asset-group response arriving after logout', async () => {
    await login(engineer);
    const checking = session.canEditAsset('asset-1');
    const request = backend.expectOne('/api/entityGroups/ASSET/asset-1');
    session.logout();
    request.flush([{ entityType: 'ENTITY_GROUP', id: 'workshop' }]);
    expect(await checking).toBe(false);
    denyEditing();
  });

  it('does not grant editing from an asset-group response belonging to a previous session', async () => {
    await login(engineer, 'first-token');
    const checking = session.canEditAsset('asset-1');
    const previous = backend.expectOne('/api/entityGroups/ASSET/asset-1');
    await login({}, 'second-token');
    previous.flush([{ entityType: 'ENTITY_GROUP', id: 'workshop' }]);
    expect(await checking).toBe(false);
    expect(session.accessToken).toBe('second-token');
    denyEditing();
  });

  it('does not apply a previous session permission response to the current session', async () => {
    const previousLogin = firstValueFrom(session.login('previous', 'fixture-only'));
    backend.expectOne('/api/auth/login').flush({ token: 'first-token' });
    const previousPermissions = backend.expectOne(permissionUrl);
    await login({}, 'second-token');
    previousPermissions.flush({ userPermissions: { genericPermissions: { ALL: ['ALL'] } } });
    // The old request still loads labels, but cannot install its native grants.
    finishAccount('user-1', 'operator@example.test');
    await previousLogin;
    expect(session.accessToken).toBe('second-token');
    denyEditing();
  });

  it('does not restore grants when a permission response arrives after logout', async () => {
    const signingIn = firstValueFrom(session.login('operator', 'fixture-only'));
    backend.expectOne('/api/auth/login').flush({ token: 'session-token' });
    const permissions = backend.expectOne(permissionUrl);
    session.logout();
    permissions.flush({ userPermissions: { genericPermissions: { ALL: ['ALL'] } } });
    backend.expectOne('/access-level-labels.json').flush({ userGroups: {} });
    backend.expectOne('/api/auth/user').flush({}, { status: 401, statusText: 'Unauthorized' });
    await signingIn;
    expect(session.isAuthenticated()).toBe(false);
    expect(session.accessToken).toBeNull();
    expect(session.userId()).toBeNull();
    denyEditing();
  });
});
