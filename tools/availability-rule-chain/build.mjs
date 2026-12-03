import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const script = (name) => readFileSync(new URL(`scripts/${name}.tbel`, import.meta.url), 'utf8');
export function buildAvailabilityChain(machineId, maxSampleAgeSeconds = 300) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(machineId))
    throw new Error('Provide a MACHINE asset UUID.');
  if (
    !Number.isInteger(maxSampleAgeSeconds) ||
    maxSampleAgeSeconds < 1 ||
    maxSampleAgeSeconds > 3600
  )
    throw new Error('State validity must be 1–3600 seconds.');
  const node = (name, type, configuration, x, y = 100, version = 0) => ({
    name,
    type,
    configuration,
    configurationVersion: version,
    debugMode: false,
    additionalInfo: { layoutX: x, layoutY: y },
  });
  const tbel = (name) => ({ scriptLang: 'TBEL', tbelScript: script(name), jsScript: '' });
  const nodes = [
    node(
      'Every minute',
      'org.thingsboard.rule.engine.debug.TbMsgGeneratorNode',
      {
        ...tbel('generator'),
        tbelScript: script('generator').replace(
          'maxSampleAgeSeconds: 300',
          `maxSampleAgeSeconds: ${maxSampleAgeSeconds}`,
        ),
        msgCount: 0,
        periodInSeconds: 60,
        originatorId: machineId,
        originatorType: 'ASSET',
      },
      50,
    ),
    node(
      'Calendar and checkpoint',
      'org.thingsboard.rule.engine.metadata.TbGetAttributesNode',
      {
        serverAttributeNames: ['productionCalendar'],
        clientAttributeNames: [],
        sharedAttributeNames: [],
        latestTsKeyNames: ['availabilitySummary'],
        tellFailureIfAbsent: false,
        fetchTo: 'METADATA',
        getLatestValueWithTs: false,
      },
      310,
      100,
      1,
    ),
    node(
      'Prepare next batch',
      'org.thingsboard.rule.engine.transform.TbTransformMsgNode',
      tbel('prepare'),
      570,
    ),
    node(
      'Calendar valid',
      'org.thingsboard.rule.engine.filter.TbJsSwitchNode',
      tbel('route-prepare'),
      830,
    ),
    node(
      'New state observations',
      'org.thingsboard.rule.engine.metadata.TbGetTelemetryNode',
      {
        latestTsKeyNames: ['machineState'],
        fetchMode: 'ALL',
        useMetadataIntervalPatterns: true,
        startIntervalPattern: '${fromTs}',
        endIntervalPattern: '${toTs}',
        startInterval: 1,
        startIntervalTimeUnit: 'DAYS',
        endInterval: 0,
        endIntervalTimeUnit: 'SECONDS',
        orderBy: 'ASC',
        aggregation: 'NONE',
        limit: 1000,
      },
      50,
      360,
      2,
    ),
    node(
      'Calculate and checkpoint',
      'org.thingsboard.rule.engine.transform.TbTransformMsgNode',
      tbel('integrate'),
      310,
      360,
    ),
    node(
      'Result valid',
      'org.thingsboard.rule.engine.filter.TbJsSwitchNode',
      tbel('route-page'),
      570,
      360,
    ),
    node(
      'Save result and checkpoint',
      'org.thingsboard.rule.engine.telemetry.TbMsgTimeseriesNode',
      { defaultTTL: 0, useServerTs: false, processingSettings: { type: 'ON_EVERY_MESSAGE' } },
      830,
      360,
      1,
    ),
    node(
      'Calculation failure',
      'org.thingsboard.rule.engine.action.TbLogNode',
      {
        scriptLang: 'TBEL',
        tbelScript: 'return "Factory availability: " + JSON.stringify(msg);',
        jsScript: '',
      },
      830,
      600,
    ),
  ];
  const connections = [
    { fromIndex: 0, toIndex: 1, type: 'Success' },
    { fromIndex: 1, toIndex: 2, type: 'Success' },
    { fromIndex: 2, toIndex: 3, type: 'Success' },
    { fromIndex: 3, toIndex: 4, type: 'Query' },
    { fromIndex: 4, toIndex: 5, type: 'Success' },
    { fromIndex: 5, toIndex: 6, type: 'Success' },
    { fromIndex: 6, toIndex: 7, type: 'Done' },
    { fromIndex: 3, toIndex: 8, type: 'Error' },
    { fromIndex: 6, toIndex: 8, type: 'Error' },
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((fromIndex) => ({ fromIndex, toIndex: 8, type: 'Failure' })),
  ];
  return {
    ruleChain: {
      name: `Factory availability v2 · ${machineId}`,
      type: 'CORE',
      root: false,
      debugMode: false,
      additionalInfo: {
        description:
          'Factory availability v2: fixed nine-node Generator flow, one history batch per tick, checkpoint and five-minute replay window.',
      },
    },
    metadata: { firstNodeIndex: 0, nodes, connections, ruleChainConnections: [] },
  };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , machineId, output, age] = process.argv;
  if (!output)
    throw new Error('Usage: node build.mjs MACHINE_UUID OUTPUT.json [MAX_SAMPLE_AGE_SECONDS]');
  writeFileSync(
    output,
    JSON.stringify(buildAvailabilityChain(machineId, age ? Number(age) : 300), null, 2) + '\n',
  );
  console.log(`Generated ${output}`);
}
