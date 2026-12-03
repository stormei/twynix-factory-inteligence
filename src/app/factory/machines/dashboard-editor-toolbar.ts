import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { TwynixEditorToolbar } from '../../shared/ui/twynix-editor-toolbar/twynix-editor-toolbar';

/** Commands only; the editor owns history, draft state and persistence. */
@Component({
  selector: 'factory-dashboard-editor-toolbar',
  imports: [MatButtonModule, TwynixEditorToolbar],
  templateUrl: './dashboard-editor-toolbar.html',
  styleUrl: './dashboard-builder-toolbar.scss',
  styles: ':host { display: contents; }',
})
export class DashboardEditorToolbar {
  readonly paletteCollapsed = input(true);
  readonly canUndo = input(false);
  readonly canRedo = input(false);
  readonly dirty = input(false);
  readonly saving = input(false);
  readonly name = input('');
  readonly togglePalette = output<void>();
  readonly undo = output<void>();
  readonly redo = output<void>();
  readonly saveRequested = output<void>();
}
