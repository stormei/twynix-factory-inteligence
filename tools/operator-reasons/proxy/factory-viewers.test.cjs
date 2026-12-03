const {test}=require('node:test');const assert=require('node:assert/strict');
const {tenantWrite}=require('./factory-viewers.cjs');const {parseViewerWorkspace}=require('./viewer-workspace-model.cjs');
test('only merged native tenant writes permit configuration',()=>{assert.equal(tenantWrite({genericPermissions:{TENANT:['WRITE']}}),true);assert.equal(tenantWrite({genericPermissions:{USER:['WRITE_ATTRIBUTES']}}),false);assert.equal(tenantWrite({groupPermissions:{x:{entityType:'TENANT',operations:['ALL']}}}),false);});
test('empty assignment is explicit; invalid landing cannot expand scope',()=>{const p={schemaVersion:1,assets:[],landing:null,display:{rotate:false,intervalSeconds:60}};assert.equal(parseViewerWorkspace(p).assets.length,0);assert.throws(()=>parseViewerWorkspace({...p,landing:{assetId:'x',dashboardId:'__automatic'}}));assert.throws(()=>parseViewerWorkspace({...p,display:{rotate:true,intervalSeconds:1}}));});
function fixture(grants,tenant='t'){
 let handler,writes=0,current=null;
 const ax={get:async url=>({data:url.endsWith('allowedPermissions')?{userPermissions:grants}:url.includes('/api/user/')?{tenantId:{id:tenant}}:url.includes('/api/asset/')?{type:'MACHINE'}:url.includes('keys=presentation')?[{key:'presentation',value:{}}]:current?[{key:'viewerWorkspace',value:current}]:[]}),post:async(url,data)=>{writes++;current=data.viewerWorkspace;return {};}};
 require('./factory-viewers.cjs').createViewerWorkspaceRouter({express:{Router:()=>({get:()=>{},put:(...args)=>{handler=args.at(-1);}}),json:()=>()=>{}},ax,base:'http://tb',requireValidUser:async()=>({tenantId:'t',userId:'admin',userToken:'test'})});
 const response={code:200,body:null,status(c){this.code=c;return this;},json(b){this.body=b;return this;}};
 return {run:async body=>{await handler({params:{userId:'00000000-0000-0000-0000-000000000002'},body},response);return {response,writes};}};
}
const p={schemaVersion:1,assets:[],landing:null,display:{rotate:false,intervalSeconds:60}};
test('cross-tenant profiles and unprivileged callers never write',async()=>{
 let r=await fixture({genericPermissions:{USER:['ALL']}}).run({profile:p,expected:null});assert.equal(r.response.code,403);assert.equal(r.writes,0);
 r=await fixture({genericPermissions:{TENANT:['WRITE']}},'foreign').run({profile:p,expected:null});assert.equal(r.response.code,404);assert.equal(r.writes,0);
});
test('verified save preserves exact presentation scope and detects stale expected values',async()=>{
 const f=fixture({genericPermissions:{TENANT:['WRITE']}});let r=await f.run({profile:p,expected:null});assert.equal(r.response.code,200);assert.deepEqual(r.response.body,p);
 r=await f.run({profile:{...p,display:{rotate:true,intervalSeconds:60}},expected:null});assert.equal(r.response.code,409);assert.equal(r.writes,1);
});
test('own-profile service read never uses a caller-supplied target and checks tenant',async()=>{
 let handler;const urls=[];const ax={get:async url=>{urls.push(url);return {data:url.includes('/api/user/')?{tenantId:{id:'t'}}:[{key:'viewerWorkspace',value:p}]};}};
 require('./factory-viewers.cjs').createViewerWorkspaceRouter({express:{Router:()=>({get:(path,h)=>handler=h,put:()=>{}}),json:()=>()=>{}},ax,base:'http://tb',getAdminToken:async()=> 'internal',requireValidUser:async()=>({tenantId:'t',userId:'mine',userToken:'caller'})});
 const res={status(c){this.code=c;return this;},json(b){this.body=b;return this;}};
 await handler({query:{userId:'foreign'}},res);assert.deepEqual(res.body,p);assert.ok(urls.every(u=>!u.includes('foreign')));assert.ok(urls.some(u=>u.includes('/USER/mine/')));
});
