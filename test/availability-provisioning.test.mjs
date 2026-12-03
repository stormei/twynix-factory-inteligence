import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildAvailabilityChain} from '../tools/availability-rule-chain/build.mjs';
import {availabilityMetadataMatches, availabilityPrerequisite} from '../dist/app/factory/model/availability-provisioning.js';
const spec = buildAvailabilityChain('00000000-0000-0000-0000-000000000000');
test('browser provisioning ships the same tested nine-node TBEL specification as the CLI',()=>{
 assert.deepEqual(JSON.parse(readFileSync(new URL('../public/availability-rule-chain-v2.json',import.meta.url),'utf8')),spec);
});
test('chain readback tolerates server IDs and ordering but rejects altered calculation or root connections',()=>{
 const actual=structuredClone(spec.metadata);
 actual.nodes.forEach(n=>{n.id={id:'server-id'};});
 actual.connections.reverse();
 assert.equal(availabilityMetadataMatches(actual,spec.metadata),true);
 actual.nodes[0].configuration.originatorId='another-machine';
 assert.equal(availabilityMetadataMatches(actual,spec.metadata),false);
 const changed=structuredClone(spec.metadata);
 changed.nodes[5].configuration.tbelScript='return {};';
 assert.equal(availabilityMetadataMatches(changed,spec.metadata),false);
 const linked=structuredClone(spec.metadata);
 linked.ruleChainConnections.push({targetRuleChainId:'root'});
 assert.equal(availabilityMetadataMatches(linked,spec.metadata),false);
 assert.equal(availabilityMetadataMatches(null,spec.metadata),false);
});
test('setup requires a saved calendar and normalized machine-local state signal',()=>{
 const model={productionCalendar:{revisions:[{}]},capabilities:{stateMonitoring:{enabled:true,signal:'state'}},telemetry:[{id:'state',key:'machineState',dataType:'string'}]};
 assert.equal(availabilityPrerequisite(model),'');
 assert.match(availabilityPrerequisite({...model,productionCalendar:undefined}),/calendar/);
 assert.match(availabilityPrerequisite({...model,telemetry:[{...model.telemetry[0],entityId:'device'}]}),/state monitoring/);
 assert.match(availabilityPrerequisite({...model,capabilities:{}}),/state monitoring/);
});
