import { Component } from '@angular/core';

/** Dashboards has its own primary destination; Shop floor no longer hides it in a title menu. */
@Component({
  selector: 'factory-monitor-navigation',
  template: '<h1>Shop floor</h1>',
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    h1 {
      margin: 0;
      padding: 4px 0;
      color: var(--tx-text-strong);
      font-size: clamp(24px, 2.2vw, 30px);
      font-weight: 600;
      letter-spacing: -0.035em;
      line-height: 1.3;
    }
  `,
})
export class MonitorNavigation {}
