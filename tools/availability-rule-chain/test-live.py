"""Run the exact Rule Chain TBEL bodies through ThingsBoard's script test API.
Credentials come from TB_USERNAME/TB_PASSWORD; never written to disk.
"""
import os, json, pathlib, urllib.request, urllib.error, datetime
ROOT = pathlib.Path(__file__).parent
BASE = os.environ.get('TB_PROXY_URL', 'http://192.168.1.155:8787').rstrip('/')
def request(path, data, token=None):
    headers = {'Content-Type': 'application/json'}
    if token: headers['X-Authorization'] = 'Bearer ' + token
    req = urllib.request.Request(BASE + path, data=json.dumps(data).encode(), headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=30) as response: return json.load(response)
    except urllib.error.HTTPError as error:
        raise RuntimeError(f'HTTP {error.code}: {error.read().decode()[:1200]}') from None
TOKEN = request('/api/auth/login', {'username': os.environ['TB_USERNAME'], 'password': os.environ['TB_PASSWORD']})['token']
def execute(name, msg, metadata, msg_type="TEST"):
    expression = 'var msg = JSON.parse(body); var metadata = JSON.parse(meta); var msgType = '+json.dumps(msg_type)+';\n' + (ROOT / 'scripts' / (name + '.tbel')).read_text()
    args = {key: {'type': 'SINGLE_VALUE', 'ts': 1790769600000, 'value': json.dumps(value)} for key, value in [('body', msg), ('meta', metadata)]}
    result = request('/api/calculatedField/testScript', {'expression': expression, 'arguments': args}, TOKEN)
    if result.get('error'): raise RuntimeError(name + ': ' + result['error'])
    output = result['output']
    if isinstance(output, str): output = json.loads(output)
    if isinstance(output, dict) and output.get('msgType') == 'FACTORY_AVAILABILITY_ERROR': raise RuntimeError(name + ': ' + output['msg']['error'])
    return output

def timestamp(text): return int(datetime.datetime.fromisoformat(text.replace('Z', '+00:00')).timestamp() * 1000)
calendar = {'schemaVersion': 1, 'revisions': [{'id': 'r1', 'effectiveFrom': '2026-01-01', 'timezone': 'Europe/Oslo', 'shifts': [{'id': 's1', 'name': 'Day', 'days': [1,2,3,4,5], 'start': '08:00', 'end': '16:00', 'breaks': [{'start':'12:00','end':'12:30'}]}], 'exceptions': []}]}
def prepare(cal=calendar, until='2026-09-30T16:00:00+02:00', age=3600, previous=None):
    return execute('prepare', {'runTs':timestamp(until), 'maxSampleAgeSeconds':age}, {'ss_productionCalendar':json.dumps(cal), 'availabilitySummary': json.dumps(previous) if previous is not None else ''})
def finish(prepared, rows):
    prepared['metadata']['machineState'] = json.dumps(rows)
    output = execute('integrate', prepared['msg'], prepared['metadata'])
    assert output['msgType'] == 'POST_TELEMETRY_REQUEST', output
    values = output['msg']['values']; summary = values['availabilitySummary']
    assert output['msg']['ts'] == summary['calculatedAt'] == values['calculatedAt'], output
    for key in ['scheduledSeconds','uptimeSeconds','downtimeSeconds','unknownSeconds','pendingSeconds','availabilityValid','computedThrough']:
        assert values[key] == summary[key], (key, values, summary)
    assert values['availabilityStatus'] == summary['status']
    for state, key in [('RUNNING','runningSeconds'),('IDLE','idleSeconds'),('STOPPED','stoppedSeconds'),('SETUP','setupSeconds'),('FAULT','faultSeconds')]:
        assert values[key] == summary['stateSeconds'][state], (key, values)
    for key, source in [('availabilityPeriodId','periodId'),('availabilityPeriodStart','periodStart'),('availabilityPeriodEnd','periodEnd'),('availabilityCalendarRevision','calendarRevision'),('availabilityTimezone','timezone')]:
        assert values[key] == summary[source], (key, values)
    assert all(isinstance(value, (str, int, float, bool)) for key, value in values.items() if key != 'availabilitySummary'), values
    assert ('availabilityPercent' in values) == summary['availabilityValid'], values
    assert ('coveragePercent' in values) == ('coveragePercent' in summary), values
    for key in ['availabilityPercent','coveragePercent']:
        if key in values: assert values[key] == summary[key], values
    assert summary['checkpoint']['calculationVersion'] == 2
    return summary
