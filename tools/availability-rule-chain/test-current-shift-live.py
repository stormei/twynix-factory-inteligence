"""Exercise generated current-shift TBEL using only the native script test endpoint."""
import json,urllib.request,os,datetime,pathlib
base=os.environ.get('TB_PROXY_URL','http://192.168.1.155:8787')
def call(path,data=None,token=None):
 headers={'Content-Type':'application/json'}
 if token:headers['X-Authorization']='Bearer '+token
 with urllib.request.urlopen(urllib.request.Request(base+path,data=json.dumps(data).encode() if data is not None else None,headers=headers),timeout=30) as r:return json.load(r)
token=call('/api/auth/login',{'username':os.environ['TB_USERNAME'],'password':os.environ['TB_PASSWORD']})['token']
spec=json.loads((pathlib.Path(__file__).resolve().parents[2]/'public/availability-current-shift-v1.json').read_text())
def ts(s):return int(datetime.datetime.fromisoformat(s).timestamp()*1000)
def run(index,msg,meta):
 expr='var msg=JSON.parse(body);var metadata=JSON.parse(meta);var msgType="TEST";\n'+spec['metadata']['nodes'][index]['configuration']['tbelScript']
 args={k:{'type':'SINGLE_VALUE','ts':1,'value':json.dumps(v)} for k,v in [('body',msg),('meta',meta)]}
 r=call('/api/calculatedField/testScript',{'expression':expr,'arguments':args},token)
 if r.get('error'):raise Exception(r['error'])
 return json.loads(r['output']) if isinstance(r['output'],str) else r['output']
cal={'schemaVersion':1,'revisions':[{'id':'r1','effectiveFrom':'2026-01-01','timezone':'Europe/Oslo','shifts':[{'id':'day','name':'Day','days':[1,2,3,4,5],'start':'08:00','end':'16:00','breaks':[{'start':'12:00','end':'12:30'}]}],'exceptions':[]}]}
def prepare(now,calendar=cal,prior=None):return run(2,{'runTs':ts(now),'maxSampleAgeSeconds':3600},{'ss_productionCalendar':json.dumps(calendar),'currentShiftAvailability':json.dumps(prior) if prior else ''})
p=prepare('2026-10-01T10:30:00+02:00');assert p['msg']['plannedMs']==9000000
assert p['msg']['shiftEnd']==ts('2026-10-01T16:00:00+02:00')
rows=[{'ts':ts('2026-10-01T'+str(h).zfill(2)+':00:00+02:00'),'value':'RUNNING'} for h in range(8,11)]
p['metadata']['machineState']=json.dumps(rows)
r=run(5,p['msg'],p['metadata'])['msg'];s=r['values']['currentShiftAvailability'];assert s['uptimeSeconds']==9000 and s['availabilityValid']
assert s['currentShiftVersion']==1 and r['ts']==ts('2026-10-01T10:30:00+02:00')
assert prepare('2026-10-01T10:31:00+02:00',prior=s)['msg']['checkpoint']['batches']==1
assert prepare('2026-10-01T16:00:00+02:00')['msgType']=='FACTORY_REPORT_WAIT'
assert prepare('2026-10-01T12:15:00+02:00')['msg']['plannedMs']==14400000
night=json.loads(json.dumps(cal));night['revisions'][0]['shifts']=[{'id':'night','name':'Night','days':[3],'start':'22:00','end':'06:00','breaks':[]}]
p=prepare('2026-10-01T01:00:00+02:00',night);assert p['msg']['periodId']=='2026-09-30' and p['msg']['plannedMs']==10800000
for day,now,expected in [('2026-03-29','2026-03-29T03:30:00+02:00',9000000),('2026-10-25','2026-10-25T03:30:00+01:00',16200000)]:
 c=json.loads(json.dumps(cal));c['revisions'][0]['shifts']=[{'id':'dst','name':'DST','days':[7],'start':'00:00','end':'04:00','breaks':[]}]
 assert prepare(now,c)['msg']['plannedMs']==expected
print('PASS current-shift TBEL: elapsed bounds, result, checkpoint, shift end, breaks, overnight and DST')
