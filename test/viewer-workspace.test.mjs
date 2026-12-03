import {test} from 'node:test';import assert from 'node:assert/strict';
import {parseViewerWorkspace,viewerAllowsAsset,viewerAllowsDashboard} from '../dist/app/factory/model/viewer-workspace.js';
const id='00000000-0000-0000-0000-000000000001';
const profile={schemaVersion:1,assets:[{assetId:id,dashboardIds:['__automatic']}],landing:{assetId:id,dashboardId:'__automatic'},display:{rotate:true,intervalSeconds:60}};
test('explicit empty profile never falls back to all native assets',()=>{const empty={...profile,assets:[],landing:null};assert.equal(viewerAllowsAsset(parseViewerWorkspace(empty),id),false);assert.equal(viewerAllowsAsset(null,id),true);});
test('dashboard and landing scope cannot expand an assignment',()=>{assert.equal(viewerAllowsDashboard(profile,id,'other'),false);assert.throws(()=>parseViewerWorkspace({...profile,landing:{assetId:id,dashboardId:'other'}}));assert.throws(()=>parseViewerWorkspace({...profile,assets:[...profile.assets,...profile.assets]}));});
test('rotation intervals and empty dashboard assignments are rejected',()=>{assert.throws(()=>parseViewerWorkspace({...profile,display:{rotate:true,intervalSeconds:0}}));assert.throws(()=>parseViewerWorkspace({...profile,assets:[{assetId:id,dashboardIds:[]}]}));});

test('reason delegation is explicit, boolean, and survives canonical serialization', () => {
  const profile = {schemaVersion:1,assets:[{assetId:'00000000-0000-0000-0000-000000000001',dashboardIds:['__automatic'],canAnnotateDowntime:true}],landing:null,display:{rotate:false,intervalSeconds:60}};
  assert.equal(parseViewerWorkspace(profile).assets[0].canAnnotateDowntime,true);
  profile.assets[0].canAnnotateDowntime = false;
  assert.equal(parseViewerWorkspace(profile).assets[0].canAnnotateDowntime,undefined);
  profile.assets[0].canAnnotateDowntime = 'Operator';
  assert.throws(() => parseViewerWorkspace(profile));
});
