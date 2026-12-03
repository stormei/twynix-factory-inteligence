import { Component, input, output } from '@angular/core';
import { RouterLink, type Params } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
/** Shared recovery for a confirmed empty source scope. No writes or permission decisions. */
@Component({
  selector: 'factory-dashboard-scope-empty',
  imports: [RouterLink, MatButtonModule],
  template: `<section role="status" aria-label="Dashboard source scope">
    <i class="fa-solid fa-layer-group" aria-hidden="true"></i>
    <h2>No assets in this dashboard’s scope</h2>
    <p>{{ location() }} has no assets in the selected source scope.</p>
    <div class="actions">
      @if (editable()) {
        <button mat-stroked-button (click)="editRequested.emit()">Review dashboard scope</button>
      }
      @if (editHref(); as href) {
        <a mat-stroked-button [routerLink]="href" [queryParams]="editQuery()"
          >Review dashboard scope</a
        >
      }
      @if (manageLocations()) {
        <a mat-button routerLink="/organization">Sites &amp; areas</a>
      }
    </div>
    @if (!editable() && !editHref() && !manageLocations()) {
      <p class="guidance">Ask an engineer to review the dashboard’s sources.</p>
    }
  </section>`,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    section {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      min-height: 240px;
      padding: 32px 20px;
      background: var(--tx-surface-1);
      border: 1px solid var(--tx-border-subtle);
    }
    section > i {
      font-size: 24px;
      color: var(--tx-text-muted);
      margin-bottom: 16px;
    }
    h2 {
      font-size: 17px;
      line-height: 1.4;
      font-weight: 600;
      margin: 0 0 8px;
      color: var(--tx-text-strong);
    }
    p {
      font-size: 13px;
      line-height: 1.5;
      color: var(--tx-text-muted);
      margin: 0;
      max-width: 500px;
    }
    .actions {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 12px;
      flex-wrap: wrap;
      margin-top: 20px;
    }
    .actions:empty {
      display: none;
    }
    .guidance {
      margin-top: 12px;
    }
  `,
})
export class DashboardScopeEmpty {
  readonly location = input('This site');
  readonly editable = input(false);
  readonly manageLocations = input(false);
  readonly editHref = input<readonly string[] | null>(null);
  readonly editQuery = input<Params>({});
  readonly editRequested = output<void>();
}