def row(time, state, date='2026-09-30', offset='+02:00'): return {'ts':timestamp(date+'T'+time+':00'+offset),'value':state}

def check(name, callback):
    callback(); print('PASS', name, flush=True)
def complete():
    rows = [row(t,'RUNNING') for t in ['08:00','09:00','10:00','11:00','12:00','12:30','13:30']] + [row('14:30','STOPPED'),row('15:30','STOPPED')]
    result = finish(prepare(), rows)
    assert result['scheduledSeconds'] == 27000, result
    assert result['uptimeSeconds'] == 21600 and result['downtimeSeconds'] == 5400, result
    assert result['unknownSeconds'] == 0 and result['availabilityPercent'] == 80, result
    assert finish(prepare(), rows) == result, 'Recalculation must be idempotent.'
check('7.5-hour schedule, six running hours = 80%; retry unchanged', complete)
def missing():
    result = finish(prepare(age=300), [row('08:00','RUNNING')])
    assert result['uptimeSeconds'] == 300 and result['unknownSeconds'] == 26700, result
    assert result['downtimeSeconds'] == 0 and not result['availabilityValid'] and 'availabilityPercent' not in result, result
check('Missing observations remain unknown; no misleading percentage', missing)
def shutdown():
    cal = json.loads(json.dumps(calendar)); cal['revisions'][0]['exceptions']=[{'id':'e1','date':'2026-09-30','reason':'Shutdown','windows':[]}]
    result = finish(prepare(cal), [])
    assert result['scheduledSeconds'] == 0 and result['status'] == 'NO_PLANNED_TIME', result
check('Shutdown excludes planned production', shutdown)
def partial():
    result = finish(prepare(until='2026-09-30T10:00:00+02:00'), [row('08:00','RUNNING'),row('09:00','RUNNING')])
    assert result['scheduledSeconds'] == 7200 and result['availabilityPercent'] == 100, result
check('Current day counts elapsed scheduled time only', partial)
def midnight():
    cal = json.loads(json.dumps(calendar)); cal['revisions'][0]['shifts']=[{'id':'night','name':'Night','days':[2],'start':'22:00','end':'06:00','breaks':[{'start':'01:00','end':'01:30'}]}]
    result = finish(prepare(cal, '2026-09-30T06:00:00+02:00'), [])
    assert result['scheduledSeconds'] == 19800, result
check('Overnight carryover and after-midnight break', midnight)
def dst(date, offset, expected):
    cal = json.loads(json.dumps(calendar)); cal['revisions'][0]['shifts']=[{'id':'dst','name':'DST','days':[7],'start':'00:00','end':'04:00','breaks':[]}]
    result = finish(prepare(cal, date+'T04:00:00'+offset), [])
    assert result['scheduledSeconds'] == expected, result
check('Spring DST uses three elapsed hours', lambda: dst('2026-03-29','+02:00',10800))
check('Autumn DST uses five elapsed hours', lambda: dst('2026-10-25','+01:00',18000))
def pagination():
    until='2026-09-30T08:20:00+02:00'
    start=timestamp('2026-09-30T08:00:00+02:00')
    points=[{'ts':start+i*1000,'value':'RUNNING'} for i in range(1200)]
    first=finish(prepare(until=until),points[:1000])
    assert first['status']=='CATCHING_UP' and not first['availabilityValid'], first
    second=prepare(until=until,previous=first)
    rows=[p for p in points if p['ts']>=int(second['metadata']['fromTs'])]
    result=finish(second,rows)
    assert result['checkpoint']['batches']==2, result
    assert result['uptimeSeconds']==1200 and result['availabilityPercent']==100, result
    third=prepare(until=until,previous=result)
    repeated=finish(third,[p for p in points if p['ts']>=int(third['metadata']['fromTs'])])
    assert repeated['uptimeSeconds']==result['uptimeSeconds'], 'A retry must not double-count frozen durations.'
