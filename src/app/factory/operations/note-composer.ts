import { Component, input, model, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';

/** Existing draft fields stay bound to MachineNotes, including its navigation guard. */
@Component({
  selector: 'factory-note-composer',
  imports: [FormsModule, MatButtonModule],
  templateUrl: './note-composer.html',
  styleUrls: ['./operations.scss', './machine-notes.scss'],
  styles: ':host { display: contents; }',
})
export class NoteComposer {
  readonly open = input.required<boolean>();
  readonly busy = input.required<boolean>();
  readonly text = model.required<string>();
  readonly kind = model.required<'NOTE' | 'HANDOVER'>();
  readonly saveRequested = output<void>();
}
