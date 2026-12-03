import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { Router, NavigationEnd } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { WorkspaceContext } from '../config/workspace-context';
import { ApplicationSettingsStore } from '../config/application-settings';
import { AuthSession } from '../auth/auth-session';
import { reportReturnUrl } from './navigation-model';
/** Last completed viewing task only; account/connection-scoped through the existing preference store. */
@Injectable({ providedIn: 'root' })
export class TaskNavigation {
  private readonly context = inject(WorkspaceContext);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthSession);
  private readonly settings = inject(ApplicationSettingsStore);
  private readonly revision = signal(0);
  readonly reportsHref = computed(() => {
    this.auth.username();
    this.settings.settings().connection;
    this.revision();
    const value = this.context.read('task-navigation') as { reports?: unknown } | null;
    return reportReturnUrl(value?.reports) || '/reports';
  });
  readonly reportsLink = computed(() => this.router.parseUrl(this.reportsHref()));
  constructor() {
    this.router.events.pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe((event) => {
      if (event instanceof NavigationEnd) this.record(event.urlAfterRedirects);
    });
    this.record(this.router.url);
  }
  record(url: string): void {
    const reports = reportReturnUrl(url);
    if (!reports) return;
    this.context.write('task-navigation', { reports });
    this.revision.update((value) => value + 1);
  }
}
