import { Component, computed, input, model, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { filterMachineNotes, type MachineNote, type NoteScope } from '../model/machine-notes';

/** Read-only journal projection. Resolution intent is executed by the guarded coordinator. */
@Component({
  selector: 'factory-note-history',
  imports: [DatePipe, FormsModule, MatButtonModule],
  templateUrl: './note-history.html',
  styleUrls: ['./operations.scss', './machine-notes.scss'],
  styles: ':host { display: contents; }',
})
export class NoteHistory {
  readonly notes = input.required<MachineNote[]>();
  readonly loading = input.required<boolean>();
  readonly error = input.required<string>();
  readonly canWrite = input.required<boolean>();
  readonly busy = input.required<boolean>();
  readonly scope = model.required<NoteScope>();
  readonly query = model.required<string>();
  readonly resolveRequested = output<string>();
  readonly visibleNotes = computed(() =>
    filterMachineNotes(this.notes(), this.scope(), this.query()),
  );
  clearFilters() {
    this.scope.set('all');
    this.query.set('');
  }
}
