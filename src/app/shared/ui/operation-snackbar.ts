import { Component, Injectable, inject } from '@angular/core';
import { MAT_SNACK_BAR_DATA, MatSnackBar, MatSnackBarRef } from '@angular/material/snack-bar';

type NotificationSeverity = 'success' | 'warning' | 'failure';
interface NotificationData {
  severity: NotificationSeverity;
  message: string;
}

@Component({
  selector: 'factory-operation-snackbar',
  template: `
    <div class="notification" [class]="'notification ' + data.severity">
      <i [class]="'fa-solid ' + icon" aria-hidden="true"></i>
      <span
        ><strong>{{ label }}</strong
        >{{ data.message }}</span
      >
      <button type="button" aria-label="Dismiss notification" (click)="ref.dismiss()">
        <i class="fa-solid fa-xmark" aria-hidden="true"></i>
      </button>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .notification {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 8px;
      border-left: 3px solid var(--notification-accent);
      color: var(--tx-text-default);
    }
    .success {
      --notification-accent: var(--tx-color-success);
    }
    .warning {
      --notification-accent: var(--tx-color-warning);
    }
    .failure {
      --notification-accent: var(--tx-color-danger);
    }
    .notification > i {
      margin-left: 8px;
      color: var(--notification-accent);
      font-size: 18px;
    }
    span {
      flex: 1;
      min-width: 0;
      overflow-wrap: anywhere;
      font-size: 13px;
    }
    strong {
      display: block;
      margin-bottom: 2px;
      font-weight: 600;
    }
    button {
      display: grid;
      place-items: center;
      flex: none;
      width: 36px;
      height: 36px;
      border: 0;
      border-radius: var(--tx-radius-sm);
      background: transparent;
      color: var(--tx-text-secondary);
      cursor: pointer;
    }
    button:hover {
      background: var(--tx-surface-3);
    }
  `,
})
export class OperationSnackbar {
  readonly data = inject<NotificationData>(MAT_SNACK_BAR_DATA);
  readonly ref = inject(MatSnackBarRef<OperationSnackbar>);
  readonly label = { success: 'Success', warning: 'Attention', failure: 'Failed' }[
    this.data.severity
  ];
  readonly icon = {
    success: 'fa-circle-check',
    warning: 'fa-triangle-exclamation',
    failure: 'fa-circle-exclamation',
  }[this.data.severity];
}

@Injectable({ providedIn: 'root' })
export class OperationNotifications {
  private readonly snackbar = inject(MatSnackBar);

  success(message: string): void {
    this.show('success', message);
  }
  warning(message: string): void {
    this.show('warning', message);
  }
  failure(message: string): void {
    this.show('failure', message);
  }

  private show(severity: NotificationSeverity, message: string): void {
    this.snackbar.openFromComponent(OperationSnackbar, {
      data: { severity, message } satisfies NotificationData,
      duration: severity === 'success' ? 5000 : 0,
      horizontalPosition: 'end',
      verticalPosition: 'bottom',
      panelClass: 'operation-snackbar',
      announcementMessage: message,
      politeness: severity === 'failure' ? 'assertive' : 'polite',
    });
  }
}
