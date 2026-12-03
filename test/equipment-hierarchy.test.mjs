import test from 'node:test';
import assert from 'node:assert/strict';
import {
  descendants,
  samePlacement,
  locationPath,
  moveDestinationTree,
  locationMachineIds,
  assignedHierarchy,
  placementIssue,
  hierarchyForest,
  searchLocationTree,
  locationFilterTree,
} from '../dist/app/factory/model/equipment-hierarchy.js';
const assets = [
  { id: 'site', name: 'Site', type: 'FACTORY' },
  { id: 'floor', name: 'Floor', type: 'AREA' },
  { id: 'area', name: 'Production', type: 'AREA' },
  { id: 'warehouse', name: 'Warehouse', type: 'AREA' },
  { id: 'machine', name: 'CNC', type: 'MACHINE' },
];
const links = [
  { parent: 'site', child: 'floor' },
  { parent: 'floor', child: 'area' },
  { parent: 'area', child: 'machine' },
  { parent: 'site', child: 'warehouse' },
];
test('optional location filter keeps authorized sites and nested areas without equipment or mutation', () => {
  const forest = hierarchyForest({ assets, links }).roots;
  const before = JSON.stringify(forest);
  const projected = locationFilterTree(forest);
  assert.equal(projected[0].id, 'site');
  const flatten = (nodes) => nodes.flatMap((node) => [node.id, ...flatten(node.children)]);
  assert.deepEqual(new Set(flatten(projected)), new Set(['site', 'floor', 'area', 'warehouse']));
  assert.equal(JSON.stringify(forest), before);
  assert.deepEqual(
    locationFilterTree([{ id: 'machine', name: 'CNC', type: 'MACHINE', children: [] }]),
    [],
  );
  const restricted = assignedHierarchy({ assets, links }, new Set(['machine']));
  assert.equal(
    flatten(locationFilterTree(hierarchyForest(restricted).roots)).includes('warehouse'),
    false,
  );
});
test('nested location scope includes equipment without mixing sibling warehouses', () => {
  const h = { assets, links };
  assert.deepEqual([...descendants(h, 'floor')].sort(), ['area', 'floor', 'machine']);
  assert.equal(hierarchyForest(h).roots.length, 1);
  assert.equal(hierarchyForest(h).roots[0].children.length, 2);
});
test('placement rejects sites as children, machine parents, missing IDs and descendant cycles', () => {
  const h = { assets, links };
  assert.ok(placementIssue(h, 'site', 'area'));
  assert.ok(placementIssue(h, 'area', 'machine'));
  assert.ok(placementIssue(h, 'floor', 'area'));
  assert.ok(placementIssue(h, 'area', 'area'));
  assert.ok(placementIssue(h, 'missing', 'site'));
  assert.equal(placementIssue(h, 'machine', 'warehouse'), '');
});
test('existing cycles terminate and remain visible as conflicts instead of crashing the tree', () => {
  const h = {
    assets,
    links: [
      { parent: 'floor', child: 'area' },
      { parent: 'area', child: 'floor' },
    ],
  };
  assert.equal(descendants(h, 'floor').size, 2);
  const f = hierarchyForest(h);
  assert.equal(f.conflicts.length, 2);
  assert.equal(f.roots.length, 5);
});
test('duplicate relations, inaccessible endpoints and multiple parents retain authorized nodes', () => {
  const h = {
    assets,
    links: [
      ...links,
      ...links,
      { parent: 'warehouse', child: 'machine' },
      { parent: 'hidden', child: 'site' },
    ],
  };
  const f = hierarchyForest(h);
  assert.deepEqual(f.conflicts, ['machine']);
  const flatten = (ns) => ns.flatMap((n) => [n.id, ...flatten(n.children)]);
  assert.deepEqual(flatten(f.roots).sort(), assets.map((a) => a.id).sort());
  assert.deepEqual(h.links, [
    ...links,
    ...links,
    { parent: 'warehouse', child: 'machine' },
    { parent: 'hidden', child: 'site' },
  ]);
});

test('scope preserves all-locations versus empty or unavailable locations', () => {
  const h = { assets, links };
  assert.equal(locationMachineIds(h, ''), null);
  assert.deepEqual([...locationMachineIds(h, 'site')], ['machine']);
  assert.deepEqual([...locationMachineIds(h, 'floor')], ['machine']);
  assert.equal(locationMachineIds(h, 'warehouse').size, 0);
  assert.equal(locationMachineIds(h, 'missing').size, 0);
  assert.equal(locationMachineIds(h, 'machine').size, 0);
});

test('viewer tree excludes unassigned assets and unrelated branches without mutating native metadata', () => {
  const h = {
    assets: [...assets, { id: 'other', name: 'Other', type: 'MACHINE' }],
    links: [...links, { parent: 'warehouse', child: 'other' }],
  };
  const restricted = assignedHierarchy(h, new Set(['machine', 'inaccessible']));
  assert.deepEqual(
    restricted.assets.map((a) => a.id).sort(),
    ['site', 'floor', 'area', 'machine'].sort(),
  );
  assert.equal(restricted.links.length, 3);
  assert.equal(h.assets.length, 6);
  assert.equal(assignedHierarchy(h, new Set()).assets.length, 0);
});

test('move destination search retains ancestor context and excludes equipment and descendant cycles', () => {
  const h = { assets, links };
  const flatten = (nodes) => nodes.flatMap((n) => [n.id, ...flatten(n.children)]);
  assert.deepEqual(flatten(moveDestinationTree(h, 'machine', 'warehouse')), ['site', 'warehouse']);
  assert.deepEqual(flatten(moveDestinationTree(h, 'floor')).sort(), ['site', 'warehouse'].sort());
  assert.deepEqual(flatten(moveDestinationTree(h, 'machine', 'does not exist')), []);
  assert.equal(locationPath(h, 'area'), 'Site › Floor › Production');
  assert.equal(locationPath(h, 'inaccessible'), 'Unavailable location');
  assert.equal(samePlacement(['floor', 'warehouse'], ['warehouse', 'floor', 'floor']), true);
  assert.equal(samePlacement([], ['floor']), false);
});

test('location picker search preserves authorized ancestor context and does not mutate the tree', () => {
  const roots = hierarchyForest({ assets, links }).roots;
  const snapshot = JSON.stringify(roots);
  const matches = searchLocationTree(roots, '  production  ');
  assert.equal(matches[0].id, 'site');
  assert.equal(matches[0].children[0].id, 'floor');
  assert.equal(matches[0].children[0].children[0].id, 'area');
  assert.equal(matches[0].children[0].children[0].children[0].id, 'machine');
  assert.equal(matches[0].children.length, 1);
  assert.deepEqual(searchLocationTree(roots, 'no match'), []);
  assert.equal(JSON.stringify(roots), snapshot);
  const restricted = assignedHierarchy({ assets, links }, new Set(['machine']));
  assert.deepEqual(searchLocationTree(hierarchyForest(restricted).roots, 'Warehouse'), []);
});
