import '@angular/compiler';
import assert from 'node:assert/strict';
import test from 'node:test';
import { ThingsBoardEntityData } from '../dist/app/core/realtime/thingsboard-entity-data.js';

const parser = Object.create(ThingsBoardEntityData.prototype);
const row = (telemetry) => ({
  entityId: { id: 'machine-1' },
  latest: {
    ENTITY_FIELD: { name: { value: 'CNC01' }, type: { value: 'MACHINE' } },
    TIME_SERIES: telemetry,
  },
});
test('grouped overview preserves availability source timestamps and JSON without calculating values', () => {
  const summary = JSON.stringify({ availabilityValid: false, uptimeSeconds: 12 });
  const [machine] = parser.parseRows({
    data: [row({ availabilitySummary: { ts: 123456, value: summary } })],
  });
  assert.deepEqual(machine.availabilitySummary, { timestamp: 123456, value: summary });
});
test('incremental overview updates omit absent KPI keys but explicitly clear invalid supplied readings', () => {
  const [partial] = parser.parseRows({
    data: [row({ machineState: { ts: 123, value: 'RUNNING' } })],
  });
  assert.equal(Object.hasOwn(partial, 'availabilitySummary'), false);
  const [cleared] = parser.parseRows({ data: [row({ availabilitySummary: { value: null } })] });
  assert.equal(cleared.availabilitySummary, null);
});

import { createEnvironmentInjector, runInInjectionContext } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { of } from 'rxjs';
import { AuthSession } from '../dist/app/core/auth/auth-session.js';
import { ApplicationSettingsStore } from '../dist/app/core/config/application-settings.js';

test('fleet loads successive pages on one socket, retains updates and unsubscribes every page', () => {
  const original = globalThis.WebSocket;
  const sockets = [];
  class Socket {
    static OPEN = 1;
    readyState = 1;
    sent = [];
    constructor() { sockets.push(this); }
    send(raw) { this.sent.push(JSON.parse(raw)); }
    close() { this.readyState = 3; }
    emit(value) { this.onmessage({ data: JSON.stringify(value) }); }
  }
  globalThis.WebSocket = Socket;
  const injector = createEnvironmentInjector([
    {provide: HttpClient, useValue: {post: () => of({data:[],hasNext:false})}},
    {provide: AuthSession, useValue: {accessToken: 'test'}},
    {provide: ApplicationSettingsStore, useValue: {websocketUrl: () => new URL('ws://localhost/api/ws')}},
  ]);
  try {
    const service = runInInjectionContext(injector, () => new ThingsBoardEntityData());
    const events = [];
    const subscription = service.subscribeMachineOverview(true).subscribe(event => events.push(event));
    const socket = sockets[0];
    socket.onopen();
    assert.equal(socket.sent[0].cmds[0].query.pageLink.page, 0);
    socket.emit({cmdId:1, data:{data:Array.from({length:100}, (_,i) => ({...row({machineState:{ts:1,value:'RUNNING'}}),entityId:{id:`machine-${i+1}`}})),hasNext:true,totalElements:201}});
    assert.equal(socket.sent[1].cmds[0].query.pageLink.page, 1);
    assert.equal(events.at(-1).loading, true);
    socket.emit({cmdId:1,cmdUpdateType:'ENTITY_DATA',update:{data:[row({machineState:{ts:2,value:'STOPPED'}})]}});
    const second = Array.from({length:100}, (_,i) => ({...row({}),entityId:{id:`machine-${i+101}`}}));
    socket.emit({cmdId:2,data:{data:second,hasNext:true,totalElements:201}});
    assert.equal(socket.sent[2].cmds[0].query.pageLink.page,2);
    const third = {...row({}), entityId:{id:'machine-201'}};
    socket.emit({cmdId:3,data:{data:[third],hasNext:false,totalElements:201}});
    assert.equal(events.at(-1).machines.length,201);
    assert.equal(events.at(-1).machines[0].machineState.value,'STOPPED');
    assert.equal(events.at(-1).loading,false);
    assert.equal(events.at(-1).total,201);
    assert.equal(sockets.length,1);
    subscription.unsubscribe();
    assert.deepEqual(socket.sent.at(-1).cmds.map(cmd => cmd.cmdId),[1,2,3]);
    assert.equal(socket.readyState,3);
  } finally { injector.destroy(); globalThis.WebSocket = original; }
});

function setupQuery(http) {
  const injector = createEnvironmentInjector([
    {provide: HttpClient,useValue:http},
    {provide:AuthSession,useValue:{accessToken:'test'}},
    {provide:ApplicationSettingsStore,useValue:{websocketUrl:()=>new URL('ws://localhost/api/ws')}},
  ]);
  return {injector,service:runInInjectionContext(injector,()=>new ThingsBoardEntityData())};
}

