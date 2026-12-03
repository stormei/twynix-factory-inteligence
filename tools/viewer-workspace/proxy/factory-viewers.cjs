'use strict';
const {parseViewerWorkspace}=require('./viewer-workspace-model.cjs');
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const locks=new Set();
function tenantWrite(p){return [p?.genericPermissions?.ALL,p?.genericPermissions?.TENANT].some(ops=>Array.isArray(ops)&&ops.some(x=>x==='WRITE'||x==='ALL'));}
function createViewerWorkspaceRouter({express,ax,base,requireValidUser,getAdminToken}){
 const router=express.Router();
 router.get('/api/factory/viewer-workspace',async(req,res)=>{
  const auth=await requireValidUser(req,res);if(!auth)return;
  try {
   // Existing server credential reads only the verified caller's presentation profile.
   const token=await getAdminToken();const headers={'X-Authorization':'Bearer '+token};
   const user=(await ax.get(base+'/api/user/'+auth.userId,{headers,timeout:15000})).data;
   if(user.tenantId?.id!==auth.tenantId)return res.status(403).json({error:'Account scope could not be verified.'});
   const rows=(await ax.get(base+'/api/plugins/telemetry/USER/'+auth.userId+'/values/attributes/SERVER_SCOPE?keys=viewerWorkspace',{headers,timeout:15000})).data;
   return res.json(parseViewerWorkspace(rows.find(r=>r.key==='viewerWorkspace')?.value));
  }catch(e){return res.status(503).json({error:'Viewer assignments are unavailable.'});}
 });
 router.put('/api/factory/viewers/:userId/workspace',express.json({limit:'48kb'}),async(req,res)=>{
  const auth=await requireValidUser(req,res);if(!auth)return;
  const id=req.params.userId;if(!UUID.test(id))return res.status(400).json({error:'Invalid user.'});
  const key=auth.tenantId+':'+id;
  if(locks.has(key))return res.status(409).json({error:'Another assignment save is running. Reload before retrying.'});
  locks.add(key);
  const headers={'X-Authorization':'Bearer '+auth.userToken};
  const get=async path=>(await ax.get(base+path,{headers,timeout:15000})).data;
  try{
   const grants=await get('/api/permissions/allowedPermissions');
   if(!tenantWrite(grants.userPermissions))return res.status(403).json({error:'Tenant configuration permission required.'});
   if(!req.body || Object.keys(req.body).some(k=>!['profile','expected'].includes(k)))return res.status(400).json({error:'Invalid assignment payload.'});
   const profile=parseViewerWorkspace(req.body.profile),expected=parseViewerWorkspace(req.body.expected);
   if(!profile)return res.status(400).json({error:'A viewer profile is required.'});
   const user=await get('/api/user/'+id);
   if(user.tenantId?.id!==auth.tenantId)return res.status(404).json({error:'User unavailable.'});
   const path='/api/plugins/telemetry/USER/'+id;
   const read=async()=>{
    const rows=await get(path+'/values/attributes/SERVER_SCOPE?keys=viewerWorkspace');
    return parseViewerWorkspace(rows.find(r=>r.key==='viewerWorkspace')?.value);
   };
   if(JSON.stringify(await read())!==JSON.stringify(expected))return res.status(409).json({error:'Assignments changed. Reload before saving.'});
   // Validate metadata with the administrator caller; this never creates native grants.
   for(let offset=0;offset<profile.assets.length;offset+=4){
    await Promise.all(profile.assets.slice(offset,offset+4).map(async assignment=>{
     const asset=await get('/api/asset/'+assignment.assetId);
     if(asset.type!=='MACHINE')throw new Error('Assignments require a machine asset.');
     const attrs=await get('/api/plugins/telemetry/ASSET/'+assignment.assetId+'/values/attributes/SERVER_SCOPE?keys=presentation');
     const raw=attrs.find(r=>r.key==='presentation')?.value || {};
     const presentation=typeof raw==='string'?JSON.parse(raw):raw;
     const dashboards=presentation.dashboards || (presentation.dashboard?[{...presentation.dashboard,id:'default-dashboard'}]:[]);
     if(assignment.dashboardIds.some(d=>d!=='__automatic'&&!dashboards.some(x=>x.id===d)))throw new Error('An assigned dashboard is no longer available.');
    }));
   }
   await ax.post(base+path+'/SERVER_SCOPE',{viewerWorkspace:profile},{headers,timeout:15000});
   const verified=await read();
   if(JSON.stringify(verified)!==JSON.stringify(profile))return res.status(502).json({error:'Assignments written but readback did not match. Reload before retrying.'});
   res.json(verified);
  }catch(e){
   const status=e.response?.status;
   res.status(status===403?403:status===404?404:status===401?401:400).json({error:status?'ThingsBoard could not complete the assignment request.':e.message || 'Assignments could not be saved.'});
  }finally{locks.delete(key);}
 });
 return router;
}
module.exports={createViewerWorkspaceRouter,tenantWrite};
