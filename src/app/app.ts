import { Component, DOCUMENT, effect, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterOutlet } from '@angular/router';
import { ApplicationSettingsStore } from './core/config/application-settings.js';

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  constructor() {
    const settings = inject(ApplicationSettingsStore);
    const title = inject(Title);
    const root = inject(DOCUMENT).documentElement;
    effect(() => {
      const brand = settings.settings().brand;
      const theme = settings.effectiveTheme();
      const dark = settings.colorScheme() === 'dark';
      root.dataset['theme'] = dark ? 'dark' : 'light';
      root.style.colorScheme = dark ? 'dark' : 'light';
      title.setTitle(`${brand.organizationName} ${brand.productName}`);
      root.style.setProperty('--tx-color-primary', theme.primary);
      root.style.setProperty('--tx-color-primary-strong', theme.primaryStrong);
      root.style.setProperty('--tx-color-primary-hover', theme.primaryStrong);
      root.style.setProperty(
        '--tx-color-link',
        dark ? `color-mix(in srgb, ${theme.primary} 55%, white)` : theme.primaryStrong,
      );
      root.style.setProperty('--tx-surface-header', theme.headerSurface);
      root.style.setProperty('--tx-navigation-accent', 'var(--tx-color-link)');
      root.style.setProperty(
        '--tx-header-accent',
        `color-mix(in srgb, ${theme.primary} 35%, white)`,
      );
      root.style.setProperty('--tx-border-focus', 'var(--tx-color-link)');
      root.style.setProperty('--tx-tree-row-selected', 'var(--tx-surface-selected)');
      root.style.setProperty('--tx-tree-row-included', 'var(--tx-surface-info)');
      root.style.setProperty(
        '--tx-surface-selected',
        `color-mix(in srgb, ${theme.primary} ${dark ? 24 : 12}%, var(--tx-surface-1))`,
      );
      root.style.setProperty(
        '--tx-surface-info',
        `color-mix(in srgb, ${theme.primary} ${dark ? 16 : 8}%, var(--tx-surface-1))`,
      );
    });
  }
}
