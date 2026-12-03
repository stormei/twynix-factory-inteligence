"""Verify the exact generated daily TBEL; credentials come only from environment."""
import json,urllib.request,os,datetime,subprocess,pathlib
base=os.environ.get('TB_PROXY_URL','http://192.168.1.155:8787').rstrip('/')
def call(path,data=None,token=None):
 headers={'Content-Type':'application/json'}
 if token:headers['X-Authorization']='Bearer '+token
 req=urllib.request.Request(base+path, data=json.dumps(data).encode() if data is not None else None,headers=headers)
 with urllib.request.urlopen(req,timeout=30) as r:return json.load(r)
token=call('/api/auth/login',{'username':os.environ['TB_USERNAME'],'password':os.environ['TB_PASSWORD']})['token']
root=pathlib.Path(__file__).resolve().parent.parent.parent
spec=json.loads((root/'tools/downtime-review/spec.json').read_text())
def ts(s):return int(datetime.datetime.fromisoformat(s).timestamp()*1000)
def execute(index,msg,meta):
 expression='var msg=JSON.parse(body);var metadata=JSON.parse(meta);var msgType="TEST";\n'+spec['prepare' if index == 2 else 'integrate']
 args={key:{'type':'SINGLE_VALUE','ts':ts('2026-10-01T12:00:00+02:00'),'value':json.dumps(value)} for key,value in [('body',msg),('meta',meta)]}
 r=call('/api/calculatedField/testScript',{'expression':expression,'arguments':args},token)
 if r.get('error'):raise Exception(r['error'])
 return json.loads(r['output']) if isinstance(r['output'],str) else r['output']
calendar={'schemaVersion':1,'revisions':[{'id':'r1','effectiveFrom':'2026-01-01','timezone':'Europe/Oslo','shifts':[{'id':'s1','name':'Day','days':[1,2,3,4,5],'start':'08:00','end':'16:00','breaks':[]}],'exceptions':[]}]}
def prepare(previous=None,now='2026-10-01T12:00:00+02:00'):
 return execute(2,{'runTs':ts(now),'maxSampleAgeSeconds':3600},{'ss_productionCalendar':json.dumps(calendar),'availabilityDailyCheckpoint':json.dumps(previous) if previous else ''})
p=prepare();assert p['msg']['periodId']=='2026-09-30';assert p['msg']['plannedMs']==28800000
p['metadata']['machineState']=json.dumps([{'ts':ts('2026-09-30T'+str(h).zfill(2)+':00:00+02:00'),'value':'RUNNING' if h<14 else 'STOPPED'} for h in range(8,16)])
r=execute(5,p['msg'],p['metadata']);v=r['msg']['values'];report=v['availabilityDailyReport'];checkpoint=v['availabilityDailyCheckpoint']
assert report['downtimeEvents']==[{'start':ts('2026-09-30T14:00:00+02:00'),'end':ts('2026-09-30T16:00:00+02:00'),'state':'STOPPED'}]
assert report['availabilityPercent']==75 and report['finalized']==True and 'checkpoint' not in report
assert r['msg']['ts']==ts('2026-10-01T00:00:00+02:00')-1
assert prepare(checkpoint)['msgType']=='FACTORY_REPORT_WAIT'
assert prepare(now='2026-10-01T00:04:00+02:00')['msgType']=='FACTORY_REPORT_WAIT'
assert execute(5,p['msg'],p['metadata'])['msg']['values']['availabilityDailyReport']==report
p=prepare();p['metadata']['machineState']='[]';r=execute(5,p['msg'],p['metadata']);assert r['msg']['values']['availabilityDailyReport']['status']=='INCOMPLETE'
print('PASS daily TBEL: full day, 75%, checkpoint separation, deterministic timestamp, retry, grace delay, skip, missing coverage')
p=prepare();p['metadata']['machineState']=json.dumps([{'ts':p['msg']['periodStart']+i*1000,'value':'RUNNING'} for i in range(1000)])
r=execute(5,p['msg'],p['metadata'])['msg']['values']
assert 'availabilityDailyReport' not in r and r['availabilityDailyCheckpoint']['status']=='CATCHING_UP'
continued=prepare(r['availabilityDailyCheckpoint']);assert continued['msg']['checkpoint']['batches']==1
p=prepare();p['metadata']['machineState']='[]';closed=execute(5,p['msg'],p['metadata'])['msg']['values']['availabilityDailyCheckpoint']
assert prepare(closed,'2026-10-03T12:00:00+02:00')['msg']['periodId']=='2026-10-01'
print('PASS daily bounded catch-up, checkpoint recovery, and sequential missed-day continuation')
calendar['revisions'][0]['effectiveFrom']='2026-10-01'
assert prepare()['msgType']=='FACTORY_REPORT_WAIT'
assert prepare(now='2026-10-02T12:00:00+02:00')['msg']['periodId']=='2026-10-01'
print('PASS first calendar day waits for closure without an undefined reporting denominator')

# Same-state observations merge only across contiguous scheduled pieces.
calendar['revisions'][0]['effectiveFrom']='2026-01-01'
calendar['revisions'][0]['shifts'][0]['breaks']=[{'start':'12:00','end':'12:30'}]
p=prepare();p['metadata']['machineState']=json.dumps([{'ts':ts('2026-09-30T'+str(h).zfill(2)+':00:00+02:00'),'value':'STOPPED'} for h in range(8,16)])
r=execute(5,p['msg'],p['metadata'])['msg']['values']['availabilityDailyReport']
assert r['downtimeEvents']==[{'start':ts('2026-09-30T08:00:00+02:00'),'end':ts('2026-09-30T12:00:00+02:00'),'state':'STOPPED'},{'start':ts('2026-09-30T12:30:00+02:00'),'end':ts('2026-09-30T16:00:00+02:00'),'state':'STOPPED'}]
# A source gap expires; it cannot bridge two reason intervals.
p=prepare();p['metadata']['machineState']=json.dumps([{'ts':ts('2026-09-30T08:00:00+02:00'),'value':'FAULT'},{'ts':ts('2026-09-30T10:00:00+02:00'),'value':'FAULT'}])
r=execute(5,p['msg'],p['metadata'])['msg']['values']['availabilityDailyReport'];assert len(r['downtimeEvents'])==2 and r['unknownSeconds']>0
# Cross-batch retry uses the frozen prefix, without duplicate events/durations.
p=prepare();start=ts('2026-09-30T08:00:00+02:00');p['metadata']['machineState']=json.dumps([{'ts':start+i*1000,'value':'STOPPED'} for i in range(1000)])
first=execute(5,p['msg'],p['metadata'])['msg']['values']['availabilityDailyCheckpoint'];continued=prepare(first);continued['metadata']['machineState']=json.dumps([{'ts':start+999000,'value':'STOPPED'},{'ts':start+1000000,'value':'RUNNING'}]);r=execute(5,continued['msg'],continued['metadata'])['msg']['values']['availabilityDailyReport'];assert r['downtimeEvents']==[{'start':start,'end':start+1000000,'state':'STOPPED'}]
print('PASS downtime event boundaries: breaks, expiry gaps, repeated samples, cross-batch continuity and retry')