check('Fixed-size batches resume with replay and no duplicate duration', pagination)
def unknown_state():
    result = finish(prepare(until='2026-09-30T09:00:00+02:00'), [row('08:00','UNRECOGNIZED')])
    assert result['unknownSeconds'] == 3600 and result['downtimeSeconds'] == 0, result
check('Unrecognized state is unknown time, never downtime', unknown_state)
def invalid_history():
    try: finish(prepare(), [row('09:00','RUNNING'),row('08:00','STOPPED')])
    except RuntimeError as error:
        assert 'ascending' in str(error), str(error)
        return
    raise AssertionError('Out-of-order history must fail closed.')
check('Out-of-order history rejected', invalid_history)
def revision_boundary():
    cal = json.loads(json.dumps(calendar))
    cal['revisions'][0]['shifts']=[{'id':'night','name':'Night','days':[2],'start':'22:00','end':'06:00','breaks':[]}]
    cal['revisions'].append({'id':'r2','effectiveFrom':'2026-09-30','timezone':'Europe/Oslo','shifts':[],'exceptions':[]})
    result = finish(prepare(cal, '2026-09-30T06:00:00+02:00'), [])
    assert result['scheduledSeconds'] == 21600 and result['calendarRevision'] == 'r2', result
    cal['revisions'][1]['exceptions']=[{'id':'shutdown','date':'2026-09-30','reason':'Shutdown','windows':[]}]
    result = finish(prepare(cal, '2026-09-30T06:00:00+02:00'), [])
    assert result['scheduledSeconds'] == 0, result
check('Revision boundary preserves overnight tail; whole-day exception overrides it', revision_boundary)
def end_midnight():
    cal = json.loads(json.dumps(calendar)); cal['revisions'][0]['shifts']=[{'id':'full','name':'Full','days':[3],'start':'00:00','end':'24:00','breaks':[]}]
    result = finish(prepare(cal, '2026-09-30T23:00:00+02:00'), [])
    assert result['scheduledSeconds'] == 82800, result
check('24:00 shift end and elapsed-only reporting', end_midnight)
def generator():
    result = execute('generator', {}, {})
    assert result['msgType'] == 'FACTORY_AVAILABILITY_TICK' and result['msg']['runTs'] > 0
    assert result['msg']['maxSampleAgeSeconds'] == 300
check('Generator TBEL emits a timestamped availability tick', generator)

def route_prepare():
    assert execute('route-prepare', {}, {}, 'FACTORY_AVAILABILITY_QUERY') == ['Query']
    assert execute('route-prepare', {}, {}, 'FACTORY_AVAILABILITY_ERROR') == ['Error']
check('Calendar routing returns a list of connection names', route_prepare)
def route_page():
    for msg_type, expected in [('UNEXPECTED','Error'),('FACTORY_AVAILABILITY_ERROR','Error'),('POST_TELEMETRY_REQUEST','Done')]:
        assert execute('route-page', {}, {}, msg_type) == [expected]
check('History routing returns typed error and completion lists', route_page)

def late_replay():
    end='2026-09-30T08:20:00+02:00'
    initial=finish(prepare(until=end),[row('08:00','RUNNING'),row('08:10','RUNNING')])
    prepared=prepare(until=end,previous=initial)
    result=finish(prepared,[row('08:18','STOPPED')])
    assert result['uptimeSeconds']==1080 and result['downtimeSeconds']==120, result
    assert result['availabilityPercent']==90, result
check('Late transition inside replay horizon corrects the open tail',late_replay)
def checkpoint_expiry():
    initial=finish(prepare(until='2026-09-30T09:00:00+02:00',age=300),[row('08:59','RUNNING')])
    next_report=finish(prepare(until='2026-09-30T09:10:00+02:00',age=300,previous=initial),[row('08:59','RUNNING')])
    assert next_report['uptimeSeconds']==300, next_report
    assert next_report['unknownSeconds']==3900, next_report
    carried=finish(prepare(until='2026-09-30T09:20:00+02:00',age=300,previous=next_report),[])
    assert carried['uptimeSeconds']==300 and carried['unknownSeconds']==4500, carried
check('Checkpoint carrier expires without fresh telemetry',checkpoint_expiry)
