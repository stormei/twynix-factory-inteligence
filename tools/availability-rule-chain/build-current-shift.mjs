import {buildAvailabilityChain} from './build.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
export function buildCurrentShiftChain(id,age=300){
 const spec=buildAvailabilityChain(id,age),nodes=spec.metadata.nodes;
 spec.ruleChain.name=`Factory current shift availability v1 · ${id}`;
 spec.ruleChain.additionalInfo.description='Elapsed current-shift availability: fixed bounded integrator, calendar windows, checkpoint and replay.';
 nodes[1].configuration.latestTsKeyNames=['currentShiftAvailability'];
 let prepare=readFileSync(new URL('scripts/prepare-shift.tbel',import.meta.url),'utf8').replaceAll('availabilityShiftCheckpoint','currentShiftAvailability').replaceAll('shiftFinalizerVersion','currentShiftVersion');
 const start=prepare.indexOf('var first = plusDay(today,-1);'),end=prepare.indexOf('if(selected == null)',start);
 prepare=prepare.slice(0,start)+`var selected = null;
 foreach(origin:[plusDay(today,-1),today]) {
  var revision=revisionOn(calendar,origin);
  if(revision != null) {
  var weekday=new Date(origin+"T00:00:00Z").getUTCDay();if(weekday==0)weekday=7;
  foreach(shift:revision.shifts){
   if(shift.days.contains(weekday)) {
   var start=boundary(origin,shift.start,zone);
   var stopDay=minutes(shift.end)<minutes(shift.start)?plusDay(origin,1):origin;
   var end=boundary(stopDay,shift.end,zone);
   if(start<=now && end>now)selected={origin:origin,start:start,end:now,shiftEnd:end,shift:shift,revision:revision};
   }
  }
  }
 }
 `+prepare.slice(end);
 prepare=prepare.replace('shiftId:selected.shift.id,shiftName:selected.shift.name,','shiftId:selected.shift.id,shiftName:selected.shift.name,shiftEnd:selected.shiftEnd,');
 prepare=prepare.replace('msg.freezeTs = end;','msg.freezeTs = maximum(start, end - grace);');
 prepare=prepare.replace('var planned=0L;var previousEnd=-1L;', 'var planned = 0L; var previousEnd = 0 - 1;');
 nodes[2].configuration.tbelScript=prepare;
 nodes[3].configuration.tbelScript='if(msgType == "FACTORY_REPORT_WAIT") return ["Wait"];\n'+nodes[3].configuration.tbelScript;
 const original='return {msg:{ts:msg.calculatedAt,values:values},metadata:{},msgType:"POST_TELEMETRY_REQUEST"};';
 if(!nodes[5].configuration.tbelScript.includes(original))throw new Error('Review shared integrator.');
 nodes[5].configuration.tbelScript=nodes[5].configuration.tbelScript.replace(original,`summary.currentShiftVersion = 1;
 summary.shiftId=msg.shiftId; summary.shiftName=msg.shiftName; summary.shiftEnd=msg.shiftEnd;
 var shiftValues={currentShiftAvailability:summary,currentShiftScheduledSeconds:summary.scheduledSeconds,currentShiftUptimeSeconds:summary.uptimeSeconds,currentShiftDowntimeSeconds:summary.downtimeSeconds,currentShiftUnknownSeconds:summary.unknownSeconds,currentShiftAvailabilityValid:summary.availabilityValid};
 if(summary.availabilityValid)shiftValues.currentShiftAvailabilityPercent=summary.availabilityPercent;
 return {msg:{ts:msg.calculatedAt,values:shiftValues},metadata:{},msgType:"POST_TELEMETRY_REQUEST"};`);
 return spec;
}
if(process.argv[1]===fileURLToPath(import.meta.url))writeFileSync(process.argv[3],JSON.stringify(buildCurrentShiftChain(process.argv[2]),null,2)+'\n');
