import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { AuthSession } from '../../core/auth/auth-session';
import { MachineListPage } from '../machines/machine-list';
import { DashboardLibrary } from '../dashboards/dashboard-library';
@Component({
  selector: 'factory-setup',
  imports: [RouterLink, MachineListPage, DashboardLibrary],
  template: `<header class="setup-heading">
      <h1>Setup</h1>
      <nav class="fi-tabs" aria-label="Setup sections">
        <a routerLink="/setup" [attr.aria-current]="section() !== 'views' ? 'page' : null"
          >Equipment</a
        ><a
          routerLink="/setup"
          [queryParams]="{ section: 'views' }"
          [attr.aria-current]="section() === 'views' ? 'page' : null"
          >Dashboards</a
        >
        @if (access.canConfigure()) {
          <a routerLink="/organization">Sites &amp; areas</a>
        }
      </nav>
    </header>
    @if (section() === 'views') {
      <factory-dashboard-library [engineering]="true" [embedded]="true" />
    } @else {
      <factory-machine-list [embedded]="true" />
    }`,
  styles: `
    .setup-heading {
      display: flex;
      gap: 18px;
      align-items: center;
      flex-wrap: wrap;
      border-bottom: 1px solid var(--tx-border-subtle);
      margin-bottom: 20px;
    }
    h1 {
      font-size: 26px;
      font-weight: 600;
      margin: 0;
    }
    .setup-heading span {
      font-size: 12px;
      color: var(--tx-text-muted);
    }
    nav {
      display: flex;
      gap: 6px;
      margin-bottom: -1px;
    }
    nav a {
      padding: 10px 14px;
      color: var(--tx-text-muted);
      text-decoration: none;
      font-size: 13px;
      border-bottom: 2px solid transparent;
    }
    nav a[aria-current='page'] {
      color: var(--tx-color-link);
      border-color: var(--tx-color-link);
    }
  `,
})
export class SetupPage {
  readonly access = inject(AuthSession);
  private readonly route = inject(ActivatedRoute);
  readonly section = toSignal(
    this.route.queryParamMap.pipe(map((p) => p.get('section') || 'equipment')),
    { initialValue: 'equipment' },
  );
}
