const test=require('node:test');const assert=require('node:assert/strict');
const {createProxyRoutePolicy,TWIN_CONFIGURATION_RULES}=require('./security-policy');
const id='9e4d14c0-bef6-11f1-9ed8-e7987367a071';
test('measurement alarm writes share the native tenant-admin management gate',()=>{
 const p=createProxyRoutePolicy();assert.equal(p('POST','/api/alarm/rule').allowed,true);
 assert.equal(TWIN_CONFIGURATION_RULES.find(r=>r.rx.test('/api/alarm/rule')).requiredAuthority,'TENANT_ADMIN');
 for(const path of ['/api/alarm/rules','/api/alarm/rule/delete','/api/alarm/rule/'+id,'/api/notification/rule'])assert.equal(p('POST',path).allowed,false);
 for(const method of ['PUT','PATCH','DELETE'])assert.equal(p(method,'/api/alarm/rule').allowed,false);
});
test('native inventories retain existing authenticated read behavior',()=>{
 const p=createProxyRoutePolicy();for(const path of ['/api/alarm/rules/ASSET/'+id,'/api/alarm/rule/'+id,'/api/notification/rules']){
 assert.deepEqual(p('GET',path),{allowed:true,public:false});assert.equal(p('DELETE',path).allowed,false);}


});
