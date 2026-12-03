import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAvailabilityChain } from '../tools/availability-rule-chain/build.mjs';
const machine = '2c898710-bb59-11f1-85c9-edfb6732e4f4';
test('availability graph is acyclic and every connection references an existing node', () => {
  const { metadata } = buildAvailabilityChain(machine);
  const edges = metadata.nodes.map(() => []);
  for (const edge of metadata.connections) {
    assert(edges[edge.fromIndex] && edges[edge.toIndex]);
    edges[edge.fromIndex].push(edge.toIndex);
  }
  const colors = new Array(edges.length).fill(0);
  function visit(i) {
    assert.notEqual(colors[i], 1, 'ThingsBoard rejects circular Rule Chain connections.');
    if (colors[i] === 2) return;
    colors[i] = 1;
    edges[i].forEach(visit);
    colors[i] = 2;
  }
  edges.forEach((_, i) => visit(i));
});
test('fixed nine-node flow reads one batch per tick; errors never publish a summary', () => {
  const { metadata } = buildAvailabilityChain(machine);
  const save = metadata.nodes.findIndex((n) => n.type.endsWith('TbMsgTimeseriesNode'));
  const log = metadata.nodes.findIndex((n) => n.type.endsWith('TbLogNode'));
  const history = metadata.nodes.filter((n) => n.type.endsWith('TbGetTelemetryNode'));
  assert.equal(metadata.nodes.length, 9);
  assert.equal(history.length, 1);
  assert.equal(metadata.nodes[save].configuration.useServerTs, false);
  assert(
    history.every(
      (n) =>
        n.configuration.limit === 1000 &&
        n.configuration.aggregation === 'NONE' &&
        n.configuration.orderBy === 'ASC',
    ),
  );
  const saveEdges = metadata.connections.filter((c) => c.toIndex === save);
  assert.equal(saveEdges.length, 1);
  assert(saveEdges.every((c) => c.type === 'Done'));
  assert(
    metadata.connections
      .filter((c) => c.type === 'Failure' || c.type === 'Error')
      .every((c) => c.toIndex === log),
  );
});
test('availability provisioning preserves selected originator and validates sample validity', () => {
  const chain = buildAvailabilityChain(machine, 600);
  assert.equal(chain.ruleChain.root, false);
  const generator = chain.metadata.nodes.find((n) => n.type.endsWith('TbMsgGeneratorNode'));
  assert.equal(generator.configuration.originatorId, machine);
  assert.equal(generator.configuration.originatorType, 'ASSET');
  assert.match(generator.configuration.tbelScript, /maxSampleAgeSeconds: 600/);
  for (const age of [0, 3601, 1.5, NaN]) assert.throws(() => buildAvailabilityChain(machine, age));
  assert.throws(() => buildAvailabilityChain('not-an-asset-id'));
});
