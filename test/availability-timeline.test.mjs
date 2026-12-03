import assert from 'node:assert/strict';
import test from 'node:test';
import { parseFactoryModel } from '../dist/app/factory/model/factory-model-validator.js';
const model = () => ({schemaVersion:1,identity:{},telemetry:[{id:'state',key:'machineState',name:'State',dataType:'string',historize:true},{id:'other',key:'other',name:'Other',dataType:'string'}],capabilities:{stateMonitoring:{enabled:true,signal:'state'}},presentation:{dashboards:[{id:'test',name:'Test',schemaVersion:2,widgets:[{id:'timeline',type:'availabilityTimeline',signalId:'state',title:'Availability timeline',size:'wide',appearance:'standard'}]}]}});
test('alternative availability timeline persists independently of the existing availability widget',()=>{
 const parsed=parseFactoryModel(model());
 assert.equal(parsed.presentation.dashboards[0].widgets[0].type,'availabilityTimeline');
 assert.deepEqual(parseFactoryModel(JSON.parse(JSON.stringify(parsed))),parsed);
});
test('availability timeline cannot bind arbitrary telemetry or disabled state monitoring',()=>{
 const invalid=model(); invalid.presentation.dashboards[0].widgets[0].signalId='other';
 assert.throws(()=>parseFactoryModel(invalid),/configured machine state/);
 const disabled=model(); disabled.capabilities.stateMonitoring.enabled=false;
 assert.throws(()=>parseFactoryModel(disabled),/enabled StateMonitoring/);
});

test('timeline read expansion provides room without changing stored geometry', async()=>{
 const { expandAvailabilityLayout, normalizeDashboardLayout } = await import('../dist/app/factory/model/dashboard-layout.js');
 const parsed=parseFactoryModel(model());
 const widgets=normalizeDashboardLayout(parsed.presentation.dashboards[0].widgets);
 const original=JSON.stringify(widgets);
 assert.equal(expandAvailabilityLayout(widgets,['timeline'])[0].layout.rows,10);
 assert.equal(JSON.stringify(widgets),original);
});

test('live tail holds last reported state to the current edge without filling older gaps', async()=>{
 const { liveStateHistorySegments } = await import('../dist/app/factory/model/state-history.js');
 const points=[{state:'RUNNING',timestamp:10000},{state:'IDLE',timestamp:400000}];
 const original=JSON.stringify(points);
 const bands=liveStateHistorySegments(points,0,800000,{state:'IDLE',timestamp:400000});
 assert.deepEqual(bands.at(-1),{state:'IDLE',start:400000,end:800000});
 assert.ok(bands.some(b=>b.state===null && b.end<=400000));
 assert.equal(JSON.stringify(points),original);
 const changed=liveStateHistorySegments(points,0,900000,{state:'FAULT',timestamp:850000});
 assert.deepEqual(changed.at(-1),{state:'FAULT',start:850000,end:900000});
});
test('live tail can show authoritative latest state outside history range and never guesses without a source', async()=>{
 const { liveStateHistorySegments } = await import('../dist/app/factory/model/state-history.js');
 assert.deepEqual(liveStateHistorySegments([],1000,2000,{state:'STOPPED',timestamp:500}),[{state:'STOPPED',start:1000,end:2000}]);
 assert.deepEqual(liveStateHistorySegments([],1000,2000,null),[{state:null,start:1000,end:2000}]);
});
