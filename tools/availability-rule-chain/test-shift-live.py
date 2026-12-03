"""Verify the exact generated shift TBEL; credentials come only from environment."""
import json,urllib.request,os,datetime,subprocess,pathlib
base=os.environ.get('TB_PROXY_URL', 'http://192.168.1.155:8787').rstrip('/')
def call(path,data=None,token=None):
 headers={'Content-Type':'application/json'}
 if token:headers['X-Authorization']='Bearer '+token
 req=urllib.request.Request(base+path, data=json.dumps(data).encode() if data is not None else None,headers=headers)
 with urllib.request.urlopen(req,timeout=30) as r:return json.load(r)
token=call('/api/auth/login',{'username':os.environ['TB_USERNAME'],'password':os.environ['TB_PASSWORD']})['token']
root=pathlib.Path(__file__).resolve().parent.parent.parent
spec=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {buildShiftChain} from './tools/availability-rule-chain/build-shift.mjs'; console.log(JSON.stringify(buildShiftChain('00000000-0000-0000-0000-000000000000')));"],cwd=root))
def ts(s):return int(datetime.datetime.fromisoformat(s).timestamp()*1000)
def execute(index,msg,meta):
 expression='var msg=JSON.parse(body);var metadata=JSON.parse(meta);var msgType="TEST";\n'+spec['metadata']['nodes'][index]['configuration']['tbelScript']
 args={key:{'type':'SINGLE_VALUE','ts':ts('2026-10-01T12:00:00+02:00'),'value':json.dumps(value)} for key,value in [('body',msg),('meta',meta)]}
 r=call('/api/calculatedField/testScript',{'expression':expression,'arguments':args},token)
 if r.get('error'):raise Exception(r['error'])
 return json.loads(r['output']) if isinstance(r['output'],str) else r['output']
calendar={'schemaVersion':1,'revisions':[{'id':'r1','effectiveFrom':'2026-01-01','timezone':'Europe/Oslo','shifts':[{'id':'s1','name':'Day','days':[1,2,3,4,5],'start':'08:00','end':'16:00','breaks':[{'start':'12:00','end':'12:30'}]}],'exceptions':[]}]}
def prepare(previous=None,now='2026-10-01T07:00:00+02:00',cal=None):
 return execute(2,{'runTs':ts(now),'maxSampleAgeSeconds':3600},{'ss_productionCalendar':json.dumps(cal or calendar),'availabilityShiftCheckpoint':json.dumps(previous) if previous else ''})
def finish(p,rows):
 p['metadata']['machineState']=json.dumps(rows)
 return execute(5,p['msg'],p['metadata'])['msg']
p=prepare();assert p['msg']['periodId']=='2026-09-30';assert p['msg']['plannedMs']==27000000
rows=[{'ts':ts('2026-09-30T'+str(h).zfill(2)+':00:00+02:00'),'value':'RUNNING' if h<14 else 'STOPPED'} for h in range(8,16)]
r=finish(p,rows);report=r['values']['availabilityShiftReport'];checkpoint=r['values']['availabilityShiftCheckpoint']
assert report['uptimeSeconds']==19800 and report['downtimeSeconds']==7200 and report['availabilityValid']
assert 'checkpoint' not in report and r['ts']==ts('2026-09-30T16:00:00+02:00')-1
assert prepare(checkpoint)['msgType']=='FACTORY_REPORT_WAIT'
assert prepare(now='2026-10-01T16:04:00+02:00',cal={'schemaVersion':1,'revisions':[dict(calendar['revisions'][0],effectiveFrom='2026-10-01')]})['msgType']=='FACTORY_REPORT_WAIT'
assert finish(prepare(),[])['values']['availabilityShiftReport']['status']=='INCOMPLETE'
assert finish(prepare(),rows)==r
p=prepare();limited=finish(p,[{'ts':p['msg']['periodStart']+i*1000,'value':'RUNNING'} for i in range(1000)])
assert 'availabilityShiftReport' not in limited['values'] and limited['values']['availabilityShiftCheckpoint']['status']=='CATCHING_UP'
assert prepare(limited['values']['availabilityShiftCheckpoint'])['msg']['checkpoint']['batches']==1
print('PASS shift TBEL: breaks, output, closure grace, retry, missing coverage, bounded recovery')
# Overnight applies a next-local-day exception to the carried portion.
night=json.loads(json.dumps(calendar));night['revisions'][0]['shifts']=[{'id':'night','name':'Night','days':[3],'start':'22:00','end':'06:00','breaks':[{'start':'01:00','end':'01:30'}]}]
p=prepare(now='2026-10-01T07:00:00+02:00',cal=night);assert p['msg']['plannedMs']==27000000
night['revisions'][0]['exceptions']=[{'id':'closed','date':'2026-10-01','reason':'Closed','windows':[]}]
p=prepare(now='2026-10-01T07:00:00+02:00',cal=night);assert p['msg']['plannedMs']==7200000
# Sunday ISO 7 and real elapsed time through both DST transitions.
for day,now,seconds in [('2026-03-29','2026-03-29T05:00:00+02:00',10800),('2026-10-25','2026-10-25T05:00:00+01:00',18000)]:
 cal=json.loads(json.dumps(calendar));cal['revisions'][0]['effectiveFrom']=day;cal['revisions'][0]['shifts']=[{'id':'dst','name':'DST','days':[7],'start':'00:00','end':'04:00','breaks':[]}]
 p=prepare(now=now,cal=cal);assert p['msg']['plannedMs']==seconds,(day,p)
print('PASS shift TBEL: overnight, whole-day exception, Sunday, spring and autumn DST')
