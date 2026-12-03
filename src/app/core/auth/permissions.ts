/** Only merged user grants are authorization data; the other API fields are vocabulary. */
export interface NativePermissions {
  genericPermissions?: Record<string, string[]>;
  groupPermissions?: Record<string, { entityType: string; operations: string[] }>;
}
export function permits(
  p: NativePermissions | null,
  resource: string,
  operation: string,
  groups: readonly string[] = [],
): boolean {
  const allows = (ops?: string[]) => !!ops?.some((value) => value === 'ALL' || value === operation);
  if (allows(p?.genericPermissions?.['ALL']) || allows(p?.genericPermissions?.[resource]))
    return true;
  return groups.some((id) => {
    const grant = p?.groupPermissions?.[id];
    return !!grant && grant.entityType === resource && allows(grant.operations);
  });
}
export function permitsAny(
  p: NativePermissions | null,
  resource: string,
  operation: string,
): boolean {
  return permits(p, resource, operation, Object.keys(p?.groupPermissions ?? {}));
}
