import type { Table } from '../../shared/types';
import { Modal } from '../ui/Modal';

export function SchemaInspector({ table, column, close }: { table: Table; column?: string; close: () => void }) {
  const columns = column === undefined ? table.columns : table.columns.filter(c => c.name === column);
  return (
    <Modal open onClose={close} title={column === undefined ? table.name : table.name + '.' + column}>
      {table.note && <p>{table.note}</p>}
      <h3>Columns</h3>
      {columns.map(c => (
        <section key={c.name}>
          <strong>{c.name}</strong> <code>{c.type}</code>
          {c.pk && ' · Primary key'}{c.unique && ' · Unique'}{c.notNull && ' · Not null'}{c.increment && ' · Increment'}
          {c.default != null && <div>Default: <code>{c.defaultKind === 'string' ? JSON.stringify(c.default) : c.default}</code></div>}
          {c.enumValues && <div>Allowed values: {c.enumValues.join(', ')}</div>}
          {c.checks?.map(check => <div>Check: <code>{check}</code></div>)}
          {c.note && <p>{c.note}</p>}
        </section>
      ))}
      <h3>Table indexes</h3>
      {table.indexes?.length ? table.indexes.map(index => <div><code>{index}</code></div>) : 'None'}
      <h3>Table checks</h3>
      {table.checks?.length ? table.checks.map(check => <div><code>{check}</code></div>) : 'None'}
    </Modal>
  );
}
