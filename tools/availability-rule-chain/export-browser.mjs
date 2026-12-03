// Export the exact CLI/TBEL specification for configuration-time browser provisioning.
import { writeFileSync } from 'node:fs';
import { buildAvailabilityChain } from './build.mjs';
writeFileSync(
  new URL('../../public/availability-rule-chain-v2.json', import.meta.url),
  JSON.stringify(buildAvailabilityChain('00000000-0000-0000-0000-000000000000'), null, 2) + '\n',
);

import { buildDailyChain } from './build-daily.mjs';
writeFileSync(
  new URL('../../public/availability-daily-v1.json', import.meta.url),
  JSON.stringify(buildDailyChain('00000000-0000-0000-0000-000000000000'), null, 2) + '\n',
);

import { buildShiftChain } from './build-shift.mjs';
writeFileSync(
  new URL('../../public/availability-shift-v1.json', import.meta.url),
  JSON.stringify(buildShiftChain('00000000-0000-0000-0000-000000000000'), null, 2) + '\n',
);
