import { Component, input, output } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { DEFAULT_PROXY_ENDPOINT } from '../../core/config/application-settings.model';
import type { SettingsForm } from './settings-form';

/** Connection form presentation. Public endpoint checks and saves remain page-owned. */
@Component({
  selector: 'factory-connection-settings',
  imports: [ReactiveFormsModule, MatButtonModule, MatInputModule],
  templateUrl: './connection-settings.html',
  styleUrl: './connection-settings.scss',
})
export class ConnectionSettings {
  readonly form = input.required<SettingsForm>();
  readonly checking = input.required<boolean>();
  readonly checkMessage = input.required<string>();
  readonly checkFailed = input.required<boolean>();
  readonly error = input.required<string>();
  readonly checkCleared = output<void>();
  readonly checkRequested = output<void>();
  protected readonly defaultProxyEndpoint = DEFAULT_PROXY_ENDPOINT;
}
