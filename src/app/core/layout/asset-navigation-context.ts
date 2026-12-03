import { Injectable, inject, signal } from '@angular/core';
import { AuthSession } from '../auth/auth-session.js';

/** Loaded display identity only. Never an asset repository or operational-state cache. */
@Injectable({ providedIn: 'root' })
export class AssetNavigationContext {
  private readonly auth = inject(AuthSession);
  private readonly current = signal<{ id: string; name: string; account: string } | null>(null);
  publish(id: string, name: string): void {
    const account = this.auth.username();
    this.current.set(account ? { id, name, account } : null);
  }
  name(id: string): string {
    const value = this.current();
    return value?.id === id && value.account === this.auth.username() ? value.name : 'Asset';
  }
}
