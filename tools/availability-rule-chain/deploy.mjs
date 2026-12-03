// Provision through the existing authenticated TwynIX transport. No credentials
// or JWTs are written to disk; this is an administration CLI, not a backend.
import { isDeepStrictEqual } from 'node:util';
import { buildAvailabilityChain } from './build.mjs';
import { buildDailyChain } from './build-daily.mjs';
const daily = process.argv.includes('--daily');
const [machineId, age] = process.argv.slice(2).filter((arg) => arg !== '--daily');
const spec = (daily ? buildDailyChain : buildAvailabilityChain)(machineId, age ? Number(age) : 300);
const base = (process.env.TB_PROXY_URL || 'http://192.168.1.155:8787').replace(/\/$/, '');
if (!process.env.TB_USERNAME || !process.env.TB_PASSWORD)
  throw new Error('Set TB_USERNAME and TB_PASSWORD in the environment.');
let token;
async function request(path, body) {
  const response = await fetch(base + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { 'X-Authorization': `Bearer ${token}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) {
    // Only status/path are logged: server errors can echo credentials or tokens.
    throw new Error(
      `HTTP ${response.status} for ${path}. ${response.status === 403 ? 'Check the TwynIX route policy and tenant-admin role.' : 'Inspect ThingsBoard server logs.'}`,
    );
  }
  return response.json();
}
token = (
  await request('/api/auth/login', {
    username: process.env.TB_USERNAME,
    password: process.env.TB_PASSWORD,
  })
).token;
const asset = await request(`/api/asset/${machineId}`);
if (asset.type !== 'MACHINE') throw new Error('The selected asset must be a MACHINE.');
const attributes = await request(
  `/api/plugins/telemetry/ASSET/${machineId}/values/attributes/SERVER_SCOPE?keys=productionCalendar`,
);
if (!attributes.some((a) => a.key === 'productionCalendar' && a.value?.schemaVersion === 1))
  throw new Error('Save a production calendar before provisioning availability.');
function sameConnections(actual, expected) {
  const normalized = (edges) =>
    (edges || [])
      .map(({ fromIndex, toIndex, type }) => ({ fromIndex, toIndex, type }))
      .sort(
        (a, b) =>
          a.fromIndex - b.fromIndex || a.toIndex - b.toIndex || a.type.localeCompare(b.type),
      );
  return isDeepStrictEqual(normalized(actual), normalized(expected));
}
function sameMetadata(actual, expected) {
  return (
    actual.firstNodeIndex === expected.firstNodeIndex &&
    actual.nodes.length === expected.nodes.length &&
    actual.nodes.every(
      (n, i) =>
        n.type === expected.nodes[i].type &&
        isDeepStrictEqual(n.configuration, expected.nodes[i].configuration),
    ) &&
    sameConnections(actual.connections, expected.connections) &&
    (actual.ruleChainConnections || []).length === 0
  );
}
const existing = [];
for (let page = 0; ; page++) {
  const result = await request(`/api/ruleChains?pageSize=100&page=${page}&type=CORE`);
  existing.push(...result.data.filter((r) => r.name === spec.ruleChain.name));
  if (!result.hasNext) break;
}
if (existing.length > 1)
  throw new Error(
    'Duplicate availability chains found; remove duplicates in ThingsBoard before proceeding.',
  );
if (existing.length) {
  // Never overwrite an edited chain or the tenant root. A separate reviewed
  // migration is needed to replace an existing installed implementation.
  const meta = await request(`/api/ruleChain/${existing[0].id.id}/metadata`);
  if (existing[0].root || !sameMetadata(meta, spec.metadata)) {
    throw new Error(
      'An existing chain differs from this implementation; review it in ThingsBoard rather than overwrite it.',
    );
  }
  console.log(`Already provisioned: ${existing[0].id.id}`);
  process.exit(0);
}
const saved = await request('/api/ruleChain', spec.ruleChain);
console.log(`Created dedicated chain: ${saved.id.id}`);
try {
  await request('/api/ruleChain/metadata', { ...spec.metadata, ruleChainId: saved.id });
  const meta = await request(`/api/ruleChain/${saved.id.id}/metadata`);
  if (!sameMetadata(meta, spec.metadata))
    throw new Error('Rule Chain readback did not match the generated node configuration.');
  console.log(
    'Node configuration verified. Next verify availabilitySummary telemetry after a Generator tick.',
  );
} catch (error) {
  console.error(
    `Provisioning incomplete for chain ${saved.id.id}. Inspect/remove this dedicated chain before retrying.`,
  );
  throw error;
}
