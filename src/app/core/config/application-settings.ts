import { DOCUMENT, Injectable, computed, inject, signal } from '@angular/core';
import type { FactoryBrandConfig } from './brand-config.js';
import {
  DEFAULT_SETTINGS,
  requestEndpoint,
  validateSettings,
  websocketEndpoint,
  type ApplicationSettings,
} from './application-settings.model.js';

const STORAGE_KEY = 'factory.application-settings.v1';
const COLOR_SCHEME_KEY = 'factory.color-scheme.v1';
export type ColorScheme = 'light' | 'dark';
@Injectable({ providedIn: 'root' })
export class ApplicationSettingsStore {
  private readonly document = inject(DOCUMENT);
  private readonly state = signal<ApplicationSettings>(this.load());
  readonly settings = this.state.asReadonly();
  private readonly themeDraft = signal<FactoryBrandConfig['theme'] | null>(null);
  readonly effectiveTheme = computed(() => this.themeDraft() ?? this.state().brand.theme);
  previewTheme(theme: FactoryBrandConfig['theme'] | null): void {
    if (theme) {
      const validated = validateSettings({
        ...this.state(),
        brand: { ...this.state().brand, theme },
      });
      this.themeDraft.set(validated.brand.theme);
    } else this.themeDraft.set(null);
  }
  private readonly scheme = signal<ColorScheme>(this.loadColorScheme());
  readonly colorScheme = this.scheme.asReadonly();
  setColorScheme(value: ColorScheme): void {
    try {
      this.document.defaultView!.localStorage.setItem(COLOR_SCHEME_KEY, value);
    } catch {
      throw new Error('Theme could not be saved in this browser.');
    }
    this.scheme.set(value);
  }
  private loadColorScheme(): ColorScheme {
    try {
      return this.document.defaultView?.localStorage.getItem(COLOR_SCHEME_KEY) === 'dark'
        ? 'dark'
        : 'light';
    } catch {
      return 'light';
    }
  }
  apiUrl(path: string): string {
    return requestEndpoint(path, this.state().connection);
  }
  websocketUrl(path: string): URL {
    return websocketEndpoint(path, this.state().connection, this.document.location.origin);
  }
  save(value: ApplicationSettings): void {
    const normalized = validateSettings(value);
    if (
      this.document.location.protocol === 'https:' &&
      normalized.connection.mode === 'custom' &&
      normalized.connection.endpoint.startsWith('http:')
    )
      throw new Error('Use an HTTPS proxy when the app is served over HTTPS.');
    // Avoid overwriting settings changed in another open tab.
    const current = this.load();
    if (JSON.stringify(current) !== JSON.stringify(this.state())) {
      throw new Error('Settings changed in another tab. Reload before saving.');
    }
    try {
      this.document.defaultView!.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      throw new Error(
        'Settings could not be saved in this browser. Check available browser storage.',
      );
    }
    this.state.set(normalized);
  }
  private load(): ApplicationSettings {
    try {
      const saved = this.document.defaultView?.localStorage.getItem(STORAGE_KEY);
      return saved ? validateSettings(JSON.parse(saved)) : structuredClone(DEFAULT_SETTINGS);
    } catch {
      return structuredClone(DEFAULT_SETTINGS);
    }
  }
}
