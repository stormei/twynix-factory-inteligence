import { Component, input, output } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { THEME_PRESETS } from '../../core/config/application-settings.model';
import type { SettingsForm } from './settings-form';

/** Palette and mode controls. Global preview lifetime and persistence stay in the page. */
@Component({
  selector: 'factory-appearance-settings',
  imports: [ReactiveFormsModule],
  templateUrl: './appearance-settings.html',
  styleUrl: './appearance-settings.scss',
})
export class AppearanceSettings {
  readonly form = input.required<SettingsForm>();
  readonly colorScheme = input.required<'light' | 'dark'>();
  readonly error = input.required<string>();
  readonly schemeChanged = output<'light' | 'dark'>();
  readonly presetChosen = output<string>();
  protected readonly presets = THEME_PRESETS;
  protected presetSelected(id: string): boolean {
    const p = this.presets.find((item) => item.id === id)!;
    const v = this.form().getRawValue();
    return (
      p.primary === v.primary &&
      p.primaryStrong === v.primaryStrong &&
      p.headerSurface === v.headerSurface
    );
  }
}
