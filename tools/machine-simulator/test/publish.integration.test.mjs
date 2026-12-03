import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { once } from 'node:events';

const root = resolve(import.meta.dirname, '..');

async function freePort() {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = server.address().port;
  await new Promise((resolveClose) => server.close(resolveClose));
  return port;
}

async function waitFor(url, process) {
  const end = Date.now() + 5000;
  while (Date.now() < end && process.exitCode === null) {
    try { return await fetch(url); } catch { await new Promise((resolveWait) => setTimeout(resolveWait, 75)); }
  }
  throw new Error(`Simulator did not start. Exit code: ${process.exitCode}`);
}

test('sends timestamped telemetry for all five devices to ThingsBoard device HTTP API', async (t) => {
  const received = [];
  const mockThingsBoard = createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += chunk;
    received.push({ method: request.method, url: request.url, body: JSON.parse(body) });
    response.writeHead(200, { 'content-type': 'text/plain' });
    response.end('OK');
  });
  try {
    mockThingsBoard.listen(0, '127.0.0.1');
    await once(mockThingsBoard, 'listening');
  } catch (error) {
    if (error?.code === 'EPERM') {
      t.skip('This environment does not permit loopback listeners for integration tests.');
      return;
    }
    throw error;
  }
  const targetPort = mockThingsBoard.address().port;
  const simulatorPort = await freePort();
  const tempDir = await mkdtemp(join(tmpdir(), 'factory-machine-simulator-'));
  const child = spawn(process.execPath, [join(root, 'server.mjs')], {
    cwd: root,
    env: { ...process.env, PORT: String(simulatorPort), SIMULATOR_CONFIG_PATH: join(tempDir, 'config.json') },
    stdio: 'ignore',
  });
  t.after(async () => {
    child.kill('SIGTERM');
    await new Promise((resolveClose) => child.once('exit', resolveClose));
    await new Promise((resolveClose) => mockThingsBoard.close(resolveClose));
    await rm(tempDir, { recursive: true, force: true });
  });

  const origin = `http://127.0.0.1:${simulatorPort}`;
  const started = await waitFor(`${origin}/api/status`, child);
  assert.equal(started.status, 200);
  const defaultConfig = await started.json();
  const configResponse = await fetch(`${origin}/api/config`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      deviceBaseUrl: `http://127.0.0.1:${targetPort}`,
      intervalMs: 2000,
      devices: defaultConfig.devices.map((device, index) => ({ ...device, accessToken: `sim-token-${index + 1}` })),
    }),
  });
  assert.equal(configResponse.status, 200);
  const publishResponse = await fetch(`${origin}/api/publish`, { method: 'POST' });
  assert.equal(publishResponse.status, 200);
  const status = await publishResponse.json();
  assert.equal(received.length, 5);
  for (const [index, request] of received.entries()) {
    assert.equal(request.method, 'POST');
    assert.equal(request.url, `/api/v1/sim-token-${index + 1}/telemetry`);
    assert.ok(Number.isFinite(request.body.ts));
    assert.equal(typeof request.body.values.statusCode, 'number');
    assert.equal(typeof request.body.values.temperature, 'number');
    assert.equal(typeof request.body.values.cycleActive, 'boolean');
    assert.equal('machineState' in request.body.values, false);
    assert.equal('machineActive' in request.body.values, false);
  }
  assert.equal(status.devices.filter((device) => device.sentAt).length, 5);
  assert.equal(status.devices[0].telemetry.statusCode, 1);
});
