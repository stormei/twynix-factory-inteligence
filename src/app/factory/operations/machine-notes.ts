import { NoteComposer } from './note-composer';
import { NoteHistory } from './note-history';
import {
  Component,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
  afterNextRender,
  ElementRef,
  Injector,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MachineNotesApi } from '../../core/api/machine-notes';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
import { type NoteScope, type MachineNotesJournal } from '../model/machine-notes';
@Component({
  selector: 'factory-machine-notes',
  imports: [NoteComposer, NoteHistory, MatButtonModule],
  templateUrl: './machine-notes.html',
  styleUrls: ['./operations.scss', './machine-notes.scss'],
})
export class MachineNotes {
  readonly machineId = input.required<string>();
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly api = inject(MachineNotesApi);
  private readonly notifications = inject(OperationNotifications);
  readonly journal = signal<MachineNotesJournal>({ schemaVersion: 1, revision: 0, notes: [] });
  readonly canWrite = signal(false);
  readonly busy = signal(false);
  readonly loading = signal(false);
  readonly loadFailed = signal(false);
  readonly notice = signal('');
  readonly error = signal('');
  text = '';
  kind: 'NOTE' | 'HANDOVER' = 'NOTE';
  scope: NoteScope = 'all';
  query = '';
  readonly composing = signal(false);
  private generation = 0;
  private requestId = '';
  private requestSnapshot = '';
  constructor() {
    inject(DestroyRef).onDestroy(() => this.generation++);
    effect(() => {
      this.machineId();
      this.generation++;
      this.journal.set({ schemaVersion: 1, revision: 0, notes: [] });
      this.text = '';
      this.requestId = '';
      this.canWrite.set(false);
      this.scope = 'all';
      this.query = '';
      this.composing.set(false);
      this.busy.set(false);
      void this.load();
    });
  }
  toggleComposer() {
    this.composing.update((open) => !open);
    if (this.composing())
      afterNextRender(
        () => {
          this.host.nativeElement
            .querySelector<HTMLTextAreaElement>('.note-compose textarea')
            ?.focus();
        },
        { injector: this.injector },
      );
  }
  hasUnsavedChanges() {
    return !!this.text.trim();
  }
  async load() {
    const generation = this.generation;
    this.loading.set(true);
    this.loadFailed.set(false);
    this.error.set('');
    try {
      const result = await this.api.load(this.machineId());
      if (generation === this.generation) {
        this.journal.set(result.journal);
        this.canWrite.set(result.canWrite);
        this.notice.set(result.notice);
        if (!result.journal.notes.length && result.canWrite) this.composing.set(true);
      }
    } catch {
      if (generation === this.generation) {
        this.loadFailed.set(true);
        this.error.set('Could not load notes. Try Refresh.');
      }
    } finally {
      if (generation === this.generation) this.loading.set(false);
    }
  }
  async save() {
    if (this.busy() || !this.canWrite() || !this.text.trim()) return;
    const snapshot = JSON.stringify([this.text.trim(), this.kind]);
    if (snapshot !== this.requestSnapshot) {
      this.requestId = crypto.randomUUID();
      this.requestSnapshot = snapshot;
    }
    this.requestId ||= crypto.randomUUID();
    await this.write({
      requestId: this.requestId,
      expectedRevision: this.journal().revision,
      text: this.text.trim(),
      kind: this.kind,
    });
  }
  async resolve(id: string) {
    await this.write({
      requestId: crypto.randomUUID(),
      expectedRevision: this.journal().revision,
      resolveId: id,
    });
  }
  private async write(body: unknown) {
    if (this.busy() || !this.canWrite()) return;
    const id = this.machineId(),
      generation = this.generation;
    this.busy.set(true);
    this.error.set('');
    try {
      const journal = await this.api.save(id, body);
      if (generation === this.generation) {
        this.journal.set(journal);
        if (!(body as { resolveId?: string }).resolveId) {
          this.text = '';
          this.requestId = '';
          this.composing.set(false);
          afterNextRender(
            () =>
              this.host.nativeElement.querySelector<HTMLButtonElement>('.compose-toggle')?.focus(),
            { injector: this.injector },
          );
        }
        this.notifications.success(
          (body as { resolveId?: string }).resolveId ? 'Handover resolved.' : 'Asset note saved.',
        );
      }
    } catch (e) {
      if (generation === this.generation) {
        this.error.set(e instanceof Error ? e.message : 'Could not save note.');
        this.notifications.failure(this.error());
      }
    } finally {
      if (generation === this.generation) this.busy.set(false);
    }
  }
}