test('asset search retains native authorization query, type filter and paging', async () => {
  const {firstValueFrom}=await import('rxjs');
  const requests=[];
  const {injector,service}=setupQuery({post(path,query){requests.push({path,query});return of({data:[],hasNext:false,totalElements:0});}});
  try {
    await firstValueFrom(service.loadMachineDirectory(3,100,'  M11  '));
    await firstValueFrom(service.loadMachineDirectory(0,100,'   '));
    await firstValueFrom(service.loadMachineDirectory(0,100,'x'.repeat(300)));
    assert.equal(requests[0].path,'/api/entitiesQuery/find');
    assert.equal(requests[0].query.entityFilter.entityType,'ASSET');
    assert.equal(requests[0].query.pageLink.page,3);
    assert.equal(requests[0].query.pageLink.textSearch,'M11');
    assert.match(JSON.stringify(requests[0].query.keyFilters),/MACHINE/);
    assert.equal('textSearch' in requests[1].query.pageLink,false);
    assert.equal(requests[2].query.pageLink.textSearch.length,256);
  } finally {injector.destroy();}
});

test('device directory uses authorized REST query without waiting for a WebSocket', async () => {
  const {firstValueFrom}=await import('rxjs');
  let request;
  const {injector,service}=setupQuery({post(path,query){request={path,query};return of({data:[row({})],hasNext:false,totalElements:1});}});
  try {
    const result=await firstValueFrom(service.loadEntityDirectory('DEVICE',2,50));
    assert.equal(result.length,1);
    assert.equal(request.path,'/api/entitiesQuery/find');
    assert.equal(request.query.entityFilter.entityType,'DEVICE');
    assert.equal(request.query.pageLink.page,2);
  }finally{injector.destroy();}
});

test('live query timeout falls back to REST, reconnects, and releases timers on teardown', t => {
  t.mock.timers.enable({apis:['setTimeout']});
  const original=globalThis.WebSocket;
  const sockets=[];
  class Socket {
    static OPEN=1;readyState=1;
    constructor(){sockets.push(this);}
    send(){}
    close(){this.readyState=3;this.onclose?.();}
  }
  globalThis.WebSocket=Socket;
  let reads=0;
  const {injector,service}=setupQuery({post(){reads++;return of({data:[row({})],hasNext:false,totalElements:1});}});
  try {
    const events=[];const subscription=service.subscribeMachineOverview().subscribe(event=>events.push(event));
    sockets[0].onopen();
    sockets[0].onmessage({data:JSON.stringify({cmdId:0,errorCode:0})});
    assert.equal(events.some(event=>event.state==='connected'),false);
    t.mock.timers.tick(8000);
    assert.equal(reads,1);
    assert.equal(events.find(event=>event.type==='snapshot').machines.length,1);
    assert.equal(events.at(-1).state,'reconnecting');
    subscription.unsubscribe();
    t.mock.timers.tick(60000);
    assert.equal(sockets.length,1);
  }finally{injector.destroy();globalThis.WebSocket=original;}
});

test('failed WebSocket handshake loads fallback data without waiting forever', () => {
  const original=globalThis.WebSocket;let socket;
  class Socket {
    static OPEN=1;readyState=0;
    constructor(){socket=this;}
    close(){this.readyState=3;this.onclose?.();}
  }
  globalThis.WebSocket=Socket;
  const {injector,service}=setupQuery({post:()=>of({data:[],hasNext:false,totalElements:0})});
  try{
    const events=[];const subscription=service.subscribeMachineOverview().subscribe(event=>events.push(event));
    socket.onerror();
    assert.ok(events.some(event=>event.type==='snapshot' && event.total===0));
    subscription.unsubscribe();
  }finally{injector.destroy();globalThis.WebSocket=original;}
});

test('grouped identity reads expose monitoring purpose without extra telemetry calls', () => {
  const input=row({});
  input.latest.SERVER_ATTRIBUTE={identity:{value:JSON.stringify({monitoringPurpose:'measurements',equipmentType:'Tank'})}};
  const [asset]=parser.parseRows({data:[input]});
  assert.equal(asset.monitoringPurpose,'measurements');
  assert.equal(asset.equipmentType,'Tank');
  assert.equal(asset.machineState,undefined);
  const [partial]=parser.parseRows({data:[row({})]});
  assert.equal(Object.hasOwn(partial,'monitoringPurpose'),false);
});
