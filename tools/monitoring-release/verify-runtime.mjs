/** Native script-engine acceptance only. No provisioning, telemetry or journal writes. */
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../', import.meta.url));
if (!process.env.TB_USERNAME || !process.env.TB_PASSWORD || !process.env.TB_PROXY_URL) {
  console.error(
    'BLOCKED: set TB_PROXY_URL, TB_USERNAME and TB_PASSWORD in the process environment. Credentials are never saved.',
  );
  process.exit(2);
}
const scripts = [
  ['Current day', 'tools/availability-rule-chain/test-live.py'],
  ['Finalized days', 'tools/availability-rule-chain/test-daily-live.py'],
  ['Finalized shifts', 'tools/availability-rule-chain/test-shift-live.py'],
  ['Current shift', 'tools/availability-rule-chain/test-current-shift-live.py'],
  ['Downtime boundaries', 'tools/downtime-review/test-live.py'],
];
let failed = false;
for (const [label, path] of scripts) {
  const result = await new Promise((resolve) => {
    const child = spawn('python3', [path], {
      cwd: root,
      env: process.env,
      stdio: ['ignore', 'ignore', 'ignore'],
    });
    const timer = setTimeout(() => child.kill('SIGTERM'), 180000);
    child.on('error', () => {
      clearTimeout(timer);
      resolve(false);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve(code === 0);
    });
  });
  console.log(`${result ? 'PASS' : 'FAIL'}: ${label}`);
  if (!result) failed = true;
}
console.log(
  'These checks do not prove Generator cadence, restart recovery, midnight finalization or notification delivery. Complete the deployment acceptance runbook.',
);
process.exitCode = failed ? 1 : 0;
