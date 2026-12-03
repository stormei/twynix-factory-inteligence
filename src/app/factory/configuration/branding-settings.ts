import { Component, input, output } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { BrandLogo } from '../../shared/ui/brand-logo';
import type { SettingsForm } from './settings-form';

/** Branding fields/previews share the page's draft. Upload validation and saves remain there. */
@Component({
  selector: 'factory-branding-settings',
  imports: [ReactiveFormsModule, MatButtonModule, MatInputModule, BrandLogo],
  templateUrl: './branding-settings.html',
  styleUrl: './branding-settings.scss',
})
export class BrandingSettings {
  readonly form = input.required<SettingsForm>();
  readonly logo = input.required<string>();
  readonly uploading = input.required<boolean>();
  readonly error = input.required<string>();
  readonly logoUploaded = output<Event>();
  readonly logoRemoved = output<void>();
}
