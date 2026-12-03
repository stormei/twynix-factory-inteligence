import test from 'node:test';
import assert from 'node:assert/strict';
import { machineStateAt, normalizeInterval, SIMULATED_MACHINES, telemetryAt } from '../lib/simulation.mjs';
import { defaultConfig, publicConfig, validateConfig } from '../lib/config.mjs';

test('defines five stable, individually named simulator devices', () => {
  assert.equal(SIMULATED_MACHINES.length, 5);
  assert.deepEqual(SIMULATED_MACHINES.map((machine) => machine.id), [
    'SIM-MACHINE-01', 'SIM-MACHINE-02', 'SIM-MACHINE-03', 'SIM-MACHINE-04', 'SIM-MACHINE-05',
  ]);
});

test('cycles through the five source statuses with machine-specific offsets', () => {
  assert.equal(machineStateAt(0, 0), 'RUNNING');
  assert.equal(machineStateAt(34000, 0), 'IDLE');
  assert.equal(machineStateAt(48000, 0), 'SETUP');
  assert.equal(machineStateAt(58000, 0), 'RUNNING');
  assert.equal(machineStateAt(76000, 0), 'FAULT');
  assert.equal(machineStateAt(82000, 0), 'STOPPED');
  assert.notEqual(machineStateAt(0, 0), machineStateAt(0, 2));
});

test('emits timestamped raw source telemetry without Factory-derived output keys', () => {
  const sample = telemetryAt(0, 0, 123456789);
  assert.equal(sample.ts, 123456789);
  assert.equal(sample.values.statusCode, 1);
  assert.equal(sample.values.cycleActive, true);
  assert.equal(typeof sample.values.spindleSpeed, 'number');
  assert.equal(typeof sample.values.temperature, 'number');
  assert.equal(typeof sample.values.partCount, 'number');
  assert.equal('machineState' in sample.values, false);
  assert.equal('machineActive' in sample.values, false);
});

test('validates endpoint and exactly five tokens while keeping tokens out of public configuration', () => {
  const base = defaultConfig();
  const input = {
    deviceBaseUrl: 'http://localhost:8080/',
    intervalMs: 2500,
    devices: base.devices.map((device, index) => ({ ...device, accessToken: `token-${index + 1}` })),
  };
  const config = validateConfig(input, base);
  assert.equal(config.deviceBaseUrl, 'http://localhost:8080');
  assert.equal(config.intervalMs, 2500);
  assert.equal(config.devices[4].accessToken, 'token-5');
  assert.equal('accessToken' in publicConfig(config).devices[0], false);
  assert.throws(() => validateConfig({ ...input, deviceBaseUrl: 'file:///tmp' }, base), /HTTP or HTTPS/);
  assert.throws(() => validateConfig({ ...input, devices: input.devices.slice(0, 4) }, base), /Exactly 5/);
});

test('bounds publish interval', () => {
  assert.equal(normalizeInterval(20), 1000);
  assert.equal(normalizeInterval(999999), 60000);
  assert.equal(normalizeInterval('not a number'), 2000);
});
