import { buildAvailabilityChain } from './build.mjs';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
function replace(source, before, after) {
  if (!source.includes(before))
    throw new Error('Shared calculator changed: review daily finalizer.');
  return source.replace(before, after);
}
export function buildDailyChain(machineId, age = 300) {
  const spec = buildAvailabilityChain(machineId, age);
  spec.ruleChain.name = `Factory daily availability v1 · ${machineId}`;
  spec.ruleChain.additionalInfo.description =
    'Factory daily availability v1: finalized local days, shared v2 integration, one bounded batch per tick.';
  const nodes = spec.metadata.nodes;
  nodes[1].configuration.latestTsKeyNames = ['availabilityDailyCheckpoint'];
  nodes[3].configuration.tbelScript =
    'if (msgType == "FACTORY_REPORT_WAIT") return ["Wait"];\n' + nodes[3].configuration.tbelScript;
  let prepare = nodes[2].configuration.tbelScript;
  prepare = replace(
    prepare,
    'var current = revisionOn(calendar, day);',
    `var yesterday = plusDay(day, -1);
var previous = null;
if (metadata.availabilityDailyCheckpoint != null && metadata.availabilityDailyCheckpoint.length() > 0) previous = JSON.parse(metadata.availabilityDailyCheckpoint);
if (previous != null && previous.finalizerVersion == 1) {
    day = previous.finalized == true ? plusDay(previous.periodId, 1) : previous.periodId;
} else day = yesterday;
if (day.compareTo(calendar.revisions[0].effectiveFrom) < 0) day = calendar.revisions[0].effectiveFrom;
if (day.compareTo(yesterday) > 0 || now < boundary(plusDay(day, 1), "00:00", zone) + 300000) return {msg:{},metadata:metadata,msgType:"FACTORY_REPORT_WAIT"};
metadata.availabilitySummary = previous == null ? "" : JSON.stringify(previous);
var current = revisionOn(calendar, day);`,
  );
  prepare = replace(prepare, 'msg.freezeTs = maximum(start, end - grace);', 'msg.freezeTs = end;');
  nodes[2].configuration.tbelScript = prepare;
  let integrate = nodes[5].configuration.tbelScript;
  integrate = replace(
    integrate,
    'return {msg:{ts:msg.calculatedAt,values:values},metadata:{},msgType:"POST_TELEMETRY_REQUEST"};',
    `summary.finalizerVersion = 1;
summary.finalized = status != "CATCHING_UP";
var dailyValues = {availabilityDailyCheckpoint:summary};
if (summary.finalized) {
    var report = JSON.parse(JSON.stringify(summary));
    report.remove("checkpoint");
    report.reportRevision = 1;
    report.finalizedAt = msg.calculatedAt;
    dailyValues.availabilityDailyReport = report;
}
return {msg:{ts:msg.periodEnd-1,values:dailyValues},metadata:{},msgType:"POST_TELEMETRY_REQUEST"};`,
  );
  nodes[5].configuration.tbelScript = integrate;
  return spec;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(process.argv[3], JSON.stringify(buildDailyChain(process.argv[2]), null, 2) + '\n');
}
