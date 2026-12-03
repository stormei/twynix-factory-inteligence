import { DOCUMENT, Injectable, inject } from '@angular/core';
import { AuthSession } from '../auth/auth-session';
import { ApplicationSettingsStore } from './application-settings';

/** Presentation preferences only. Never stores operational values or unsaved drafts. */
@Injectable({ providedIn: 'root' })
export class WorkspaceContext {
  private readonly document = inject(DOCUMENT);
  private readonly auth = inject(AuthSession);
  private readonly settings = inject(ApplicationSettingsStore);
  private key(scope: string) {
    return (
      'factory.workspace.v1:' +
      JSON.stringify([this.settings.settings().connection, this.auth.username(), scope])
    );
  }
  read(scope: string): unknown {
    try {
      return JSON.parse(
        this.document.defaultView?.sessionStorage.getItem(this.key(scope)) || 'null',
      );
    } catch {
      return null;
    }
  }
  write(scope: string, value: unknown) {
    try {
      this.document.defaultView?.sessionStorage.setItem(this.key(scope), JSON.stringify(value));
    } catch {
      /* Storage is optional; the current view remains usable. */
    }
  }
}
