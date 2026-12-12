import { expect, it } from 'vitest';
import type { Schema } from '../../shared/types';
import { neighborhood, type RelationshipFocus } from './relationshipFocus';

const model: Schema = {
  groups: [],
  tables: ['a', 'b', 'c', 'd'].map((name) => ({ name, tableName: name, schemaName: name === 'b' ? 'sales' : 'public', columns: [] })),
  refs: [{ id: 'ab', source: { table: 'b', columns: [], relation: '*' }, target: { table: 'a', columns: [], relation: '1' } }],
  deps: [{ name: null, edges: [{ id: 'bc', upstream: { table: 'b', columns: [] }, downstream: { table: 'c', columns: [] } }] }],
};
const focus: RelationshipFocus = { table: 'a', schema: '', depth: 1, links: 'both', previous: { x: 0, y: 0, zoom: 1 } };

it('traverses incoming references and outgoing dependencies by hop count', () => {
  expect(neighborhood(model, focus).tables.map((t) => t.name)).toEqual(['a', 'b']);
  expect(neighborhood(model, { ...focus, depth: 2 }).tables.map((t) => t.name)).toEqual(['a', 'b', 'c']);
  expect(model.tables).toHaveLength(4);
});
it('filters before traversing and keeps the root', () => {
  expect(neighborhood(model, { ...focus, depth: 2, schema: 'public' }).tables).toHaveLength(1);
  expect(neighborhood(model, { ...focus, depth: 2, links: 'refs' }).tables).toHaveLength(2);
  expect(neighborhood(model, { ...focus, table: 'b', links: 'deps' }).tables.map((t) => t.name)).toEqual(['b', 'c']);
});
