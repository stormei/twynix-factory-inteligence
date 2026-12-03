import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import { AuthSession } from '../auth/auth-session';
import {
  parseViewerWorkspace,
  viewerAllowsAsset,
  viewerAllowsDashboard,
  ViewerWorkspace,
} from '../../factory/model/viewer-workspace';
@Injectable({ providedIn: 'root' })
export class ViewerWorkspaceStore {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthSession);
  readonly profile = signal<ViewerWorkspace | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  private generation = 0;
  private supported = false;
  private pending: Promise<void> | null = null;
  readonly isViewer = this.auth.viewerMode;
  constructor() {
    effect(() => {
      const token = this.auth.accessToken,
        id = this.auth.userId();
      untracked(() => {
        this.generation++;
        this.pending = null;
        this.loading.set(false);
        this.profile.set(null);
        this.error.set('');
        if (token && id) void this.refresh();
      });
    });
  }
  async ready() {
    const token = this.auth.accessToken,
      id = this.auth.userId();
    // Initialization/account effects may supersede a read that ready() already awaited.
    // Wait for the active generation, never evaluate scope while its profile is loading.
    do {
      await this.refresh();
      if (token !== this.auth.accessToken || id !== this.auth.userId())
        throw new Error('Account changed. Reopen this asset.');
    } while (this.loading());
    if (this.error()) throw new Error(this.error());
  }
  refresh(): Promise<void> {
    if (this.pending) return this.pending;
    const request = this.readProfile();
    this.pending = request;
    void request.finally(() => {
      if (this.pending === request) this.pending = null;
    });
    return request;
  }
  private async readProfile() {
    const id = this.auth.userId(),
      generation = ++this.generation;
    if (!id) {
      this.loading.set(false);
      this.error.set('Account identity is unavailable. Sign in again.');
      return;
    }
    this.loading.set(true);
    this.error.set('');
    try {
      let profile: ViewerWorkspace | null;
      try {
        const value = await firstValueFrom(
          this.http.get<unknown>('/api/factory/viewer-workspace').pipe(timeout(15000)),
        );
        profile = parseViewerWorkspace(value);
        if (generation === this.generation) this.supported = true;
      } catch (e) {
        // A legacy proxy has no assignment-save route either; native access remains authoritative.
        // Once supported in this session, never expand on an unavailable assignment endpoint.
        if (!this.supported && e instanceof HttpErrorResponse && [404, 405].includes(e.status))
          profile = null;
        else throw e;
      }

      if (generation === this.generation) this.profile.set(profile);
    } catch {
      if (generation === this.generation)
        this.error.set(
          'Viewer assignments could not be loaded. Contact your administrator or retry.',
        );
    } finally {
      if (generation === this.generation) this.loading.set(false);
    }
  }
  allowsAsset(id: string) {
    return (
      !this.auth.viewerMode() ||
      (!this.error() && !this.loading() && viewerAllowsAsset(this.profile(), id))
    );
  }
  allowsDashboard(asset: string, id: string) {
    return (
      !this.auth.viewerMode() || (!this.error() && viewerAllowsDashboard(this.profile(), asset, id))
    );
  }
}
