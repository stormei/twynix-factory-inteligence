import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_SETTINGS,
  THEME_PRESETS,
  normalizeEndpoint,
  requestEndpoint,
  websocketEndpoint,
  validateSettings,
} from '../dist/app/core/config/application-settings.model.js';

test('normalizes proxy origins and rejects embedded credentials, paths and non HTTP URLs', () => {
  assert.equal(normalizeEndpoint(' https://proxy.example.com:443/ '), 'https://proxy.example.com');
  for (const input of [
    'https://user:secret@proxy.example.com',
    'https://proxy.example.com/api',
    'https://proxy.example.com?token=secret',
    'https://proxy.example.com#x',
    'file:///tmp/server',
    'javascript:alert(1)',
    'not a URL',
  ])
    assert.throws(() => normalizeEndpoint(input));
});
test('default HTTP and realtime requests retain the app proxy and custom requests share one origin', () => {
  assert.equal(requestEndpoint('/api/auth/login', DEFAULT_SETTINGS.connection), '/api/auth/login');
  assert.equal(
    websocketEndpoint('/api/ws', DEFAULT_SETTINGS.connection, 'https://factory.example.com').href,
    'wss://factory.example.com/api/ws',
  );
  const connection = { mode: 'custom', endpoint: 'http://192.168.1.155:8787/' };
  assert.equal(
    requestEndpoint('/api/asset/id', connection),
    'http://192.168.1.155:8787/api/asset/id',
  );
  assert.equal(
    websocketEndpoint('/api/ws/plugins/telemetry', connection, 'https://factory.example.com').href,
    'ws://192.168.1.155:8787/api/ws/plugins/telemetry',
  );
});
test('validates all preset themes, trims brand fields and leaves defaults untouched', () => {
  for (const { primary, primaryStrong, headerSurface } of THEME_PRESETS)
    assert.doesNotThrow(() =>
      validateSettings({
        ...DEFAULT_SETTINGS,
        brand: { ...DEFAULT_SETTINGS.brand, theme: { primary, primaryStrong, headerSurface } },
      }),
    );
  const input = structuredClone(DEFAULT_SETTINGS);
  input.brand.organizationName = ' Example ';
  input.brand.productName = ' Factory ';
  input.brand.monogram = ' EX ';
  const result = validateSettings(input);
  assert.equal(result.brand.organizationName, 'Example');
  assert.equal(result.brand.monogram, 'EX');
  assert.equal(input.brand.organizationName, ' Example ');
  assert.equal(DEFAULT_SETTINGS.brand.organizationName, 'Brunvoll');
});
test('rejects blank names, invalid colors and unreadable white button or header text', () => {
  const draft = () => structuredClone(DEFAULT_SETTINGS);
  let s = draft();
  s.brand.productName = ' ';
  assert.throws(() => validateSettings(s));
  s = draft();
  s.brand.monogram = 'ABCDE';
  assert.throws(() => validateSettings(s));
  s = draft();
  s.brand.theme.primary = 'red';
  assert.throws(() => validateSettings(s));
  for (const key of ['headerSurface', 'primaryStrong']) {
    s = draft();
    s.brand.theme[key] = '#ffffff';
    assert.throws(() => validateSettings(s));
  }
});
test('logos support local SVG and raster images with a bounded data URL', () => {
  const s = structuredClone(DEFAULT_SETTINGS);
  assert.equal(validateSettings(s).brand.logoUrl, undefined);
  s.brand.logoUrl = 'data:image/png;base64,aGVsbG8=';
  assert.equal(validateSettings(s).brand.logoUrl, s.brand.logoUrl);
  s.brand.logoUrl =
    'data:image/svg+xml;base64,' +
    Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 24"><path d="M0 0h80v24H0z"/></svg>',
    ).toString('base64');
  assert.equal(validateSettings(s).brand.logoUrl, s.brand.logoUrl);
  for (const logo of [
    'https://example.com/logo.png',
    'javascript:alert(1)',
    'data:text/html;base64,aGVsbG8=',
    'data:image/png;base64,' + 'a'.repeat(360001),
  ]) {
    s.brand.logoUrl = logo;
    assert.throws(() => validateSettings(s));
  }
});

