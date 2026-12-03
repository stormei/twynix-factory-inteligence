import { MACHINE_STATES, type MachineState, type TelemetryDataType } from './factory-model.js';

export interface MachineStateMapRow {
  rawValue: string;
  state: MachineState | '';
}

export interface MachineStateSource {
  entityId: string;
  entityType: 'ASSET' | 'DEVICE';
  key: string;
  dataType: TelemetryDataType;
}

export interface MachineStateMapping {
  source: MachineStateSource;
  mappings: MachineStateMapRow[];
}

export interface SavedMachineStateMapping {
  dataType: TelemetryDataType;
  mappings: MachineStateMapRow[];
}

export interface RestoredMachineStateCalculation {
  id?: string;
  mapping: MachineStateMapping;
}

export interface MachineStateCalculationSource {
  entityId: string;
  entityType: 'ASSET' | 'DEVICE';
  key: string;
}

export interface MachineStateCalculatedField {
  id?: { id: string; entityType: 'CALCULATED_FIELD' };
  entityId: { id: string; entityType: 'ASSET' };
  type: 'SCRIPT';
  name: 'Factory machine state';
  configuration: {
    type: 'SCRIPT';
    arguments: Record<
      string,
      {
        refEntityId: { id: string; entityType: 'ASSET' | 'DEVICE' };
        refEntityKey: { key: string; type: 'TS_LATEST' };
      }
    >;
    expression: string;
    output: {
      type: 'TIME_SERIES';
      strategy: {
        type: 'IMMEDIATE';
        saveTimeSeries: true;
        saveLatest: true;
        sendWsUpdate: true;
        processCfs: false;
      };
    };
    useLatestTs: true;
  };
}

/** Native field names used by released versions; UI terminology must not hide saved mappings. */
export const MACHINE_STATE_FIELD_NAME = 'Factory machine state' as const;
const MACHINE_STATE_FIELD_NAMES: readonly string[] = [
  MACHINE_STATE_FIELD_NAME,
  'Factory asset state',
];

export function findMachineStateCalculatedField<T extends { name?: string }>(
  fields: readonly T[],
): T | undefined {
  const matches = fields.filter(
    (field) => field.name !== undefined && MACHINE_STATE_FIELD_NAMES.includes(field.name),
  );
  if (matches.length > 1) {
    throw new Error(
      'Multiple Factory state calculations exist for this asset. Review the calculated fields in ThingsBoard before editing; no calculation was selected or changed.',
    );
  }
  return matches[0];
}

const MAP_MARKER = '// factory-machine-state-map:v1 ';

export function validateMachineStateMapping(mapping: MachineStateMapping): string | null {
  if (!mapping.source.entityId || !mapping.source.key) return 'Choose a source and telemetry key.';
  if (!mapping.mappings.length) return 'Add at least one raw value mapping.';

  const seen = new Set<string>();
  for (const row of mapping.mappings) {
    if (!row.rawValue.trim()) return 'Enter a raw value for every mapping.';
    if (!(MACHINE_STATES as readonly string[]).includes(row.state))
      return 'Choose a supported machine state for every mapping.';
    const token = rawToken(row.rawValue, mapping.source.dataType);
    if (token === null) return `“${row.rawValue}” is not a valid ${mapping.source.dataType} value.`;
    const key = `${mapping.source.dataType}:${token}`;
    if (seen.has(key)) return `The raw value “${row.rawValue}” is mapped more than once.`;
    seen.add(key);
  }
  return null;
}

export function buildMachineStateScript(mapping: MachineStateMapping): string {
  const validationError = validateMachineStateMapping(mapping);
  if (validationError) throw new Error(validationError);

  const mappingComment = `${MAP_MARKER}${JSON.stringify({
    dataType: mapping.source.dataType,
    mappings: mapping.mappings,
  })}`;
  // CE 4.3.1.5's Calculated Field UI expects an expression body (like its
  // default `return { ... };` sample). Supplying a `function calculate(...)`
  // declaration makes this version serialize the function prototype itself
  // (`function_prototype:calculate`) instead of executing the mapping.
  return `${mappingComment}\n${buildMachineStateTestExpression(mapping)}`;
}

/**
 * ThingsBoard's /calculatedField/testScript endpoint accepts a TBEL expression
 * body. Its SINGLE_VALUE test arguments are passed directly to the expression
 * (for example, an integer argument is an Integer). CE 4.3.1.5 also expects
 * this expression-body form for the saved Calculated Field.
 */
