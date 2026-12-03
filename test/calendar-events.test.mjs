import test from 'node:test';
import assert from 'node:assert/strict';
import {scheduleEvents,shiftedSchedule} from '../dist/app/factory/model/calendar-events.js';
const shift={id:'night',name:'Night',days:[7],start:'22:00',end:'06:00',breaks:[{start:'01:00',end:'01:30'}]};
const calendar={schemaVersion:1,revisions:[{id:'r1',effectiveFrom:'2026-09-01',timezone:'Europe/Oslo',shifts:[shift],exceptions:[]}]};
test('calendar events preserve overnight bounds and include carryover without duplicate zero-start events',()=>{
 const events=scheduleEvents(calendar,'2026-10-05','2026-10-12','r1');
 const previous=events.find(e=>e.id==='shift:night:2026-10-04');assert.equal(previous.start,'2026-10-04T22:00:00');assert.equal(previous.end,'2026-10-05T06:00:00');
 assert.equal(events.filter(e=>e.id==='shift:night:2026-10-04').length,1);
 assert.equal(events.find(e=>e.id==='break:night:2026-10-04:0').start,'2026-10-05T01:00:00');
});
test('whole-day exceptions clip overnight events and retain exception edit binding',()=>{
 const c=structuredClone(calendar);c.revisions[0].exceptions=[{id:'closed',date:'2026-10-05',reason:'Holiday',windows:[]}];
 const events=scheduleEvents(c,'2026-10-05','2026-10-12','r1');assert.equal(events.find(e=>e.id==='shift:night:2026-10-04').end,'2026-10-05T00:00:00');assert.equal(events.find(e=>e.id==='shift:night:2026-10-04').editable,false);assert.equal(events.find(e=>e.id==='exception:closed').extendedProps.exceptionId,'closed');
});
test('only draft revision is draggable and projection does not mutate saved data',()=>{
 const before=structuredClone(calendar);assert.ok(scheduleEvents(calendar,'2026-10-05','2026-10-12').every(e=>!e.editable));assert.deepEqual(calendar,before);
});
test('dragging shifts uses machine wall time, moves breaks and proposes weekdays without changing source',()=>{
 const moved=shiftedSchedule(shift,'2026-10-04','2026-10-05T23:00:00+02:00','2026-10-06T07:00:00+02:00',true);
 assert.equal(moved.start,'23:00');assert.equal(moved.end,'07:00');assert.deepEqual(moved.days,[1]);assert.deepEqual(moved.breaks,[{start:'02:00',end:'02:30'}]);assert.equal(shift.start,'22:00');
});
test('resizing preserves breaks and full-day midnight ends; excessive selections are rejected',()=>{
 const resized=shiftedSchedule(shift,'2026-10-04','2026-10-04T22:00:00','2026-10-05T08:00:00',false);assert.deepEqual(resized.breaks,shift.breaks);
 assert.equal(shiftedSchedule(shift,'2026-10-04','2026-10-04T00:00:00','2026-10-05T00:00:00',false).end,'24:00');
 assert.throws(()=>shiftedSchedule(shift,'2026-10-04','2026-10-04T22:00:00','2026-10-06T08:00:00',false),/at most 24/);
});
test('editor selected empty schedule never renders older shifts or breaks from the same week', async()=>{
 const {scheduleRevisionEvents}=await import('../dist/app/factory/model/calendar-events.js');
 const c=structuredClone(calendar);
 c.revisions[0].shifts=[{...shift,days:[1,2,3,4,5]}];
 const empty={id:'empty',effectiveFrom:'2026-10-08',timezone:'Europe/Oslo',shifts:[],exceptions:[]};
 c.revisions.push(empty);
 assert.ok(scheduleEvents(c,'2026-10-05','2026-10-12').some(e=>e.extendedProps.shiftId));
 assert.deepEqual(scheduleRevisionEvents(c,empty,'2026-10-05','2026-10-12'),[]);
 const older=scheduleRevisionEvents(c,c.revisions[0],'2026-10-05','2026-10-12');
 assert.ok(older.some(e=>e.extendedProps.shiftId));
 assert.ok(older.every(e=>e.extendedProps.revisionId==='r1'));
});
test('draft editor renders its own shifts, exceptions and breaks without mixing saved periods', async()=>{
 const {scheduleRevisionEvents}=await import('../dist/app/factory/model/calendar-events.js');
 const c=structuredClone(calendar);
 const draft={id:'draft',effectiveFrom:'2026-10-08',timezone:'Europe/Oslo',shifts:[],exceptions:[{id:'replacement',date:'2026-10-09',reason:'Extra production',windows:[{start:'08:00',end:'12:00'}]}]};
 const before=structuredClone(c);
 const events=scheduleRevisionEvents(c,draft,'2026-10-05','2026-10-12','draft');
 assert.equal(events.length,1);
 assert.equal(events[0].extendedProps.exceptionId,'replacement');
 assert.equal(events[0].extendedProps.revisionId,'draft');
 assert.equal(events[0].editable,true);
 assert.deepEqual(c,before);
 draft.exceptions=[{id:'closed',date:'2026-10-09',reason:'Closed',windows:[]}];
 assert.equal(scheduleRevisionEvents(c,draft,'2026-10-05','2026-10-12','draft')[0].extendedProps.revisionId,'draft');
 draft.exceptions=[];
 draft.shifts=[{...shift,days:[5],start:'08:00',end:'16:00',breaks:[{start:'12:00',end:'12:30'}]}];
 const withBreak=scheduleRevisionEvents(c,draft,'2026-10-05','2026-10-12','draft');
 assert.equal(withBreak.length,2);
 assert.ok(withBreak.every(e=>e.extendedProps.revisionId==='draft'));
});
test('weekly pattern repeats across selected weekdays instead of being stopped by older pending empty plans',async()=>{
 const {calendarWithReplacement,calendarDayPreview}=await import('../dist/app/factory/model/production-calendar.js');
 const previous={schemaVersion:1,revisions:[{id:'old',effectiveFrom:'2026-10-01',timezone:'Europe/Oslo',shifts:[{...shift,days:[1],start:'07:00',end:'15:30',breaks:[]}],exceptions:[]}]};
 for(const day of ['08','09','10','11','12']) previous.revisions.push({id:`empty-${day}`,effectiveFrom:`2026-10-${day}`,timezone:'Europe/Oslo',shifts:[],exceptions:[]});
 const weekly={id:'weekly',effectiveFrom:'2026-10-07',timezone:'Europe/Oslo',shifts:[{...shift,name:'Day shift',days:[2,3,4,5,6,7],start:'07:00',end:'16:00',breaks:[]}],exceptions:[]};
 const next=calendarWithReplacement(previous,weekly,new Date('2026-10-07T10:00:00Z'));
 const dates=scheduleEvents(next,'2026-10-07','2026-10-14').filter(e=>e.extendedProps.shiftId && e.start.slice(0,10)>='2026-10-07').map(e=>e.start.slice(0,10));
 assert.deepEqual(dates,['2026-10-07','2026-10-08','2026-10-09','2026-10-10','2026-10-11','2026-10-13']);
 assert.deepEqual(calendarDayPreview(next,'2026-10-12'),[]);
 assert.deepEqual(calendarDayPreview(next,'2026-10-08'),[{start:420,end:960,label:'Day shift'}]);
 assert.deepEqual(next.revisions[0],previous.revisions[0]);
 assert.equal(previous.revisions.length,6);
});

