// Temporary acceptance harness for the actual TwynIX route module, not an app backend.
// Creates only validated MACHINE downtimeReview attributes; never writes telemetry or rules.
const path=require('node:path');
const proxyRoot=process.env.TWYNIX_CHECKOUT;
if(!proxyRoot||!process.env.TB_USERNAME||!process.env.TB_PASSWORD)throw new Error('Set checkout and environment-only credentials.');
const express=require(path.join(proxyRoot,'node_modules/express'));
const {createDowntimeRouter}=require(path.join(proxyRoot,'src/factory-downtime'));
const base=process.env.TB_PROXY_URL||'http://192.168.1.155:8787';
async function call(url,body,headers){const r=await fetch(url,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json',...headers},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(30000)});if(!r.ok){const error=url.startsWith('http://127.0.0.1:')?(await r.json()).error:'Upstream request failed: '+new URL(url).pathname;throw Object.assign(new Error('HTTP '+r.status+' · '+error),{response:{status:r.status}});}const text=await r.text();return {data:text?JSON.parse(text):null};}
(async()=>{const login=await call(base+'/api/auth/login',{username:process.env.TB_USERNAME,password:process.env.TB_PASSWORD});const headers={'X-Authorization':'Bearer '+login.data.token};
const ax={get:(url,opt)=>call(url,undefined,opt.headers),post:(url,body,opt)=>call(url,body,opt.headers)};
const app=express();app.use(createDowntimeRouter({express,ax,base,requireValidUser:async(req,res)=>{const token=req.headers['x-authorization'];if(!token){res.status(401).end();return null;}await call(base+'/api/auth/user',undefined,{'X-Authorization':token});return{userToken:token.slice(7)};}}));
const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
try {const machine=process.argv[2],day=process.argv[3];const url=`http://127.0.0.1:${server.address().port}/api/factory/machines/${machine}/downtime/${day}/prepare`;
for(let batch=1;batch<=100;batch++){const j=(await call(url,{},headers)).data;const p=j.periods.find(p=>p.periodId===day);if(p?.status==='READY'){console.log(JSON.stringify({verified:true,periodId:day,events:p.events.length,scheduledDowntimeSeconds:p.downtimeSeconds,batches:batch,annotations:p.history.length}));return;}}
throw new Error('Processing limit reached; checkpoint remains resumable.');
}finally{server.close();}})().catch(e=>{console.error(e.message);process.exitCode=1;});