export function buildMachineStateTestExpression(mapping: MachineStateMapping): string {
  const validationError = validateMachineStateMapping(mapping);
  if (validationError) throw new Error(validationError);

  const cases = mapping.mappings
    .map(
      ({ rawValue, state }) =>
        `if (rawState == ${rawToken(rawValue, mapping.source.dataType)}) {\n` +
        `  return { "machineState": ${JSON.stringify(state)}, "machineActive": ${state === 'RUNNING'} };\n` +
        '}',
    )
    .join('\n');
  return `${cases}\nreturn {};`;
}

export function buildMachineStateCalculatedField(
  machineId: string,
  mapping: MachineStateMapping,
  existingId?: string,
): MachineStateCalculatedField {
  if (!machineId)
    throw new Error('A MACHINE asset is required before creating its state calculation.');
  const script = buildMachineStateScript(mapping);
  return {
    ...(existingId ? { id: { id: existingId, entityType: 'CALCULATED_FIELD' as const } } : {}),
    entityId: { id: machineId, entityType: 'ASSET' },
    type: 'SCRIPT',
    name: MACHINE_STATE_FIELD_NAME,
    configuration: {
      type: 'SCRIPT',
      arguments: {
        rawState: {
          refEntityId: { id: mapping.source.entityId, entityType: mapping.source.entityType },
          refEntityKey: { key: mapping.source.key, type: 'TS_LATEST' },
        },
      },
      expression: script,
      output: {
        type: 'TIME_SERIES',
        strategy: {
          type: 'IMMEDIATE',
          saveTimeSeries: true,
          saveLatest: true,
          sendWsUpdate: true,
          processCfs: false,
        },
      },
      useLatestTs: true,
    },
  };
}

export function parseMachineStateScript(script: unknown): SavedMachineStateMapping | null {
  if (typeof script !== 'string') return null;
  const marker = script.split('\n').find((line) => line.startsWith(MAP_MARKER));
  if (marker) {
    try {
      const parsed: unknown = JSON.parse(marker.slice(MAP_MARKER.length));
      if (
        typeof parsed === 'object' &&
        parsed !== null &&
        Array.isArray((parsed as Record<string, unknown>)['mappings'])
      ) {
        const dataType = (parsed as Record<string, unknown>)['dataType'];
        if (
          dataType === 'boolean' ||
          dataType === 'integer' ||
          dataType === 'number' ||
          dataType === 'string'
        ) {
          const mappings = ((parsed as Record<string, unknown>)['mappings'] as unknown[]).filter(
            isMachineStateMapRow,
          );
          if (mappings.length) return { dataType, mappings };
        }
      }
    } catch {
      // Try the generated TBEL format below for fields predating the marker.
    }
  }

  // Backward compatibility: reconstruct the visual rows from our deterministic
  // generated if/return statements when an older field has no marker comment.
  const rows: MachineStateMapRow[] = [];
  const tokenKinds: TelemetryDataType[] = [];
  const values = new Set<string>();
  const token = '("(?:\\\\.|[^"\\\\])*"|true|false|-?(?:\\d+\\.?\\d*|\\.\\d+)(?:[eE][+-]?\\d+)?)';
  const wrappedBranchPattern = new RegExp(
    `if\\s*\\(\\s*rawState\\s*==\\s*${token}\\s*\\)\\s*\\{\\s*return\\s*\\{\\s*"ts"\\s*:\\s*ctx\\.latestTs\\s*,\\s*"values"\\s*:\\s*\\{\\s*"machineState"\\s*:\\s*"(RUNNING|IDLE|STOPPED|SETUP|FAULT)"\\s*,\\s*"machineActive"\\s*:\\s*(true|false)\\s*\\}\\s*\\}\\s*;?\\s*\\}`,
    'g',
  );
  const directBranchPattern = new RegExp(
    `if\\s*\\(\\s*rawState\\s*==\\s*${token}\\s*\\)\\s*\\{\\s*return\\s*\\{\\s*"machineState"\\s*:\\s*"(RUNNING|IDLE|STOPPED|SETUP|FAULT)"\\s*,\\s*"machineActive"\\s*:\\s*(true|false)\\s*\\}\\s*;?\\s*\\}`,
    'g',
  );
  const matches = [
    ...[...script.matchAll(wrappedBranchPattern)].map((match) => ({
      rawToken: match[1],
      state: match[2],
      active: match[3],
    })),
    ...[...script.matchAll(directBranchPattern)].map((match) => ({
      rawToken: match[1],
      state: match[2],
      active: match[3],
    })),
  ];
  for (const { rawToken, state, active } of matches) {
    if (!rawToken || !state || active !== String(state === 'RUNNING')) return null;
    let rawValue: string;
    try {
      rawValue = rawToken.startsWith('"') ? (JSON.parse(rawToken) as string) : rawToken;
    } catch {
      return null;
    }
    if (typeof rawValue !== 'string') return null;
    if (values.has(rawValue)) return null;
    values.add(rawValue);
    rows.push({ rawValue, state: state as MachineState });
    tokenKinds.push(
      rawToken.startsWith('"')
        ? 'string'
        : rawToken === 'true' || rawToken === 'false'
          ? 'boolean'
          : Number.isInteger(Number(rawToken))
            ? 'integer'
            : 'number',
    );
  }
  if (!rows.length) return null;
  const dataType = tokenKinds[0]!;
  if (
    tokenKinds.some((kind) => kind !== dataType) ||
    rows.some((row) => rawToken(row.rawValue, dataType) === null)
  )
    return null;
  return { dataType, mappings: rows };
}

