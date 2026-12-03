import { NativePermissions, permits, permitsAny } from './permissions.js';
import { computed, inject, Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  Observable,
  tap,
  switchMap,
  map,
  catchError,
  of,
  firstValueFrom,
  timeout,
  forkJoin,
} from 'rxjs';

interface LoginResponse {
  token?: string;
  refreshToken?: string;
}

@Injectable({ providedIn: 'root' })
export class AuthSession {
  private readonly http = inject(HttpClient);
  private readonly accessTokenState = signal<string | null>(null);
  readonly userId = signal<string | null>(null);
  private readonly usernameState = signal<string | null>(null);

  private readonly permissionsState = signal<NativePermissions | null>(null);
  private readonly readOnlyLevel = signal('Read only');
  readonly accessLevel = computed(() => {
    if (!this.permissionsState()) return 'Access unavailable';
    if (this.canConfigure()) return 'Tenant administrator';
    if (this.canEngineerAssets() || this.canCreateAssets()) return 'Engineer';
    return this.readOnlyLevel();
  });
  readonly canConfigure = computed(() => permits(this.permissionsState(), 'TENANT', 'WRITE'));
  readonly canCreateAssets = computed(() => permits(this.permissionsState(), 'ASSET', 'CREATE'));
  readonly canEngineerAssets = computed(() =>
    permitsAny(this.permissionsState(), 'ASSET', 'WRITE_ATTRIBUTES'),
  );
  // Presentation mode follows native grants, never deployment role labels.
  readonly viewerMode = computed(
    () => !this.canConfigure() && !this.canEngineerAssets() && !this.canCreateAssets(),
  );
  readonly canDeleteAssets = computed(() => permits(this.permissionsState(), 'ASSET', 'DELETE'));
  readonly canProvisionAvailability = computed(
    () =>
      permits(this.permissionsState(), 'RULE_CHAIN', 'WRITE') &&
      permits(this.permissionsState(), 'RULE_CHAIN', 'CREATE'),
  );

  async canEditAsset(id: string): Promise<boolean> {
    const token = this.accessToken;
    if (!token || !this.canEngineerAssets()) return false;
    if (permits(this.permissionsState(), 'ASSET', 'WRITE_ATTRIBUTES')) return true;
    try {
      const groups = await firstValueFrom(
        this.http
          .get<Array<{ entityType: string; id: string }>>(
            `/api/entityGroups/ASSET/${encodeURIComponent(id)}`,
          )
          .pipe(timeout(15000)),
      );
      return (
        token === this.accessToken &&
        permits(
          this.permissionsState(),
          'ASSET',
          'WRITE_ATTRIBUTES',
          groups.filter((group) => group.entityType === 'ENTITY_GROUP').map((group) => group.id),
        )
      );
    } catch {
      return false;
    }
  }

  readonly isAuthenticated = computed(() => this.accessTokenState() !== null);
  readonly username = this.usernameState.asReadonly();

  get accessToken(): string | null {
    return this.accessTokenState();
  }

  login(username: string, password: string): Observable<LoginResponse> {
    this.logout();
    return this.http.post<LoginResponse>('/api/auth/login', { username, password }).pipe(
      timeout(15000),
      tap((result) => {
        if (!result.token) throw new Error('ThingsBoard did not return an access token');
        this.permissionsState.set(null);
        this.accessTokenState.set(result.token);
        this.usernameState.set(username);
      }),
      switchMap((result) =>
        this.http
          .get<{ userPermissions?: NativePermissions }>('/api/permissions/allowedPermissions')
          .pipe(
            timeout(15000),
            tap((info) => {
              if (result.token === this.accessToken)
                this.permissionsState.set(info.userPermissions ?? null);
            }),
            switchMap(() => this.loadAccountLabel().pipe(map(() => result))),
            // An unavailable permissions service must never grant editing privileges.
            catchError(() => of(result)),
          ),
      ),
    );
  }

  private loadAccountLabel(): Observable<unknown> {
    const token = this.accessToken;
    return forkJoin({
      user: this.http.get<{ id: { id: string }; email: string }>('/api/auth/user'),
      labels: this.http.get<{ userGroups: Record<string, string> }>('/access-level-labels.json'),
    }).pipe(
      timeout(10000),
      tap(({ user }) => {
        if (token === this.accessToken) this.userId.set(user.id.id);
      }),
      switchMap(({ user, labels }) =>
        this.http
          .get<Array<{ id: string }>>(`/api/entityGroups/USER/${encodeURIComponent(user.id.id)}`)
          .pipe(
            timeout(10000),
            tap((groups) => {
              if (token !== this.accessToken) return;
              this.usernameState.set(user.email);
              // Deployment labels describe native membership; they never authorize an action.
              const names = groups.map((group) => labels.userGroups[group.id]);
              this.readOnlyLevel.set(
                names.includes('Management')
                  ? 'Management'
                  : names.includes('Operator')
                    ? 'Operator'
                    : 'Read only',
              );
            }),
          ),
      ),
      catchError(() => of(null)),
    );
  }

  logout(): void {
    this.userId.set(null);
    this.readOnlyLevel.set('Read only');
    this.permissionsState.set(null);
    this.accessTokenState.set(null);
    this.usernameState.set(null);
  }
}
