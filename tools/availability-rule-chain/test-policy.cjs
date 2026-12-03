// Run against the patched TwynIX src/security-policy.js before deployment.
const assert = require('node:assert/strict');
const path = require('node:path');
if (!process.argv[2])
  throw new Error('Usage: node test-policy.cjs /path/to/twynix-proxy/src/security-policy.js');
const policy = require(path.resolve(process.argv[2]));
const route = policy.createProxyRoutePolicy();
for (const endpoint of ['/api/ruleChain', '/api/ruleChain/metadata']) {
  assert.equal(route('POST', endpoint).allowed, true);
  assert.equal(route('POST', endpoint).public, false);
  const guard = policy.TWIN_CONFIGURATION_RULES.find(
    (r) => r.rx.test(endpoint) && r.methods.includes('POST'),
  );
  assert(guard, 'Every new route must also be guarded by management authorization.');
  assert(
    policy.hasAllowedManagementRole(['TENANT_ADMIN'], ['TENANT_ADMIN', 'CUSTOMER_USER'], guard),
  );
  assert(
    !policy.hasAllowedManagementRole(['CUSTOMER_USER'], ['TENANT_ADMIN', 'CUSTOMER_USER'], guard),
  );
  assert(!policy.hasAllowedManagementRole(['SYS_ADMIN'], ['TENANT_ADMIN', 'SYS_ADMIN'], guard));
  for (const method of ['PUT', 'DELETE']) assert.equal(route(method, endpoint).allowed, false);
}
for (const endpoint of [
  '/api/ruleChains/import',
  '/api/ruleChain/testScript',
  '/api/ruleChain/metadata/extra',
  '/api/ruleChain/anything',
]) {
  assert.equal(route('POST', endpoint).allowed, false, endpoint);
}
console.log(
  'PASS: exact authenticated POST endpoints only; tenant-admin guards; adjacent writes denied.',
);
