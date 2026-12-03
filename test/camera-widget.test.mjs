import assert from 'node:assert/strict';
import test from 'node:test';
import { parseFactoryModel } from '../dist/app/factory/model/factory-model-validator.js';
import { automaticDashboard } from '../dist/app/factory/model/automatic-dashboard.js';
import { resolveWidgetCamera } from '../dist/app/factory/model/machine-cameras.js';
const source = {id:'camera-front',name:'Front view',cameraAssetId:'a4e50450-7aa9-11f1-9b29-a13660847e2c',refreshIntervalMs:5000,fit:'contain'};
const widget = {id:'camera-1',type:'camera',signalId:'',title:'Camera',size:'standard',appearance:'standard',cameraSourceId:source.id};
const model = (w=widget,cameras=[source]) => ({schemaVersion:1,identity:{},telemetry:[],capabilities:{cameraMonitoring:{cameras}},presentation:{dashboards:[{id:'cam',name:'Camera view',schemaVersion:2,widgets:[w]}]}});
test('camera widget round trip resolves only machine camera configuration',()=>{
 const parsed=parseFactoryModel(model());
 assert.deepEqual(parseFactoryModel(JSON.parse(JSON.stringify(parsed))),parsed);
 assert.deepEqual(resolveWidgetCamera(parsed,widget),source);
 assert.equal(parsed.telemetry.length,0);
});
test('unregistered camera IDs and raw widget sources cannot be selected',()=>{
 assert.throws(()=>parseFactoryModel(model({...widget,cameraSourceId:'unregistered'})),/not registered/);
 assert.throws(()=>parseFactoryModel(model(widget,[])),/not registered/);
 assert.throws(()=>parseFactoryModel(model({...widget,cameraAssetId:source.cameraAssetId})),/registered machine camera/);
});
test('registered source rejects credentials, URLs, duplicate assets and invalid display settings',()=>{
 for(const patch of [{cameraAssetId:'http://camera/'},{password:'secret'},{refreshIntervalMs:1},{refreshIntervalMs:'5000'},{fit:'invalid'},{name:''}])
 assert.throws(()=>parseFactoryModel(model(widget,[{...source,...patch}])),/Camera/);
 assert.throws(()=>parseFactoryModel(model(widget,[source,{...source,id:'second'}])),/unique/);
});
test('automatic dashboard generates stable camera viewers from the saved machine',()=>{
 const parsed=parseFactoryModel(model()); const before=JSON.stringify(parsed);
 const auto=automaticDashboard(parsed);
 assert.equal(auto.widgets.length,1);assert.equal(auto.widgets[0].type,'camera');
 assert.equal(auto.widgets[0].cameraSourceId,source.id);
 assert.equal(auto.widgets[0].cameraAssetId,undefined);
 assert.equal(resolveWidgetCamera(parsed,auto.widgets[0]).refreshIntervalMs,5000);
 assert.equal(JSON.stringify(parsed),before);
 assert.deepEqual(automaticDashboard(parsed),auto);
});
test('legacy direct widget becomes one registered source and migrates only once',()=>{
 const legacy=model({...widget,cameraSourceId:undefined,cameraAssetId:source.cameraAssetId,cameraRefreshIntervalMs:10000,cameraFit:'cover'});
 legacy.capabilities={}; const original=JSON.stringify(legacy);
 const parsed=parseFactoryModel(legacy); const registered=parsed.capabilities.cameraMonitoring.cameras;
 assert.equal(registered.length,1);assert.equal(registered[0].refreshIntervalMs,10000);
 assert.equal(registered[0].fit,'cover');assert.equal(registered[0].cameraAssetId,source.cameraAssetId);
 assert.equal(parsed.presentation.dashboards[0].widgets[0].cameraAssetId,undefined);
 assert.deepEqual(parseFactoryModel(JSON.parse(JSON.stringify(parsed))),parsed);
 assert.equal(JSON.stringify(legacy),original);
});
test('removing a registered source is blocked while its saved widget references it',()=>{
 assert.throws(()=>parseFactoryModel(model(widget,[])),/not registered/);
 const parsed=parseFactoryModel(model());
 parsed.presentation.dashboards[0].widgets=[];parsed.capabilities.cameraMonitoring.cameras=[];
 assert.equal(parseFactoryModel(parsed).capabilities.cameraMonitoring.cameras.length,0);
});
