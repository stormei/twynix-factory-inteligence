import { buildDailyChain } from '../availability-rule-chain/build-daily.mjs';
import { writeFileSync } from 'node:fs';
const spec = buildDailyChain('00000000-0000-0000-0000-000000000000');
let integrate = spec.metadata.nodes[5].configuration.tbelScript;
function replace(source, before, after) {
  if (!source.includes(before))
    throw new Error('Shared daily calculator changed. Review the downtime extractor.');
  return source.replace(before, after);
}
integrate = replace(
  integrate,
  'if (b > a) result.stateMs[state] += planned(windows,a,b);',
  `if (b > a) {
    result.stateMs[state] += planned(windows,a,b);
    if (state != "RUNNING") { foreach (window : windows) {
        var start = maximum(a,window.start); var end = minimum(b,window.end);
        if (end > start) {
            var last = result.events.size() > 0 ? result.events[result.events.size()-1] : null;
            if (last != null && last.state == state && last.end == start) last.end = end;
            else result.events.add({start:start,end:end,state:state});
            if (result.events.size() > 2000) throw new RuntimeException("Downtime event limit reached.");
        }
    }}
}`,
);
integrate = replace(
  integrate,
  'var ledger = {stateMs: JSON.parse(JSON.stringify(report.checkpoint.stateMs))};',
  'var priorEvents = []; if (report.checkpoint.events != null) priorEvents = JSON.parse(JSON.stringify(report.checkpoint.events)); var ledger = {stateMs: JSON.parse(JSON.stringify(report.checkpoint.stateMs)), events: priorEvents};',
);
integrate = replace(
  integrate,
  'checkpoint.stateMs = frozen.stateMs;',
  'checkpoint.stateMs = frozen.stateMs;\ncheckpoint.events = frozen.events;',
);
integrate = replace(
  integrate,
  'report.remove("checkpoint");',
  'report.downtimeEvents = current.events;\n    report.remove("checkpoint");',
);
const output = {
  schemaVersion: 1,
  prepare: spec.metadata.nodes[2].configuration.tbelScript,
  integrate,
};
writeFileSync(new URL('spec.json', import.meta.url), JSON.stringify(output, null, 2) + '\n');
