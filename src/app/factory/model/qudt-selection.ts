/** Metadata selection only. No engineering-unit conversion. */
export interface QudtKind {
  iri: string;
  label: string;
}
export interface QudtUnit {
  iri: string;
  label: string;
  symbol: string;
  kinds: QudtKind[];
}
export const COMMON_QUDT_UNITS = [
  ['DEG_C', 'Temperature'],
  ['DEG_F', 'Temperature'],
  ['K', 'Temperature'],
  ['PERCENT', 'DimensionlessRatio'],
  ['BAR', 'ForcePerArea'],
  ['KiloPA', 'ForcePerArea'],
  ['PA', 'ForcePerArea'],
  ['PSI', 'ForcePerArea'],
  ['V', 'Voltage'],
  ['A', 'ElectricCurrent'],
  ['KiloW', 'Power'],
  ['KiloW-HR', 'Energy'],
  ['HZ', 'Frequency'],
  ['REV-PER-MIN', 'RotationalFrequency'],
  ['M3-PER-HR', 'VolumeFlowRate'],
  ['M', 'Length'],
  ['MilliM', 'Length'],
  ['SEC', 'Time'],
  ['KiloGM', 'Mass'],
  ['M-PER-SEC2', 'Acceleration'],
] as const;
export function localQudtId(iri: string): string {
  return iri.split('/').at(-1) ?? iri;
}
export function preferredQudtKind(unit: QudtUnit, current?: string): QudtKind | undefined {
  return (
    unit.kinds.find((kind) => kind.iri === current) ??
    unit.kinds.find(
      (kind) =>
        localQudtId(kind.iri) ===
        COMMON_QUDT_UNITS.find(([id]) => id === localQudtId(unit.iri))?.[1],
    ) ??
    unit.kinds[0]
  );
}
export function resolveQudtUnit(units: QudtUnit[], text: string): QudtUnit | undefined {
  const query = text.trim();
  if (!query) return undefined;
  const byId = units.find(
    (unit) =>
      unit.iri === query ||
      localQudtId(unit.iri) === query ||
      `unit:${localQudtId(unit.iri)}` === query,
  );
  if (byId) return byId;
  const aliases: Record<string, string> = { rpm: 'REV-PER-MIN', kWh: 'KiloW-HR' };
  const alias = aliases[query];
  if (alias) return units.find((unit) => localQudtId(unit.iri) === alias);
  const exact = units.filter((unit) => unit.symbol === query);
  if (exact.length === 1) return exact[0];
  const named = units.filter((unit) => unit.label.toLowerCase() === query.toLowerCase());
  return named.length === 1 ? named[0] : undefined;
}

/** Preserve catalogue IDs while making equal labels distinguishable in unit pickers. */
export function qudtKindDisplayLabel(kind: QudtKind, kinds: readonly QudtKind[]): string {
  if (!kinds.some((item) => item.label === kind.label && item.iri !== kind.iri)) return kind.label;
  return localQudtId(kind.iri).replace(/([a-z0-9])([A-Z])/g, '$1 $2');
}
