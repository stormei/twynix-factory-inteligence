import { Component, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';

let workspaceSequence = 0;
/** Studio twin-shell navigation adapted to Factory's existing property tree. */
@Component({
  selector: 'twx-asset-workspace',
  imports: [MatButtonModule],
  template: ` <div class="workspace" [class.collapsed]="collapsed()" [class.focused]="focused()">
    <aside [hidden]="focused()" [attr.aria-label]="navigationLabel()">
      <header>
        @if (!collapsed()) {
          <strong>{{ navigationLabel() }}</strong>
        }
        <button
          mat-icon-button
          type="button"
          (click)="collapsed.set(!collapsed())"
          [attr.aria-label]="
            (collapsed() ? 'Expand ' : 'Collapse ') + navigationLabel().toLowerCase()
          "
          [attr.aria-expanded]="!collapsed()"
          [attr.aria-controls]="navigationId"
        >
          <i
            [class]="collapsed() ? 'fa-solid fa-angles-right' : 'fa-solid fa-angles-left'"
            aria-hidden="true"
          ></i>
        </button>
      </header>
      <div class="navigation" [id]="navigationId" [hidden]="collapsed()">
        <ng-content select="[asset-navigation]" />
      </div>
    </aside>
    <div class="content"><ng-content /></div>
  </div>`,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    .workspace {
      display: grid;
      grid-template-columns: 236px minmax(0, 1fr);
    }
    .workspace.collapsed {
      grid-template-columns: 44px minmax(0, 1fr);
    }
    .workspace.focused {
      grid-template-columns: minmax(0, 1fr);
    }
    aside {
      border-right: 1px solid var(--tx-border-muted);
      background: var(--tx-surface-2);
      min-width: 0;
    }
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      min-height: 50px;
      padding: 0 8px 0 14px;
      border-bottom: 1px solid var(--tx-border-muted);
    }
    header strong {
      font-size: 11px;
      font-weight: 600;
      color: var(--tx-text-muted);
    }
    header button {
      width: 32px;
      height: 32px;
      padding: 0;
      flex: 0 0 32px;
    }
    header i {
      font-size: 13px;
    }
    .collapsed header {
      padding: 0 6px;
    }
    .navigation {
      padding: 12px 8px;
    }
    .content {
      min-width: 0;
    }
    [hidden] {
      display: none !important;
    }
    @media (max-width: 700px) {
      .workspace {
        grid-template-columns: 1fr;
      }
      .workspace.collapsed {
        grid-template-columns: 1fr;
      }
      aside {
        border-right: 0;
        border-bottom: 1px solid var(--tx-border-muted);
      }
      .navigation {
        max-height: 240px;
        overflow: auto;
      }
      .collapsed header {
        justify-content: flex-end;
      }
    }
  `,
})
export class TwynixAssetWorkspace {
  readonly navigationLabel = input('Asset configuration');
  readonly focused = input(false);
  readonly collapsed = signal(false);
  readonly navigationId = `asset-navigation-${++workspaceSequence}`;
}
