export type HierarchyType = 'FACTORY' | 'AREA' | 'MACHINE';
export const AREA_PURPOSES = ['Production', 'Warehouse', 'Utilities', 'Other'] as const;
export type AreaPurpose = (typeof AREA_PURPOSES)[number];
export interface HierarchyAsset {
  id: string;
  name: string;
  type: HierarchyType;
  purpose?: AreaPurpose;
}
export interface Containment {
  parent: string;
  child: string;
}
export interface HierarchyNode extends HierarchyAsset {
  children: HierarchyNode[];
}
export interface EquipmentHierarchy {
  assets: HierarchyAsset[];
  links: Containment[];
}

/** Search already-authorized nodes, retaining ancestor context and matching subtrees. */
export function searchLocationTree(
  roots: readonly HierarchyNode[],
  value: string,
): HierarchyNode[] {
  const query = value.trim().toLocaleLowerCase();
  const visit = (nodes: readonly HierarchyNode[]): HierarchyNode[] =>
    nodes.flatMap((node) => {
      if (!query || node.name.toLocaleLowerCase().includes(query))
        return [{ ...node, children: visitAll(node.children) }];
      const children = visit(node.children);
      return children.length ? [{ ...node, children }] : [];
    });
  const visitAll = (nodes: readonly HierarchyNode[]): HierarchyNode[] =>
    nodes.map((node) => ({ ...node, children: visitAll(node.children) }));
  return visit(roots).sort((a, b) => Number(a.type === 'MACHINE') - Number(b.type === 'MACHINE'));
}

/** Project already-authorized containment as optional location filters, without equipment links. */
export function locationFilterTree(roots: readonly HierarchyNode[]): HierarchyNode[] {
  return roots
    .filter((node) => node.type !== 'MACHINE')
    .map((node) => ({
      ...node,
      children: locationFilterTree(node.children),
    }));
}

export function descendants(h: EquipmentHierarchy, id: string): Set<string> {
  const result = new Set<string>();
  const pending = [id];
  while (pending.length) {
    const next = pending.pop()!;
    if (result.has(next)) continue;
    result.add(next);
    for (const link of h.links) if (link.parent === next) pending.push(link.child);
  }
  return result;
}
export function placementIssue(h: EquipmentHierarchy, childId: string, parentId: string): string {
  const child = h.assets.find((a) => a.id === childId);
  const parent = h.assets.find((a) => a.id === parentId);
  if (!child || !parent) return 'The selected equipment or location is unavailable.';
  if (child.type === 'FACTORY') return 'Sites cannot be placed under another location.';
  if (parent.type === 'MACHINE') return 'Choose a site or area.';
  if (descendants(h, childId).has(parentId))
    return 'An area cannot contain itself or its ancestors.';
  return '';
}
export function hierarchyForest(h: EquipmentHierarchy): {
  roots: HierarchyNode[];
  conflicts: string[];
} {
  const conflicts: string[] = [];
  const byId = new Map(h.assets.map((a) => [a.id, a]));
  const parents = new Map<string, string>();
  for (const link of h.links) {
    if (!byId.has(link.parent) || !byId.has(link.child)) continue;
    if (parents.get(link.child) === link.parent) continue;
    if (parents.has(link.child)) {
      conflicts.push(link.child);
      continue;
    }
    if (placementIssue(h, link.child, link.parent)) {
      conflicts.push(link.child);
      continue;
    }
    parents.set(link.child, link.parent);
  }
  const node = (asset: HierarchyAsset): HierarchyNode => ({
    ...asset,
    children: h.assets
      .filter((a) => parents.get(a.id) === asset.id)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(node),
  });
  return {
    roots: h.assets
      .filter((a) => !parents.has(a.id))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(node),
    conflicts: [...new Set(conflicts)],
  };
}

/** Presentation scope over already caller-authorized metadata. Never grants access. */
export function locationMachineIds(h: EquipmentHierarchy, id: string): Set<string> | null {
  if (!id) return null;
  if (!h.assets.some((a) => a.id === id && a.type !== 'MACHINE')) return new Set();
  const members = descendants(h, id);
  return new Set(
    h.assets.filter((a) => a.type === 'MACHINE' && members.has(a.id)).map((a) => a.id),
  );
}

/** Restrict viewer navigation to assigned, native-readable machines and their readable ancestors. */
export function assignedHierarchy(
  h: EquipmentHierarchy,
  allowed: ReadonlySet<string>,
): EquipmentHierarchy {
  const keep = new Set(
    h.assets.filter((a) => a.type === 'MACHINE' && allowed.has(a.id)).map((a) => a.id),
  );
  for (const a of h.assets) {
    if (a.type !== 'MACHINE' && [...descendants(h, a.id)].some((id) => keep.has(id)))
      keep.add(a.id);
  }
  return {
    assets: h.assets.filter((a) => keep.has(a.id)),
    links: h.links.filter((l) => keep.has(l.parent) && keep.has(l.child)),
  };
}

export function samePlacement(expected: readonly string[], actual: readonly string[]): boolean {
  const normalize = (ids: readonly string[]) => [...new Set(ids)].sort();
  return JSON.stringify(normalize(expected)) === JSON.stringify(normalize(actual));
}

export function locationPath(h: EquipmentHierarchy, id: string): string {
  const names: string[] = [],
    seen = new Set<string>();
  while (id && !seen.has(id)) {
    seen.add(id);
    const asset = h.assets.find((a) => a.id === id);
    if (!asset) {
      names.unshift('Unavailable location');
      break;
    }
    names.unshift(asset.name);
    id = h.links.find((l) => l.child === id)?.parent ?? '';
  }
  return names.join(' › ');
}

/** Readable destinations only; existing native move validation still runs at save time. */
export function moveDestinationTree(
  h: EquipmentHierarchy,
  childId: string,
  query = '',
): HierarchyNode[] {
  const blocked = descendants(h, childId);
  const containers = h.assets.filter((a) => a.type !== 'MACHINE' && !blocked.has(a.id));
  const forest = hierarchyForest({ assets: containers, links: h.links }).roots;
  const search = query.trim().toLocaleLowerCase();
  const visit = (nodes: HierarchyNode[]): HierarchyNode[] =>
    nodes.flatMap((node) => {
      const children = visit(node.children);
      return !search ||
        locationPath(h, node.id).toLocaleLowerCase().includes(search) ||
        children.length
        ? [{ ...node, children }]
        : [];
    });
  return visit(forest);
}
