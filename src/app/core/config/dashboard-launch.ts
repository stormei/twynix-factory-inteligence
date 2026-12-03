import { Injectable, inject } from '@angular/core';
import { AuthSession } from '../auth/auth-session';
import type { SiteDashboardScope } from '../../factory/model/site-dashboards';
export interface NewSiteDashboard {
  siteId: string;
  name: string;
  isDefault: boolean;
  scope: SiteDashboardScope;
}
/** One-use draft transfer only; no persisted model, token, telemetry or runtime state. */
@Injectable({ providedIn: 'root' })
export class DashboardLaunch {
  private readonly access = inject(AuthSession);
  private pending: { nonce: string; caller: string | null; value: NewSiteDashboard } | null = null;
  put(value: NewSiteDashboard) {
    const nonce = crypto.randomUUID();
    this.pending = { nonce, caller: this.access.accessToken, value: structuredClone(value) };
    return nonce;
  }
  take(nonce: string, siteId: string): NewSiteDashboard {
    const p = this.pending;
    this.pending = null;
    if (
      !p ||
      p.nonce !== nonce ||
      p.value.siteId !== siteId ||
      p.caller !== this.access.accessToken
    )
      throw new Error('This new dashboard draft expired. Create it again from Dashboards.');
    return p.value;
  }
  clear() {
    this.pending = null;
  }
}
