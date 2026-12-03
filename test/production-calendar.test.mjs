import test from 'node:test';
import assert from 'node:assert/strict';
import {parseProductionCalendar,calendarDayPreview,localCalendarDate} from '../dist/app/factory/model/production-calendar.js';
const shift=(extra={})=>({id:'day',name:'Day',days:[1,2,3,4,5],start:'08:00',end:'16:00',breaks:[{start:'12:00',end:'12:30'}],...extra});
const calendar=(extra={})=>({schemaVersion:1,revisions:[{id:'r1',effectiveFrom:'2026-09-01',timezone:'Europe/Oslo',shifts:[shift()],exceptions:[],...extra}]});
test('calendar JSON round trip preserves revisions and does not mutate configuration',()=>{
 const input=calendar();const parsed=parseProductionCalendar(input);assert.deepEqual(parsed,input);assert.notEqual(parsed,input);assert.deepEqual(parseProductionCalendar(JSON.parse(JSON.stringify(parsed))),input);assert.equal(parseProductionCalendar(undefined),undefined);
});
test('weekly preview excludes breaks and weekends',()=>{
 const c=calendar();assert.deepEqual(calendarDayPreview(c,'2026-09-30'),[{start:480,end:720,label:'Day'},{start:750,end:960,label:'Day'}]);assert.deepEqual(calendarDayPreview(c,'2026-10-03'),[]);assert.deepEqual(calendarDayPreview(c,'2026-08-31'),[]);
});
test('overnight shifts and breaks carry across local dates and the week boundary',()=>{
 const c=calendar({shifts:[shift({days:[7],start:'22:00',end:'06:00',breaks:[{start:'01:00',end:'01:30'}]})]});parseProductionCalendar(c);
 assert.deepEqual(calendarDayPreview(c,'2026-10-04'),[{start:1320,end:1440,label:'Day'}]);assert.deepEqual(calendarDayPreview(c,'2026-10-05'),[{start:0,end:60,label:'Day'},{start:90,end:360,label:'Day'}]);
});
test('whole-day shutdown suppresses overnight carryover; replacement windows replace weekly shifts',()=>{
 const c=calendar({shifts:[shift({days:[2],start:'22:00',end:'06:00',breaks:[]})],exceptions:[{id:'closed',date:'2026-09-30',reason:'Holiday',windows:[]}]});parseProductionCalendar(c);assert.deepEqual(calendarDayPreview(c,'2026-09-30'),[]);
 c.revisions[0].exceptions[0].windows=[{start:'10:00',end:'14:00'}];assert.deepEqual(calendarDayPreview(c,'2026-09-30'),[{start:600,end:840,label:'Holiday'}]);
});
test('effective revisions preserve previous dates and apply new schedules from their start date',()=>{
 const c=calendar();c.revisions.push({...structuredClone(c.revisions[0]),id:'r2',effectiveFrom:'2026-10-01',shifts:[shift({start:'09:00',end:'17:00',breaks:[]})]});parseProductionCalendar(c);assert.equal(calendarDayPreview(c,'2026-09-30')[0].start,480);assert.equal(calendarDayPreview(c,'2026-10-01')[0].start,540);
});
test('rejects invalid timezone, dates, overlapping shifts and invalid breaks',()=>{
 for(const changes of [{timezone:'Not/AZone'},{effectiveFrom:'2026-02-30'},{shifts:[shift(),shift({id:'other',start:'15:00',end:'18:00',breaks:[]})]},{shifts:[shift({start:'08:00',end:'08:00'})]},{shifts:[shift({breaks:[{start:'07:00',end:'09:00'}]})]},{shifts:[shift({breaks:[{start:'12:00',end:'13:00'},{start:'12:30',end:'13:30'}]})]},{shifts:[shift({days:[7],start:'22:00',end:'06:00',breaks:[]}),shift({id:'mon',days:[1],start:'05:00',end:'08:00',breaks:[]})]}])assert.throws(()=>parseProductionCalendar(calendar(changes)));
});
test('rejects duplicate exception dates, windows crossing midnight and invalid revision order',()=>{
 const e={id:'e1',date:'2026-09-30',reason:'Extra shift',windows:[{start:'10:00',end:'12:00'}]};assert.throws(()=>parseProductionCalendar(calendar({exceptions:[e,{...e,id:'e2'}]})));assert.throws(()=>parseProductionCalendar(calendar({exceptions:[{...e,windows:[{start:'22:00',end:'06:00'}]}]})));
 const c=calendar();c.revisions.push({...c.revisions[0],id:'r2'});assert.throws(()=>parseProductionCalendar(c));
});
test('uses machine-local dates on both daylight-saving transitions without converting preview to runtime duration',()=>{
 assert.equal(localCalendarDate('Europe/Oslo',new Date('2026-03-28T23:30:00Z')),'2026-03-29');assert.equal(localCalendarDate('Europe/Oslo',new Date('2026-10-24T22:30:00Z')),'2026-10-25');
 const c=calendar({effectiveFrom:'2026-01-01',shifts:[shift({days:[7],start:'00:00',end:'04:00',breaks:[]})]});assert.deepEqual(calendarDayPreview(c,'2026-03-29'),[{start:0,end:240,label:'Day'}]);assert.deepEqual(calendarDayPreview(c,'2026-10-25'),[{start:0,end:240,label:'Day'}]);
});
test('only appends new revisions; saved calendar definitions cannot be rewritten',async()=>{
 const {validateCalendarAppend}=await import('../dist/app/factory/model/production-calendar.js');
 const first=calendar();validateCalendarAppend(undefined,first);
 const next=structuredClone(first);next.revisions.push({...structuredClone(first.revisions[0]),id:'next',effectiveFrom:'2099-01-01'});validateCalendarAppend(first,next);
 const rewritten=structuredClone(next);rewritten.revisions[0].shifts[0].start='09:00';assert.throws(()=>validateCalendarAppend(first,rewritten),/without modifying/);
 assert.throws(()=>validateCalendarAppend(first,first),/new calendar revision/);
});
test('Factory model loads JSON calendar attributes while remaining compatible with older machines',async()=>{
 const {parseFactoryModel}=await import('../dist/app/factory/model/factory-model-validator.js');
 const model={schemaVersion:1,identity:{},telemetry:[],capabilities:{},presentation:{dashboards:[]}};
 assert.equal(parseFactoryModel(model).productionCalendar,undefined);
 assert.deepEqual(parseFactoryModel({...model,productionCalendar:JSON.stringify(calendar())}).productionCalendar,calendar());
});
test('removing a schedule preserves saved history and suppresses overnight carryover', async () => {
 const {calendarWithoutSchedule,validateCalendarAppend}=await import('../dist/app/factory/model/production-calendar.js');
 const previous=calendar({shifts:[shift({days:[7],start:'22:00',end:'06:00',breaks:[]})]});
 const before=structuredClone(previous);
 const removed=calendarWithoutSchedule(previous,'2099-01-05','removed');
 assert.deepEqual(previous,before);
 assert.deepEqual(removed.revisions[0],previous.revisions[0]);
 validateCalendarAppend(previous,removed);
 assert.deepEqual(calendarDayPreview(removed,'2026-10-04'),calendarDayPreview(previous,'2026-10-04'));
 assert.deepEqual(calendarDayPreview(removed,'2099-01-05'),[]);
 assert.deepEqual(calendarDayPreview(removed,'2099-01-06'),[]);
 assert.deepEqual(removed.revisions.at(-1).shifts,[]);
 assert.throws(()=>calendarWithoutSchedule(previous,'2026-01-01','past'));
});
test('replacement can start today despite later empty revisions and preserves earlier schedules',async()=>{
 const {calendarWithReplacement,validateCalendarReplacement}=await import('../dist/app/factory/model/production-calendar.js');
 const now=new Date('2026-10-07T10:00:00Z');
 const previous=calendar();
 previous.revisions.push({id:'future',effectiveFrom:'2026-10-13',timezone:'Europe/Oslo',shifts:[],exceptions:[]});
 const before=structuredClone(previous);
 const revision={id:'replacement',effectiveFrom:'2026-10-07',timezone:'Europe/Oslo',shifts:[shift()],exceptions:[]};
 const next=calendarWithReplacement(previous,revision,now);
 assert.equal(next.revisions.length,2);
 assert.deepEqual(next.revisions[0],previous.revisions[0]);
 assert.equal(next.revisions[1].id,'replacement');
 assert.deepEqual(previous,before);
 validateCalendarReplacement(previous,next,now);
 assert.throws(()=>calendarWithReplacement(previous,{...revision,effectiveFrom:'2026-10-06'},now),/today/);
 const rewritten=structuredClone(next);rewritten.revisions[0].shifts[0].start='09:00';
 assert.throws(()=>validateCalendarReplacement(previous,rewritten,now),/unchanged/);
});
test('replacement keeps earlier pending plans and rejects reused IDs or timezone changes',async()=>{
 const {calendarWithReplacement}=await import('../dist/app/factory/model/production-calendar.js');
 const now=new Date('2026-10-07T10:00:00Z');
 const previous=calendar();
 previous.revisions.push({...structuredClone(previous.revisions[0]),id:'first-future',effectiveFrom:'2026-10-08'});
 previous.revisions.push({...structuredClone(previous.revisions[0]),id:'later-future',effectiveFrom:'2026-10-13'});
 const revision={...structuredClone(previous.revisions[0]),id:'replacement',effectiveFrom:'2026-10-10'};
 const next=calendarWithReplacement(previous,revision,now);
 assert.deepEqual(next.revisions.slice(0,2),previous.revisions.slice(0,2));
 assert.equal(next.revisions.at(-1).effectiveFrom,'2026-10-10');
 assert.throws(()=>calendarWithReplacement(previous,{...revision,id:'later-future'},now),/new revision ID/);
 assert.throws(()=>calendarWithReplacement(previous,{...revision,timezone:'UTC'},now),/timezone/);
});
test('direct calendar edit inserts a dated plan without removing later pending schedules',async()=>{
 const {calendarWithPlanEdit,validateCalendarChange}=await import('../dist/app/factory/model/production-calendar.js');
 const previous=calendar();
 previous.revisions.push({...structuredClone(previous.revisions[0]),id:'later',effectiveFrom:'2099-01-13'});
 const changed={...structuredClone(previous.revisions[0]),id:'direct',effectiveFrom:'2099-01-08',shifts:[]};
 const next=calendarWithPlanEdit(previous,changed);
 assert.deepEqual(next.revisions[0],previous.revisions[0]);
 assert.deepEqual(next.revisions.at(-1),previous.revisions.at(-1));
 assert.equal(next.revisions[1].id,'direct');
 validateCalendarChange(previous,next,new Date('2026-10-07T10:00:00Z'));
 const corrupted=structuredClone(next);corrupted.revisions[0].shifts[0].start='09:00';
 assert.throws(()=>validateCalendarChange(previous,corrupted,new Date('2026-10-07T10:00:00Z')));
});
test('direct edit replaces only a matching pending boundary and keeps following plans',async()=>{
 const {calendarWithPlanEdit}=await import('../dist/app/factory/model/production-calendar.js');
 const previous=calendar();
 previous.revisions.push({...structuredClone(previous.revisions[0]),id:'future',effectiveFrom:'2099-01-08'});
 previous.revisions.push({...structuredClone(previous.revisions[0]),id:'later',effectiveFrom:'2099-01-13'});
 const changed={...structuredClone(previous.revisions[1]),id:'replacement',shifts:[]};
 const next=calendarWithPlanEdit(previous,changed);
 assert.equal(next.revisions.length,3);
 assert.equal(next.revisions[1].id,'replacement');
 assert.deepEqual(next.revisions[2],previous.revisions[2]);
});