test('day editor seeds only the selected date with breaks and overnight carryover preserved',async()=>{
 const {dayScheduleEntry}=await import('../dist/app/factory/model/calendar-events.js');
 const c={schemaVersion:1,revisions:[{id:'r1',effectiveFrom:'2026-10-01',timezone:'Europe/Oslo',shifts:[{id:'s',name:'Day',days:[1,2,3,4,5],start:'08:00',end:'16:00',breaks:[{start:'12:00',end:'12:30'}]}],exceptions:[]}]};
 const original=structuredClone(c);
 assert.deepEqual(dayScheduleEntry(c,'2026-10-08','draft').windows,[{start:'08:00',end:'12:00'},{start:'12:30',end:'16:00'}]);
 c.revisions[0].shifts=[{...shift,days:[3]}];
 assert.deepEqual(dayScheduleEntry(c,'2026-10-08','night-day').windows,[{start:'00:00',end:'01:00'},{start:'01:30',end:'06:00'}]);
 const entry={id:'holiday',date:'2026-10-08',reason:'Holiday',windows:[]};c.revisions[0].exceptions=[entry];
 const seeded=dayScheduleEntry(c,'2026-10-08','unused');assert.deepEqual(seeded,entry);seeded.reason='Changed';assert.equal(entry.reason,'Holiday');
 assert.equal(original.revisions[0].exceptions.length,0);
});
