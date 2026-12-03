import '@angular/compiler';
import assert from 'node:assert/strict';
import test from 'node:test';
import { DOCUMENT, createEnvironmentInjector, runInInjectionContext } from '@angular/core';
import { ApplicationSettingsStore } from '../dist/app/core/config/application-settings.js';
import { THEME_PRESETS } from '../dist/app/core/config/application-settings.model.js';

function setup() {
  const saved = new Map();
  const document = {
    location: { protocol: 'http:', origin: 'http://localhost:4200' },
    defaultView: {
      localStorage: {
        getItem: (key) => saved.get(key) ?? null,
        setItem: (key, value) => saved.set(key, value),
      },
    },
  };
  const injector = createEnvironmentInjector([{ provide: DOCUMENT, useValue: document }]);
  const store = runInInjectionContext(injector, () => new ApplicationSettingsStore());
  return { store, saved, injector };
}
const palette = (id) => {
  const { primary, primaryStrong, headerSurface } = THEME_PRESETS.find((p) => p.id === id);
  return { primary, primaryStrong, headerSurface };
};

test('appearance preview changes effective colors without persisting settings; dismissal restores saved theme', () => {
  const { store, saved, injector } = setup();
  try {
    const original = structuredClone(store.settings());
    store.previewTheme(palette('brunvoll'));
    assert.deepEqual(store.effectiveTheme(), palette('brunvoll'));
    assert.deepEqual(store.settings(), original);
    assert.equal(saved.size, 0);
    store.previewTheme(palette('violet'));
    store.previewTheme(null);
    assert.deepEqual(store.effectiveTheme(), original.brand.theme);
  } finally {
    injector.destroy();
  }
});

test('saving a preview survives dismissal and reload, independently of light/dark mode', () => {
  const { store, saved, injector } = setup();
  try {
    const original = structuredClone(store.settings());
    const theme = palette('brunvoll');
    store.previewTheme(theme);
    store.setColorScheme('dark');
    store.save({ ...original, brand: { ...original.brand, theme } });
    store.previewTheme(null);
    assert.deepEqual(store.effectiveTheme(), theme);
    const reloaded = runInInjectionContext(injector, () => new ApplicationSettingsStore());
    assert.deepEqual(reloaded.effectiveTheme(), theme);
    assert.equal(reloaded.colorScheme(), 'dark');
    assert.deepEqual(reloaded.settings().connection, original.connection);
    assert.equal(saved.size, 2);
    assert.throws(() => store.previewTheme({ ...theme, headerSurface: '#ffffff' }));
    assert.deepEqual(store.effectiveTheme(), theme);
  } finally {
    injector.destroy();
  }
});
