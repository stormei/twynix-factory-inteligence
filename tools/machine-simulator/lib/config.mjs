import { mkdir, readFile, writeFile, chmod } from 'node:fs/promises';
import { dirname } from 'node:path';
import { DEFAULT_INTERVAL_MS, MAX_INTERVAL_MS, MIN_INTERVAL_MS, SIMULATED_MACHINES, normalizeInterval } from './simulation.mjs';

export function defaultConfig(deviceBaseUrl = process.env.THINGSBOARD_DEVICE_URL || 'http://192.168.1.121:8080') {
  return {
    deviceBaseUrl: deviceBaseUrl.replace(/\/$/, ''),
    intervalMs: DEFAULT_INTERVAL_MS,
    devices: SIMULATED_MACHINES.map((machine) => ({ ...machine, accessToken: '' })),
  };
}

export function validateConfig(input, previous = defaultConfig()) {
  if (!input || typeof input !== 'object') throw new Error('Configuration must be an object.');
  const deviceBaseUrl = String(input.deviceBaseUrl ?? previous.deviceBaseUrl).trim().replace(/\/$/, '');
  let target;
  try { target = new URL(deviceBaseUrl); } catch { throw new Error('Enter a valid ThingsBoard device HTTP base URL.'); }
  if (!['http:', 'https:'].includes(target.protocol)) throw new Error('ThingsBoard URL must use HTTP or HTTPS.');
  if (target.username || target.password || target.search || target.hash) throw new Error('URL must not contain credentials, a query, or a fragment.');
  if (!Array.isArray(input.devices) || input.devices.length !== SIMULATED_MACHINES.length) {
    throw new Error(`Exactly ${SIMULATED_MACHINES.length} device entries are required.`);
  }
  const devices = SIMULATED_MACHINES.map((machine, index) => {
    const incoming = input.devices[index] ?? {};
    const previousToken = previous.devices[index]?.accessToken ?? '';
    const accessToken = String(incoming.accessToken ?? '').trim() || previousToken;
    if (accessToken && !/^[A-Za-z0-9._~+\-/=]+$/.test(accessToken)) throw new Error(`${machine.id} access token contains invalid characters.`);
    return { ...machine, accessToken };
  });
  const intervalMs = normalizeInterval(input.intervalMs ?? previous.intervalMs);
  if (intervalMs < MIN_INTERVAL_MS || intervalMs > MAX_INTERVAL_MS) throw new Error(`Publish interval must be between ${MIN_INTERVAL_MS} and ${MAX_INTERVAL_MS} ms.`);
  return { deviceBaseUrl, intervalMs, devices };
}

export function publicConfig(config) {
  return {
    deviceBaseUrl: config.deviceBaseUrl,
    intervalMs: config.intervalMs,
    devices: config.devices.map(({ id, label, accessToken }) => ({ id, label, configured: Boolean(accessToken) })),
  };
}

export async function readConfig(path) {
  try {
    const parsed = JSON.parse(await readFile(path, 'utf8'));
    return validateConfig(parsed, defaultConfig());
  } catch (error) {
    if (error?.code === 'ENOENT') return defaultConfig();
    throw new Error(`Could not read simulator configuration: ${error.message}`);
  }
}

export async function writeConfig(path, config) {
  await mkdir(dirname(path), { recursive: true, mode: 0o700 });
  await writeFile(path, `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 });
  await chmod(path, 0o600);
}
