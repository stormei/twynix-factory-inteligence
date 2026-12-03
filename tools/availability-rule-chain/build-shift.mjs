import { buildAvailabilityChain } from './build.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
export function buildShiftChain(machineId, age = 300) {
  const spec = buildAvailabilityChain(machineId, age);
  spec.ruleChain.name = `Factory shift availability v1 · ${machineId}`;
  spec.ruleChain.additionalInfo.description =
    'Factory shift availability v1: finalized scheduled shifts, bounded integration, calendar exceptions and breaks.';
  const nodes = spec.metadata.nodes;
  nodes[1].configuration.latestTsKeyNames = ['availabilityShiftCheckpoint'];
  nodes[2].configuration.tbelScript = readFileSync(
    new URL('scripts/prepare-shift.tbel', import.meta.url),
    'utf8',
  );
  nodes[3].configuration.tbelScript =
    'if (msgType == "FACTORY_REPORT_WAIT") return ["Wait"];\n' + nodes[3].configuration.tbelScript;
  const original =
    'return {msg:{ts:msg.calculatedAt,values:values},metadata:{},msgType:"POST_TELEMETRY_REQUEST"};';
  if (!nodes[5].configuration.tbelScript.includes(original))
    throw new Error('Review the shared shift integrator.');
  nodes[5].configuration.tbelScript = nodes[5].configuration.tbelScript.replace(
    original,
    `summary.shiftFinalizerVersion = 1;
summary.shiftId = msg.shiftId;
summary.shiftName = msg.shiftName;
summary.comparisonBasis = msg.comparisonBasis;
summary.finalized = status != "CATCHING_UP";
var shiftValues = {availabilityShiftCheckpoint:summary};
if (summary.finalized) {
    var report = JSON.parse(JSON.stringify(summary));
    report.remove("checkpoint");
    report.reportRevision = 1;
    report.finalizedAt = msg.calculatedAt;
    shiftValues.availabilityShiftReport = report;
}
return {msg:{ts:msg.periodEnd-1,values:shiftValues},metadata:{},msgType:"POST_TELEMETRY_REQUEST"};`,
  );
  return spec;
}
if (process.argv[1] === fileURLToPath(import.meta.url))
  writeFileSync(process.argv[3], JSON.stringify(buildShiftChain(process.argv[2]), null, 2) + '\n');
