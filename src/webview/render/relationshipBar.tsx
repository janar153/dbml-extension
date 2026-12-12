import { useMemo } from 'preact/hooks';
import type { Schema } from '../../shared/types';
import type { RelationshipFocus } from '../layout/relationshipFocus';
import { store } from '../state/store';
import { Button } from '../ui/Button';

export function RelationshipBar({ model, focus }: { model: Schema; focus: RelationshipFocus }) {
  const schemas = useMemo(() => [...new Set(model.tables.map((t) => t.schemaName))].sort(), [model]);
  const update = (patch: Partial<RelationshipFocus>) => store.getState().setRelationshipFocus({ ...focus, ...patch });
  return (
    <div class="ddd-relationship-bar" role="group" aria-label="Relationship focus">
      <strong title={focus.table}>{focus.table}</strong>
      <label>Hops <select value={focus.depth} onChange={(e) => update({ depth: Number(e.currentTarget.value) })}>
        {Array.from({ length: Math.min(10, Math.max(1, model.tables.length - 1)) }, (_, i) =>
          <option key={i} value={i + 1}>{i + 1}</option>)}
      </select></label>
      <select aria-label="Schema" value={focus.schema} onChange={(e) => update({ schema: e.currentTarget.value })}>
        <option value="">All schemas</option>
        {schemas.map((name) => <option key={name} value={name}>{name}</option>)}
      </select>
      <select aria-label="Links" value={focus.links} onChange={(e) => update({ links: e.currentTarget.value as RelationshipFocus['links'] })}>
        <option value="both">All links</option>
        <option value="refs">Relationships</option>
        <option value="deps">Dependencies</option>
      </select>
      <Button onClick={() => store.getState().setRelationshipFocus(null)}>Exit focus</Button>
    </div>
  );
}
