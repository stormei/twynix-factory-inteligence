import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { workspaceReturnUrl } from './navigation-model';
/** Route context only. No telemetry, model, token or browser persistence. */
@Injectable({ providedIn: 'root' })
export class WorkflowReturn {
  readonly focusedEditor = signal(false);
  private readonly router = inject(Router);
  editorQuery() {
    return { returnTo: workspaceReturnUrl(this.router.url, '/machines') };
  }
  target(fallback: string) {
    return workspaceReturnUrl(
      this.router.parseUrl(this.router.url).queryParams['returnTo'],
      fallback,
    );
  }
  returnTo(fallback: string) {
    return this.router.navigateByUrl(this.target(fallback));
  }
}
