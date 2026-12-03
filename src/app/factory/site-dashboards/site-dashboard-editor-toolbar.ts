import { Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { TwynixEditorToolbar } from '../../shared/ui/twynix-editor-toolbar/twynix-editor-toolbar';
@Component({
  selector: 'factory-site-dashboard-editor-toolbar',
  imports: [FormsModule, MatButtonModule, TwynixEditorToolbar],
  templateUrl: './site-dashboard-editor-toolbar.html',
  styleUrls: ['./site-dashboard-text.scss', './site-dashboard-editor-toolbar.scss'],
  styles: ':host { display: contents; }',
})
export class SiteDashboardEditorToolbar {
  readonly paletteOpen = input(false);
  readonly saving = input(false);
  readonly isDefault = input(false);
  readonly scopeLabel = input('');
  readonly dirty = input(false);
  readonly name = input('');
  readonly paletteToggled = output<void>();
  readonly defaultChanged = output<boolean>();
  readonly scopeRequested = output<void>();
  readonly saveRequested = output<void>();
}
