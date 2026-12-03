import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { UnsavedChangesDialog } from '../../shared/ui/unsaved-changes-dialog';
import { Component, inject, signal } from '@angular/core';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
import { FormsModule } from '@angular/forms';
import {
  MatDialog,
  MatDialogModule,
  MAT_DIALOG_DATA,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import {
  DOWNTIME_REASONS,
  latestAnnotation,
  reasonName,
  type DowntimeEvent,
  type DowntimePeriod,
  type DowntimeReason,
  type DowntimeJournal,
} from '../model/downtime-review';
@Component({
  selector: 'factory-downtime-reason-dialog',
  imports: [FormsModule, MatDialogModule, MatButtonModule],
  template: ` <h2 mat-dialog-title>{{ data.readOnly ? 'Downtime detail' : 'Downtime reason' }}</h2>
    <mat-dialog-content>
      <p class="context">
        {{ data.event.state }} · {{ data.duration }} · {{ data.period.periodId }}
      </p>
      <label class="twx-field"
        >Reason<select
          class="twx-select"
          [(ngModel)]="reason"
          [disabled]="saving() || data.readOnly"
        >
          <option [ngValue]="null">Unassigned</option>
          @for (r of reasons; track r.id) {
            <option [value]="r.id">{{ r.label }}</option>
          }
        </select></label
      >
      <label class="twx-field"
        >Note <small>Optional</small
        ><textarea
          class="twx-textarea"
          [(ngModel)]="note"
          maxlength="500"
          rows="3"
          [disabled]="saving() || data.readOnly"
        ></textarea>
      </label>
      @if (error()) {
        <p role="alert" class="error">{{ error() }}</p>
      }
      @if (history.length) {
        <details>
          <summary>Change history · {{ history.length }}</summary>
          @for (a of history; track a.revision) {
            <div class="revision">
              <strong>{{ reasonName(a.reasonId) }}</strong
              ><span>{{ a.actorLabel }} · {{ time(a.at) }}</span>
              @if (a.note) {
                <p>{{ a.note }}</p>
              }
            </div>
          }
        </details>
      }</mat-dialog-content
    ><mat-dialog-actions align="end"
      ><button mat-button (click)="requestClose()" [disabled]="saving()">
        {{ data.readOnly ? 'Close' : 'Cancel' }}
      </button>
      @if (!data.readOnly) {
        <button mat-flat-button [disabled]="!changed() || saving()" (click)="confirm()">
          {{ saving() ? 'Saving…' : 'Save reason' }}
        </button>
      }
    </mat-dialog-actions>`,
  styles: `
    .error {
      color: var(--tx-text-danger);
      font-size: 12px;
    }
    .context {
      color: var(--tx-text-muted);
      font-size: 13px;
      margin: 0 0 20px;
    }
    .twx-field {
      margin: 14px 0;
    }
    textarea {
      resize: vertical;
    }
    details {
      margin-top: 20px;
      font-size: 12px;
    }
    .revision {
      padding: 12px 0;
      border-top: 1px solid var(--tx-border-muted);
    }
    .revision span {
      display: block;
      color: var(--tx-text-muted);
      margin-top: 4px;
    }
    .revision p {
      margin: 6px 0 0;
    }
  `,
})
export class DowntimeReasonDialog {
  readonly data = inject<{
    event: DowntimeEvent;
    readOnly: boolean;
    period: DowntimePeriod;
    duration: string;
    save: (change: {
      reasonId: DowntimeReason | null;
      note: string;
      expectedRevision: number;
      requestId: string;
    }) => Promise<DowntimeJournal>;
  }>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<DowntimeReasonDialog>);
  private readonly dialogs = inject(MatDialog);
  private closing = false;
  constructor() {
    this.ref.disableClose = true;
    this.ref
      .backdropClick()
      .pipe(takeUntilDestroyed())
      .subscribe(() => void this.requestClose());
    this.ref
      .keydownEvents()
      .pipe(takeUntilDestroyed())
      .subscribe((event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          void this.requestClose();
        }
      });
  }
  async requestClose() {
    if (this.saving() || this.closing) return;
    if (this.data.readOnly || !this.changed()) {
      this.ref.close();
      return;
    }
    this.closing = true;
    try {
      const leave = await firstValueFrom(
        this.dialogs
          .open(UnsavedChangesDialog, {
            width: '400px',
            maxWidth: '96vw',
          })
          .afterClosed(),
      );
      if (leave) this.ref.close();
    } finally {
      this.closing = false;
    }
  }
  private readonly notifications = inject(OperationNotifications);
  readonly reasons = DOWNTIME_REASONS;
  readonly reasonName = reasonName;
  readonly baseline = latestAnnotation(this.data.period, this.data.event);
  readonly history = this.data.period.history
    .filter((a) => a.eventId === this.data.event.id)
    .slice()
    .reverse();
  reason: DowntimeReason | null = this.baseline?.reasonId ?? null;
  note = this.baseline?.note ?? '';
  changed() {
    return (
      this.reason !== (this.baseline?.reasonId ?? null) ||
      this.note.trim() !== (this.baseline?.note ?? '')
    );
  }
  time(at: number) {
    return new Intl.DateTimeFormat('en-GB', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: this.data.period.timezone,
    }).format(at);
  }
  readonly saving = signal(false);
  readonly error = signal('');
  private readonly requestId = crypto.randomUUID();
  async confirm() {
    if (this.saving() || this.data.readOnly) return;
    this.saving.set(true);
    this.error.set('');
    this.ref.disableClose = true;
    try {
      const result = await this.data.save({
        reasonId: this.reason,
        note: this.note.trim(),
        expectedRevision: this.baseline?.revision ?? 0,
        requestId: this.requestId,
      });
      this.ref.close(result);
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Could not save reason.');
      this.notifications.failure(this.error());
    } finally {
      this.saving.set(false);
      this.ref.disableClose = true;
    }
  }
}
