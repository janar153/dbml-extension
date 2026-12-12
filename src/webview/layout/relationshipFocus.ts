import type { Schema, ViewportLayout } from '../../shared/types';

export interface RelationshipFocus {
  table: string;
  depth: number;
  schema: string;
  links: 'both' | 'refs' | 'deps';
  previous: ViewportLayout;
}

/** Traverse either direction, without treating filtered-out tables as bridges. */
export function neighborhood(model: Schema, focus: RelationshipFocus): Schema {
  const candidates = new Set(model.tables.filter((t) =>
    !focus.schema || t.schemaName === focus.schema || t.name === focus.table).map((t) => t.name));
  const neighbors = new Map<string, Set<string>>();
  function connect(a: string, b: string) {
    if (!candidates.has(a) || !candidates.has(b)) return;
    if (!neighbors.has(a)) neighbors.set(a, new Set());
    if (!neighbors.has(b)) neighbors.set(b, new Set());
    neighbors.get(a)!.add(b);
    neighbors.get(b)!.add(a);
  }
  const refs = focus.links === 'deps' ? [] : model.refs;
  const deps = focus.links === 'refs' ? [] : model.deps ?? [];
  for (const ref of refs) connect(ref.source.table, ref.target.table);
  for (const dep of deps) for (const edge of dep.edges) connect(edge.upstream.table, edge.downstream.table);
  const seen = new Set([focus.table]);
  let frontier = [focus.table];
  for (let hop = 0; hop < focus.depth && frontier.length; hop++) {
    const next: string[] = [];
    for (const table of frontier) for (const name of neighbors.get(table) ?? []) {
      if (seen.has(name)) continue;
      seen.add(name);
      next.push(name);
    }
    frontier = next;
  }
  return {
    tables: model.tables.filter((t) => seen.has(t.name)),
    groups: [],
    refs: refs.filter((r) => seen.has(r.source.table) && seen.has(r.target.table)),
    deps: deps.map((d) => ({ ...d, edges: d.edges.filter((e) =>
      seen.has(e.upstream.table) && seen.has(e.downstream.table)) })).filter((d) => d.edges.length),
  };
}
