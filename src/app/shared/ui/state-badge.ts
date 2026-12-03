import { Component, computed, input } from '@angular/core';

/** Styles a supplied value. Never computes industrial state or freshness. */
@Component({
  selector: 'factory-state-badge',
  template: `<span [class]="'badge ' + stateClass()" [class.large]="large()">{{ value() }}</span>`,
  styles: `
    :host {
      display: inline-flex;
      max-width: 100%;
    }
    .badge {
      display: inline-flex;
      align-items: center;
      min-height: 26px;
      padding: 3px 8px;
      border-radius: var(--tx-radius-sm);
      font-size: 12px;
      font-weight: 600;
      background: var(--tx-surface-3);
      color: var(--tx-text-secondary);
      overflow-wrap: anywhere;
    }
    .large {
      font-size: 22px;
      min-height: 40px;
      padding: 4px 12px;
    }
    .running {
      background: var(--tx-state-running-surface);
      color: var(--tx-state-running-text);
    }
    .idle {
      background: var(--tx-state-idle-surface);
      color: var(--tx-state-idle-text);
    }
    .stopped {
      background: var(--tx-state-stopped-surface);
      color: var(--tx-state-stopped-text);
    }
    .setup {
      background: var(--tx-state-setup-surface);
      color: var(--tx-state-setup-text);
    }
    .fault {
      background: var(--tx-state-fault-surface);
      color: var(--tx-state-fault-text);
    }
  `,
})
export class StateBadge {
  readonly value = input.required<string>();
  readonly large = input(false);
  protected readonly stateClass = computed(() => {
    const state = this.value().toLowerCase();
    return ['running', 'idle', 'stopped', 'setup', 'fault'].includes(state) ? state : 'unknown';
  });
}
