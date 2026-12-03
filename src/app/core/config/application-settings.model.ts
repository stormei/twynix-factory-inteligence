import { validateBrandLogoUrl } from './brand-logo.js';
import { FACTORY_BRAND, type FactoryBrandConfig } from './brand-config.js';

export type ConnectionMode = 'app-proxy' | 'custom';
export interface ApplicationSettings {
  version: 1;
  connection: { mode: ConnectionMode; endpoint: string };
  brand: FactoryBrandConfig;
}
export const DEFAULT_PROXY_ENDPOINT = 'http://192.168.1.155:8787';
export const DEFAULT_SETTINGS: ApplicationSettings = {
  version: 1,
  connection: { mode: 'app-proxy', endpoint: DEFAULT_PROXY_ENDPOINT },
  brand: FACTORY_BRAND,
};
export const THEME_PRESETS = [
  {
    // Brunvoll website CSS: dark-cyan and dark-slate-blue (checked 2026-10-18).
    id: 'brunvoll',
    name: 'Brunvoll',
    primary: '#00859b',
    primaryStrong: '#005587',
    headerSurface: '#005587',
  },
  {
    id: 'twynix',
    name: 'TwynIX Studio',
    primary: '#007cbb',
    primaryStrong: '#0f4c81',
    headerSurface: '#072746',
  },
  {
    id: 'ocean',
    name: 'Ocean',
    primary: '#138a90',
    primaryStrong: '#116c73',
    headerSurface: '#0b2942',
  },
  {
    id: 'blue',
    name: 'Blue',
    primary: '#4c91d6',
    primaryStrong: '#205e9a',
    headerSurface: '#142d4a',
  },
  {
    id: 'slate',
    name: 'Slate',
    primary: '#93a5b5',
    primaryStrong: '#475569',
    headerSurface: '#1e293b',
  },
  {
    id: 'emerald',
    name: 'Emerald',
    primary: '#269b79',
    primaryStrong: '#12634e',
    headerSurface: '#102d28',
  },
  {
    id: 'indigo',
    name: 'Indigo',
    primary: '#7884df',
    primaryStrong: '#424fa3',
    headerSurface: '#212447',
  },
  {
    id: 'violet',
    name: 'Violet',
    primary: '#a181d5',
    primaryStrong: '#70449d',
    headerSurface: '#30223f',
  },
  {
    id: 'copper',
    name: 'Copper',
    primary: '#cf9064',
    primaryStrong: '#995324',
    headerSurface: '#33251e',
  },
  {
    id: 'rose',
    name: 'Rose',
    primary: '#ce8199',
    primaryStrong: '#99405f',
    headerSurface: '#38232c',
  },
] as const;

export function normalizeEndpoint(value: string): string {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error('Enter a valid HTTP or HTTPS proxy origin.');
  }
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== '/'
  ) {
    throw new Error('Enter an HTTP or HTTPS proxy origin, without a path or credentials.');
  }
  return url.origin;
}
export function requestEndpoint(
  path: string,
  connection: ApplicationSettings['connection'],
): string {
  return connection.mode === 'app-proxy' ? path : normalizeEndpoint(connection.endpoint) + path;
}
export function websocketEndpoint(
  path: string,
  connection: ApplicationSettings['connection'],
  origin: string,
): URL {
  const url = new URL(requestEndpoint(path, connection), origin);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  return url;
}
export function validateSettings(value: ApplicationSettings): ApplicationSettings {
  if (value.version !== 1 || !['app-proxy', 'custom'].includes(value.connection.mode))
    throw new Error('Invalid application settings.');
  const endpoint = normalizeEndpoint(value.connection.endpoint);
  const organizationName = value.brand.organizationName.trim();
  const productName = value.brand.productName.trim();
  const monogram = value.brand.monogram.trim();
  if (
    !organizationName ||
    organizationName.length > 60 ||
    !productName ||
    productName.length > 60 ||
    monogram.length > 4
  )
    throw new Error(
      'Enter the brand names. The optional monogram can contain up to four characters.',
    );
  for (const color of Object.values(value.brand.theme))
    if (!/^#[0-9a-f]{6}$/i.test(color)) throw new Error('Use six-digit hex colors.');
  if (Object.keys(value.brand.theme).length !== 3) throw new Error('Invalid theme colors.');
  for (const color of [value.brand.theme.primaryStrong, value.brand.theme.headerSurface]) {
    const channels = [1, 3, 5].map((i) => {
      const c = parseInt(color.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    const luminance = channels[0]! * 0.2126 + channels[1]! * 0.7152 + channels[2]! * 0.0722;
    if (1.05 / (luminance + 0.05) < 4.5)
      throw new Error('Button and header colors must provide readable contrast with white text.');
  }
  const logoScale = value.brand.logoScale ?? { topbar: 100, login: 100 };
  if (
    !Number.isInteger(logoScale.topbar) ||
    logoScale.topbar < 50 ||
    logoScale.topbar > 150 ||
    !Number.isInteger(logoScale.login) ||
    logoScale.login < 50 ||
    logoScale.login > 300
  )
    throw new Error('Choose a topbar logo size from 50–150% and a login logo size from 50–300%.');
  for (const key of ['showOrganizationName', 'showProductName'] as const)
    if (value.brand[key] !== undefined && typeof value.brand[key] !== 'boolean')
      throw new Error('Brand name visibility must be enabled or disabled.');
  const logoUrl = value.brand.logoUrl;
  if (logoUrl) validateBrandLogoUrl(logoUrl);
  return {
    version: 1,
    connection: { mode: value.connection.mode, endpoint },
    brand: {
      organizationName,
      productName,
      monogram,
      ...(logoUrl ? { logoUrl } : {}),
      logoScale: { ...logoScale },
      showOrganizationName: value.brand.showOrganizationName ?? true,
      showProductName: value.brand.showProductName ?? true,
      theme: { ...value.brand.theme },
    },
  };
}
