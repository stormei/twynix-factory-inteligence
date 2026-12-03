import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defaultConfig, publicConfig, readConfig, validateConfig, writeConfig } from './lib/config.mjs';
import { MACHINE_COUNT, SIMULATED_MACHINES, machineStateAt, normalizeInterval, telemetryAt } from './lib/simulation.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));
const publicRoot = resolve(root, 'public');
const configPath = resolve(process.env.SIMULATOR_CONFIG_PATH || resolve(root, '.data', 'simulator-config.json'));
const port = Number(process.env.PORT || 4400);
let config = await readConfig(configPath);
let running = false;
let timer = null;
let startedAt = 0;
let busy = false;
let lastBatchAt = null;
let lastError = '';
let lastResults = SIMULATED_MACHINES.map((machine, index) => ({
  ...machine,
  state: machineStateAt(0, index),
  telemetry: telemetryAt(0, index, Date.now()).values,
  sentAt: null,
  error: '',
}));

function json(response, status, data) {
  const body = JSON.stringify(data);
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'content-length': Buffer.byteLength(body) });
  response.end(body);
}

function snapshot() {
  const elapsed = running ? Date.now() - startedAt : 0;
  return {
    running,
    busy,
    lastBatchAt,
    lastError,
    config: publicConfig(config),
    devices: SIMULATED_MACHINES.map((machine, index) => ({
      ...machine,
      state: machineStateAt(elapsed, index),
      telemetry: lastResults[index]?.telemetry ?? {},
      configured: Boolean(config.devices[index]?.accessToken),
      sentAt: lastResults[index]?.sentAt ?? null,
      error: lastResults[index]?.error ?? '',
    })),
  };
}

async function publishBatch() {
  if (busy) return snapshot();
  const missing = config.devices.filter((device) => !device.accessToken);
  if (missing.length) throw new Error(`Add access tokens for all five devices. Missing: ${missing.map((device) => device.id).join(', ')}.`);
  busy = true;
  lastError = '';
  const elapsed = running ? Date.now() - startedAt : 0;
  try {
    const results = await Promise.all(config.devices.map(async (device, index) => {
      const payload = telemetryAt(elapsed, index, Date.now());
      const endpoint = `${config.deviceBaseUrl}/api/v1/${encodeURIComponent(device.accessToken)}/telemetry`;
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(6000),
        });
        if (!response.ok) {
          const details = (await response.text()).slice(0, 220).replace(/\s+/g, ' ');
          if (response.status === 403 && /proxy|route.*not allowed|not allowed.*route/i.test(details)) {
            throw new Error('TwynIX denied device telemetry ingestion. Use the direct ThingsBoard device HTTP URL or add this narrow route to the proxy policy.');
          }
          throw new Error(`HTTP ${response.status}${details ? ` · ${details}` : ''}`);
        }
        return { ...SIMULATED_MACHINES[index], state: machineStateAt(elapsed, index), telemetry: payload.values, sentAt: Date.now(), error: '' };
      } catch (error) {
        return { ...SIMULATED_MACHINES[index], state: machineStateAt(elapsed, index), telemetry: payload.values, sentAt: null, error: safeError(error) };
      }
    }));
    lastResults = results;
    lastBatchAt = Date.now();
    const failures = results.filter((result) => result.error);
    lastError = failures.length ? `${failures.length} of ${MACHINE_COUNT} devices failed to publish.` : '';
    return snapshot();
  } finally {
    busy = false;
  }
}

function safeError(error) {
  if (error?.name === 'TimeoutError' || error?.name === 'AbortError') return 'Request timed out';
  const message = error instanceof Error ? error.message : 'Could not send telemetry';
  return message.replace(/https?:\/\/\S+/g, '[endpoint]').slice(0, 240);
}

function stop() {
  running = false;
  if (timer) clearInterval(timer);
  timer = null;
}

async function handleApi(request, response, pathname) {
  if (pathname === '/api/status' && request.method === 'GET') return json(response, 200, snapshot());
  if (pathname === '/api/config' && request.method === 'GET') return json(response, 200, publicConfig(config));
  if (pathname === '/api/config' && request.method === 'PUT') {
    const input = await readJson(request);
    config = validateConfig(input, config);
    await writeConfig(configPath, config);
    if (running) {
      clearInterval(timer);
      timer = setInterval(() => { void publishBatch(); }, normalizeInterval(config.intervalMs));
    }
    return json(response, 200, publicConfig(config));
  }
  if (pathname === '/api/publish' && request.method === 'POST') {
    try { return json(response, 200, await publishBatch()); }
    catch (error) { return json(response, 400, { error: safeError(error) }); }
  }
  if (pathname === '/api/start' && request.method === 'POST') {
    const input = await readJson(request);
    if (input.intervalMs !== undefined) {
      config = { ...config, intervalMs: normalizeInterval(input.intervalMs) };
      await writeConfig(configPath, config);
    }
    if (config.devices.some((device) => !device.accessToken)) return json(response, 400, { error: 'Save access tokens for all five simulator devices first.' });
    if (!running) {
      running = true;
      startedAt = Date.now();
      void publishBatch();
      timer = setInterval(() => { void publishBatch(); }, normalizeInterval(config.intervalMs));
    }
    return json(response, 200, snapshot());
  }
  if (pathname === '/api/stop' && request.method === 'POST') {
    stop();
    return json(response, 200, snapshot());
  }
  return json(response, 404, { error: 'Not found.' });
}

async function readJson(request) {
  let raw = '';
  for await (const chunk of request) {
    raw += chunk;
    if (raw.length > 20000) throw new Error('Request is too large.');
  }
  try { return JSON.parse(raw); } catch { throw new Error('Request must contain valid JSON.'); }
}

async function serveFile(response, pathname) {
  const requested = pathname === '/' ? '/index.html' : decodeURIComponent(pathname);
  const filePath = resolve(publicRoot, `.${requested}`);
  if (!filePath.startsWith(`${publicRoot}${sep}`)) return json(response, 403, { error: 'Forbidden.' });
  try {
    const body = await readFile(filePath);
    const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' };
    response.writeHead(200, { 'content-type': types[extname(filePath)] || 'application/octet-stream', 'cache-control': 'no-store' });
    response.end(body);
  } catch {
    json(response, 404, { error: 'Not found.' });
  }
}

const server = createServer(async (request, response) => {
  const origin = request.headers.origin;
  if (origin && !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return json(response, 403, { error: 'This local simulator accepts requests from localhost only.' });
  const url = new URL(request.url || '/', `http://127.0.0.1:${port}`);
  try {
    if (url.pathname.startsWith('/api/')) await handleApi(request, response, url.pathname);
    else if (request.method === 'GET') await serveFile(response, url.pathname);
    else json(response, 405, { error: 'Method not allowed.' });
  } catch (error) {
    json(response, 400, { error: safeError(error) });
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Machine simulator ready at http://127.0.0.1:${port}`);
  console.log(`ThingsBoard device endpoint: ${config.deviceBaseUrl}`);
});

process.on('SIGINT', () => { stop(); server.close(() => process.exit(0)); });
process.on('SIGTERM', () => { stop(); server.close(() => process.exit(0)); });