test('an empty monogram is an explicit persisted choice and does not restore deployment initials', () => {
  const input = structuredClone(DEFAULT_SETTINGS);
  input.brand.monogram = '   ';
  const normalized = validateSettings(input);
  assert.equal(normalized.brand.monogram, '');
  assert.equal(validateSettings(JSON.parse(JSON.stringify(normalized))).brand.monogram, '');
  assert.equal(DEFAULT_SETTINGS.brand.monogram, 'BF');
});
test('logo byte limit includes SVG and padded base64 payloads', () => {
  const input = structuredClone(DEFAULT_SETTINGS);
  for (const type of ['png', 'jpeg', 'webp', 'svg+xml']) {
    input.brand.logoUrl =
      'data:image/' + type + ';base64,' + Buffer.alloc(256 * 1024).toString('base64');
    assert.doesNotThrow(() => validateSettings(input));
    input.brand.logoUrl =
      'data:image/' + type + ';base64,' + Buffer.alloc(256 * 1024 + 1).toString('base64');
    assert.throws(() => validateSettings(input));
  }
  for (const data of [
    'data:image/svg+xml;base64,',
    'data:image/svg+xml;base64,abc',
    'data:image/svg+xml,%3Csvg%3E',
    'data:image/svg+xml;base64,ab=c',
  ]) {
    input.brand.logoUrl = data;
    assert.throws(() => validateSettings(input));
  }
});

test('logo size defaults upgrade legacy settings without mutating the stored branding', () => {
  const input = structuredClone(DEFAULT_SETTINGS);
  delete input.brand.logoScale;
  const result = validateSettings(input);
  assert.deepEqual(result.brand.logoScale, { topbar: 100, login: 100 });
  assert.equal(input.brand.logoScale, undefined);
  result.brand.logoScale.topbar = 150;
  assert.deepEqual(DEFAULT_SETTINGS.brand.logoScale, { topbar: 100, login: 100 });
});
test('independent logo sizes survive a settings round-trip, with bounded finite integer percentages', () => {
  const input = structuredClone(DEFAULT_SETTINGS);
  input.brand.logoScale = { topbar: 150, login: 300 };
  assert.deepEqual(
    validateSettings(JSON.parse(JSON.stringify(input))).brand.logoScale,
    input.brand.logoScale,
  );
  for (const logoScale of [
    { topbar: 49, login: 100 },
    { topbar: 151, login: 100 },
    { topbar: 100, login: 49 },
    { topbar: 100, login: 301 },
    { topbar: NaN, login: 100 },
    { topbar: 100, login: Infinity },
    { topbar: '100', login: 100 },
    { topbar: 100, login: 100.5 },
    {},
  ])
    assert.throws(() => validateSettings({ ...input, brand: { ...input.brand, logoScale } }));
  input.brand.logoScale = { topbar: 50, login: 50 };
  assert.deepEqual(validateSettings(input).brand.logoScale, { topbar: 50, login: 50 });
});

test('brand name visibility defaults to shown for existing settings', () => {
  const input = structuredClone(DEFAULT_SETTINGS);
  delete input.brand.showOrganizationName;
  delete input.brand.showProductName;
  const normalized = validateSettings(input);
  assert.equal(normalized.brand.showOrganizationName, true);
  assert.equal(normalized.brand.showProductName, true);
  assert.equal(input.brand.showOrganizationName, undefined);
});
test('names can be independently hidden without deleting their saved identity', () => {
  for (const showOrganizationName of [true, false])
    for (const showProductName of [true, false]) {
      const input = structuredClone(DEFAULT_SETTINGS);
      Object.assign(input.brand, { showOrganizationName, showProductName });
      const normalized = validateSettings(JSON.parse(JSON.stringify(input)));
      assert.equal(normalized.brand.showOrganizationName, showOrganizationName);
      assert.equal(normalized.brand.showProductName, showProductName);
      assert.equal(normalized.brand.organizationName, input.brand.organizationName);
      assert.equal(normalized.brand.productName, input.brand.productName);
    }
  for (const key of ['showOrganizationName', 'showProductName'])
    for (const value of ['false', 0, null]) {
      const input = structuredClone(DEFAULT_SETTINGS);
      input.brand[key] = value;
      assert.throws(() => validateSettings(input));
    }
});