/** Reads the visual mapping metadata from a ThingsBoard Calculated Field response. */
export function parseMachineStateCalculatedField(
  field: unknown,
): RestoredMachineStateCalculation | null {
  if (!isRecord(field) || !isRecord(field['configuration'])) return null;
  const configuration = field['configuration'];
  // ThingsBoard responses may omit the discriminator from configuration even
  // though the calculated field itself is typed SCRIPT. Accept either shape.
  if (configuration['type'] !== undefined && configuration['type'] !== 'SCRIPT') return null;
  if (field['type'] !== undefined && field['type'] !== 'SCRIPT') return null;
  const source = parseMachineStateCalculatedFieldSource(field);
  const saved = parseMachineStateScript(configuration['expression'] ?? configuration['script']);
  if (!source || !saved) return null;

  const idValue = field['id'];
  const id =
    typeof idValue === 'string'
      ? idValue
      : isRecord(idValue) && typeof idValue['id'] === 'string'
        ? idValue['id']
        : undefined;
  return {
    ...(id ? { id } : {}),
    mapping: {
      source: { ...source, dataType: saved.dataType },
      mappings: saved.mappings,
    },
  };
}

/** Recovers the ThingsBoard source reference even when its expression was not saved. */
export function parseMachineStateCalculatedFieldSource(
  field: unknown,
): MachineStateCalculationSource | null {
  if (!isRecord(field) || !isRecord(field['configuration'])) return null;
  const configuration = field['configuration'];
  if (configuration['type'] !== undefined && configuration['type'] !== 'SCRIPT') return null;
  if (field['type'] !== undefined && field['type'] !== 'SCRIPT') return null;
  const args = configuration['arguments'];
  if (!isRecord(args) || !isRecord(args['rawState'])) return null;
  const argument = args['rawState'];
  if (!isRecord(argument['refEntityId']) || !isRecord(argument['refEntityKey'])) return null;
  const entity = argument['refEntityId'];
  const key = argument['refEntityKey']['key'];
  if (
    typeof entity['id'] !== 'string' ||
    (entity['entityType'] !== 'ASSET' && entity['entityType'] !== 'DEVICE') ||
    typeof key !== 'string' ||
    !key
  )
    return null;
  return { entityId: entity['id'], entityType: entity['entityType'], key };
}

export function machineStateTestValue(
  rawValue: string,
  dataType: TelemetryDataType,
): string | number | boolean {
  const token = rawToken(rawValue, dataType);
  if (token === null) throw new Error(`“${rawValue}” is not a valid ${dataType} value.`);
  if (dataType === 'boolean') return token === 'true';
  if (dataType === 'integer' || dataType === 'number') return Number(token);
  return rawValue;
}

export function machineStateTestOutputMatches(
  output: unknown,
  expected: MachineState | '' | undefined,
): boolean {
  if (!expected) return false;
  let value = output;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value) as unknown;
    } catch {
      return false;
    }
  }
  if (Array.isArray(value)) value = value[0];
  if (typeof value !== 'object' || value === null) return false;

  const record = value as Record<string, unknown>;
  if ('output' in record) return machineStateTestOutputMatches(record['output'], expected);
  const values =
    typeof record['values'] === 'object' && record['values'] !== null
      ? (record['values'] as Record<string, unknown>)
      : record;
  return (
    values['machineState'] === expected && values['machineActive'] === (expected === 'RUNNING')
  );
}

function rawToken(rawValue: string, dataType: TelemetryDataType): string | null {
  if (dataType === 'string') return JSON.stringify(rawValue);
  if (dataType === 'boolean') {
    if (rawValue === 'true' || rawValue === 'false') return rawValue;
    return null;
  }
  if (!rawValue.trim()) return null;
  const number = Number(rawValue);
  if (!Number.isFinite(number) || (dataType === 'integer' && !Number.isInteger(number)))
    return null;
  return String(number);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isMachineStateMapRow(row: unknown): row is MachineStateMapRow {
  return (
    isRecord(row) &&
    typeof row['rawValue'] === 'string' &&
    typeof row['state'] === 'string' &&
    (MACHINE_STATES as readonly string[]).includes(row['state'])
  );
}