test('holiday range overrides all selected days across pending plans, preserving history and shifts', async () => {
 const {calendarWithHoliday,validateCalendarChange}=await import('../dist/app/factory/model/production-calendar.js');
 const old={schemaVersion:1,revisions:[
  {id:'old',effectiveFrom:'2026-10-01',timezone:'Europe/Oslo',shifts:[{id:'s',name:'Night',days:[1,2,3,4,5,6,7],start:'22:00',end:'06:00',breaks:[]}],exceptions:[]},
  {id:'future',effectiveFrom:'2026-10-10',timezone:'Europe/Oslo',shifts:[{id:'day',name:'Day',days:[1,2,3,4,5,6,7],start:'08:00',end:'16:00',breaks:[]}],exceptions:[{id:'custom',date:'2026-10-11',reason:'Extra',windows:[{start:'10:00',end:'12:00'}]}]}
 ]};
 const before=structuredClone(old);let n=0;
 const next=calendarWithHoliday(old,'2026-10-08','2026-10-12','Autumn holiday',()=>`new-${++n}`,new Date('2026-10-07T10:00:00Z'));
 assert.deepEqual(old,before);assert.deepEqual(next.revisions[0],old.revisions[0]);
 for(const day of ['08','09','10','11','12']) assert.deepEqual(calendarDayPreview(next,`2026-10-${day}`),[]);
 assert.ok(calendarDayPreview(next,'2026-10-13').length);
 assert.deepEqual(next.revisions.at(-1).shifts,old.revisions.at(-1).shifts);
 assert.equal(next.revisions.at(-1).exceptions.find(e=>e.date==='2026-10-11').id,'custom');
 validateCalendarChange(old,next,new Date('2026-10-07T10:00:00Z'));
 const tampered=structuredClone(next);tampered.revisions.at(-1).shifts=[];
 assert.throws(()=>validateCalendarChange(old,tampered,new Date('2026-10-07T10:00:00Z')));
});
test('holiday dates are inclusive and reject past, reversed, invalid and oversized ranges', async()=>{
 const {calendarWithHoliday}=await import('../dist/app/factory/model/production-calendar.js');
 const c={schemaVersion:1,revisions:[{id:'old',effectiveFrom:'2026-10-01',timezone:'Europe/Oslo',shifts:[],exceptions:[]}]};
 const now=new Date('2026-10-07T10:00:00Z');let n=0;const make=(a,b,name='Holiday')=>calendarWithHoliday(c,a,b,name,()=>`id-${++n}`,now);
 assert.equal(make('2026-10-07','2026-10-07').revisions.at(-1).exceptions.length,1);
 assert.throws(()=>make('2026-10-06','2026-10-08'),/read-only/);
 assert.throws(()=>make('2026-10-10','2026-10-08'),/valid/);
 assert.throws(()=>make('2026-02-30','2026-10-08'),/valid/);
 assert.throws(()=>make('2026-10-07','2027-10-07'),/100 days/);
 assert.throws(()=>make('2026-10-07','2026-10-08',' '),/name/);
 const crowded=structuredClone(c);
 for(let i=0;i<100;i++) crowded.revisions[0].exceptions.push({id:`e${i}`,date:new Date(Date.UTC(2027,0,1+i,12)).toISOString().slice(0,10),reason:'Closed',windows:[]});
 assert.throws(()=>calendarWithHoliday(crowded,'2026-10-07','2026-10-07','Holiday',()=>`id-${++n}`,now),/100 exceptions/);
});
