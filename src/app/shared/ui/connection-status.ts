import { Component, computed, input } from '@angular/core';
import type { RealtimeConnectionState } from '../../core/realtime/thingsboard-realtime.js';

@Component({
  selector: 'factory-connection-status',
  template: `@if (state() !== 'idle') {
    <span [title]="message()" [attr.aria-label]="'Telemetry connection: ' + label()"
      ><i [class.connected]="state() === 'connected'" aria-hidden="true"></i>{{ label() }}</span
    >
  }`,
  styles: `
    :host {
      display: inline-flex;
    }
    span {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      white-space: nowrap;
      color: var(--tx-text-subtle);
      font-size: 12px;
    }
    i {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--tx-text-subtle);
    }
    .connected {
      background: var(--tx-color-success);
    }
  `,
})
export class ConnectionStatus {
  readonly state = input.required<RealtimeConnectionState | 'idle'>();
  readonly message = input('');
  protected readonly label = computed(
    () =>
      ({
        connecting: 'Connecting',
        connected: 'Connected',
        reconnecting: 'Reconnecting',
        unavailable: 'Unavailable',
        idle: '',
      })[this.state()],
  );
}
