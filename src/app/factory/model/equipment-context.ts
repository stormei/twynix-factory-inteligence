/** A small ISA-95-inspired organization profile, not a complete IEC 62264 model. */
export const EQUIPMENT_CONTEXT_FIELDS = [
  'enterprise',
  'site',
  'area',
  'workCenter',
  'workUnit',
] as const;
export type EquipmentContextField = (typeof EQUIPMENT_CONTEXT_FIELDS)[number];
export type EquipmentContext = Partial<Record<EquipmentContextField, string>>;
export interface ExternalEquipmentReference {
  system: string;
  id: string;
  scope: 'equipment' | 'physicalAsset';
}

export function validateEquipmentContext(value: unknown): asserts value is EquipmentContext {
  if (
    !isRecord(value) ||
    Object.keys(value).some(
      (key) => !EQUIPMENT_CONTEXT_FIELDS.includes(key as EquipmentContextField),
    )
  ) {
    throw new Error('Equipment organization contains an unsupported field.');
  }
  for (const field of EQUIPMENT_CONTEXT_FIELDS) {
    if (value[field] !== undefined && !validIdentifier(value[field])) {
      throw new Error(
        'Equipment organization identifiers must contain 1–128 characters without surrounding spaces.',
      );
    }
  }
}

export function validateExternalReferences(
  value: unknown,
): asserts value is ExternalEquipmentReference[] {
  if (!Array.isArray(value) || value.length > 20)
    throw new Error('Add at most 20 external equipment references.');
  const seen = new Set<string>();
  for (const reference of value) {
    if (
      !isRecord(reference) ||
      !validIdentifier(reference['system']) ||
      !validIdentifier(reference['id']) ||
      !['equipment', 'physicalAsset'].includes(String(reference['scope'])) ||
      Object.keys(reference).some((key) => !['system', 'id', 'scope'].includes(key))
    ) {
      throw new Error(
        'Each external reference needs a system, identifier and valid reference type.',
      );
    }
    const key = JSON.stringify([reference['system'], reference['scope'], reference['id']]);
    if (seen.has(key)) throw new Error('External equipment references must be unique.');
    seen.add(key);
  }
}

/** Normalizes editor drafts; blank organization fields are omitted, incomplete references fail. */
export function equipmentMetadataFromDraft(
  context: EquipmentContext,
  references: ExternalEquipmentReference[],
) {
  const equipmentContext = Object.fromEntries(
    EQUIPMENT_CONTEXT_FIELDS.flatMap((field) => {
      const value = context[field]?.trim();
      return value ? [[field, value]] : [];
    }),
  );
  const externalReferences = references.map((reference) => ({
    ...reference,
    system: reference.system.trim(),
    id: reference.id.trim(),
  }));
  validateEquipmentContext(equipmentContext);
  validateExternalReferences(externalReferences);
  return {
    ...(Object.keys(equipmentContext).length ? { equipmentContext } : {}),
    ...(externalReferences.length ? { externalReferences } : {}),
  };
}

/** Reads only grouping metadata from an Entity Data identity value; malformed metadata cannot break realtime. */
export function readEquipmentContext(identity: unknown): EquipmentContext {
  try {
    const parsed = typeof identity === 'string' ? (JSON.parse(identity) as unknown) : identity;
    if (!isRecord(parsed) || parsed['equipmentContext'] === undefined) return {};
    validateEquipmentContext(parsed['equipmentContext']);
    return { ...parsed['equipmentContext'] };
  } catch {
    return {};
  }
}

export const ORGANIZATION_FILTER_FIELDS = ['enterprise', 'site', 'area', 'workCenter'] as const;
export type OrganizationFilter = Partial<
  Record<(typeof ORGANIZATION_FILTER_FIELDS)[number], string>
>;

/** Values contain the full ancestor path so identical names in different plants never merge. */
export function organizationPath(
  context: EquipmentContext | undefined,
  field: EquipmentContextField,
): string {
  if (!context?.[field]) return '';
  return JSON.stringify(
    EQUIPMENT_CONTEXT_FIELDS.slice(0, EQUIPMENT_CONTEXT_FIELDS.indexOf(field) + 1).map(
      (key) => context[key] ?? '',
    ),
  );
}
export function matchesOrganization(
  context: EquipmentContext | undefined,
  filter: OrganizationFilter,
): boolean {
  return ORGANIZATION_FILTER_FIELDS.every(
    (field) => !filter[field] || organizationPath(context, field) === filter[field],
  );
}
export function organizationOptions(
  contexts: readonly (EquipmentContext | undefined)[],
  field: (typeof ORGANIZATION_FILTER_FIELDS)[number],
  filter: OrganizationFilter,
) {
  const ancestorFilter = Object.fromEntries(
    ORGANIZATION_FILTER_FIELDS.slice(0, ORGANIZATION_FILTER_FIELDS.indexOf(field)).map((key) => [
      key,
      filter[key],
    ]),
  );
  const options = new Map<string, string>();
  for (const context of contexts) {
    if (!context?.[field] || !matchesOrganization(context, ancestorFilter)) continue;
    const path = organizationPath(context, field);
    options.set(
      path,
      EQUIPMENT_CONTEXT_FIELDS.slice(0, EQUIPMENT_CONTEXT_FIELDS.indexOf(field) + 1)
        .map((key) => context[key])
        .filter(Boolean)
        .join(' / '),
    );
  }
  return [...options]
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label));
}
function validIdentifier(value: unknown): value is string {
  return (
    typeof value === 'string' && !!value.trim() && value.length <= 128 && value === value.trim()
  );
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
