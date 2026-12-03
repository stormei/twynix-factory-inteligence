import { Component, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { firstValueFrom, timeout } from 'rxjs';
import { normalizeEndpoint } from '../../core/config/application-settings.model';
@Component({
  selector: 'factory-native-delivery',
  imports: [RouterLink, MatButtonModule, MatInputModule],
  template: `<header class="page-heading">
      <h1>Notifications &amp; schedules</h1>
      <a mat-button routerLink="/configuration">App settings</a>
    </header>
    <section>
      <h2>ThingsBoard console</h2>
      <div class="controls">
        <label class="twx-field"
          ><span>Console address</span
          ><input
            class="twx-input"
            matInput
            type="url"
            placeholder="https://thingsboard.example.com"
            [value]="origin()"
            (input)="origin.set($any($event.target).value)" /></label
        ><button mat-stroked-button (click)="saveOrigin()">Save address</button>
      </div>
      <p class="muted">Saved in this browser. Sign in separately to the console.</p>
    </section>
    <section>
      <header class="section-heading">
        <h2>Alarm notifications</h2>
        <button mat-stroked-button [disabled]="busy()" (click)="check()">
          {{ busy() ? 'Checking…' : 'Check native rules' }}
        </button>
      </header>
      <p role="status">{{ status() }}</p>
      @if (savedOrigin()) {
        <div class="links">
          <a
            mat-button
            [href]="savedOrigin() + '/notification/recipients'"
            target="_blank"
            rel="noopener noreferrer"
            >Recipients ↗</a
          ><a
            mat-button
            [href]="savedOrigin() + '/notification/templates'"
            target="_blank"
            rel="noopener noreferrer"
            >Templates ↗</a
          ><a
            mat-button
            [href]="savedOrigin() + '/notification/rules'"
            target="_blank"
            rel="noopener noreferrer"
            >Notification rules ↗</a
          >
        </div>
      }
      <p>
        Configure recipient groups, delivery channels and alarm triggers in ThingsBoard. Verify
        asset scope and delivery before enabling a rule.
      </p>
    </section>
    <section>
      <h2>Scheduled reports</h2>
      <ol>
        <li>
          Create a native ThingsBoard report template using authoritative finalized availability
          values.
        </li>
        <li>Choose the report execution user and verify its asset permissions.</li>
        <li>Configure timezone, recipients and a daily or weekly schedule in native Reporting.</li>
        <li>Verify a generated report and delivery before enabling the schedule.</li>
      </ol>
      @if (savedOrigin()) {
        <a mat-stroked-button [href]="savedOrigin()" target="_blank" rel="noopener noreferrer"
          >Open ThingsBoard ↗</a
        >
      }
      <p class="muted">
        Requires native Reporting support on your installation. App PDF layouts are browser-local
        and cannot be scheduled by ThingsBoard. No email is sent from this page.
      </p>
    </section>
    @if (error()) {
      <p class="failure" role="alert">{{ error() }}</p>
    }`,
  styleUrl: './engineering-workspace.scss',
  styles: `
    section {
      border-top: 1px solid var(--tx-border-subtle);
      padding: 24px 0;
      max-width: 900px;
    }
    h2 {
      font-size: 16px;
    }
    .controls,
    .links,
    .section-heading {
      display: flex;
      align-items: end;
      flex-wrap: wrap;
      gap: 16px;
    }
    .section-heading {
      align-items: center;
      justify-content: space-between;
    }
    .controls label {
      min-width: min(420px, 100%);
    }
    p,
    li {
      font-size: 13px;
      line-height: 1.6;
    }
    .muted {
      color: var(--tx-text-muted);
    }
    .failure {
      color: var(--tx-state-fault-text);
    }
    li {
      margin-bottom: 8px;
    }
  `,
})
export class NativeDelivery {
  private readonly http = inject(HttpClient);
  private readonly key = 'factory.native-console-origin.v1';
  readonly origin = signal('');
  readonly savedOrigin = signal('');
  readonly error = signal('');
  readonly status = signal('Native delivery has not been checked.');
  readonly busy = signal(false);
  constructor() {
    try {
      const value = localStorage.getItem(this.key);
      if (value) {
        const url = normalizeEndpoint(value);
        this.origin.set(url);
        this.savedOrigin.set(url);
      }
    } catch {
      /* No saved address is required. */
    }
  }
  saveOrigin() {
    this.error.set('');
    try {
      const url = normalizeEndpoint(this.origin());
      localStorage.setItem(this.key, url);
      this.origin.set(url);
      this.savedOrigin.set(url);
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Could not save the address.');
    }
  }
  async check() {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const result = await firstValueFrom(
        this.http
          .get<{ data: unknown[]; totalElements: number }>(
            '/api/notification/rules?pageSize=1&page=0',
          )
          .pipe(timeout(15000)),
      );
      if (!Array.isArray(result.data) || !Number.isSafeInteger(result.totalElements))
        throw new Error('Unexpected native rule response.');
      this.status.set(
        `${result.totalElements} native notification rules found. This does not verify recipients or delivery.`,
      );
    } catch (e) {
      this.status.set('Native delivery could not be verified.');
      this.error.set(
        e instanceof HttpErrorResponse
          ? e.status === 403
            ? 'Native notification access is denied. Check ThingsBoard permissions and TwynIX policy.'
            : e.status === 404
              ? 'Native notification API is unavailable on this deployment.'
              : 'Could not reach native notification rules. Retry after checking the connection.'
          : e instanceof Error
            ? e.message
            : 'Verification failed.',
      );
    } finally {
      this.busy.set(false);
    }
  }
}
