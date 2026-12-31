import { isAbsolute } from 'node:path';
import type { ImportResult } from './sqlImport';
import { parseDbml } from './parser';

interface Field { name: string; type: string; pk: number; notnull: number; dflt_value: string | null; hidden: number }
interface ForeignKey { id: number; seq: number; table: string; from: string; to: string | null }

function identifier(value: string) {
  if (/["\\\r\n]/.test(value)) throw Error('Unsupported SQLite identifier: ' + value);
  return '"' + value + '"';
}

function columns(names: string[]) {
  return '(' + names.map(identifier).join(', ') + ')';
}

/** Only fixed metadata pragmas are executed. Database names are SQL string literals. */
export function importSqlite(path: string): ImportResult {
  try {
    if (!isAbsolute(path)) throw Error('Select a local SQLite database.');
    const sqlite = process.getBuiltinModule?.('node:sqlite') as typeof import('node:sqlite') | undefined;
    if (!sqlite) throw Error('SQLite import requires a VS Code extension host with node:sqlite. Please update VS Code.');
    const db = new sqlite.DatabaseSync(path, { readOnly: true, allowExtension: false });
    try {
      db.exec('PRAGMA trusted_schema = OFF; BEGIN');
      const metadata = <T>(kind: 'table_xinfo' | 'foreign_key_list' | 'index_list' | 'index_info', name: string) =>
        db.prepare("PRAGMA main." + kind + "('" + name.replaceAll("'", "''") + "')").all() as T[];
      const tables = db.prepare('PRAGMA main.table_list').all()
        .filter(row => row.type === 'table' && !String(row.name).startsWith('sqlite_'))
        .map(row => String(row.name)).sort();
      if (!tables.length) throw Error('No ordinary SQLite tables found.');
      const warnings = new Set<string>();
      const lines: string[] = [];
      const refs: string[] = [];
      const ddl = new Map((db.prepare("SELECT name, sql FROM main.sqlite_schema WHERE type = 'table'").all() as { name: string; sql: string | null }[])
        .map(row => [row.name, row.sql ?? ''] as const));
      const fields = new Map(tables.map(name => [name, metadata<Field>('table_xinfo', name)]));
      const primary = (name: string) => fields.get(name)!.filter(f => f.pk).sort((a, b) => a.pk - b.pk).map(f => f.name);
      for (const name of tables) {
        const pk = primary(name);
        lines.push('Table ' + identifier(name) + ' {');
        for (const f of fields.get(name)!) {
          const opts: string[] = [];
          if (f.pk && pk.length === 1) opts.push('pk');
          if (f.pk && pk.length === 1 && /\bAUTOINCREMENT\b/i.test(ddl.get(name) ?? '')) opts.push('increment');
          if (f.notnull) opts.push('not null');
          if (f.hidden) warnings.add('generated expressions');
          if (f.dflt_value !== null) {
            if (/[`\\\r\n]/.test(f.dflt_value)) warnings.add('complex defaults');
            else opts.push('default: `' + f.dflt_value + '`');
          }
          lines.push('  ' + identifier(f.name) + ' ' + identifier(f.type || 'BLOB') +
            (opts.length ? ' [' + opts.join(', ') + ']' : ''));
        }
        const indexes = pk.length > 1 ? [columns(pk) + ' [pk]'] : [];
        for (const index of metadata<{ name: string; origin: string; unique: number; partial: number }>('index_list', name)) {
          if (index.origin === 'pk') continue;
          const keys = metadata<{ name: string | null }>('index_info', index.name);
          if (index.partial || keys.some(k => !k.name)) { warnings.add('partial or expression indexes'); continue; }
          indexes.push(columns(keys.map(k => k.name!)) + (index.unique ? ' [unique]' : ''));
        }
        if (indexes.length) lines.push('  indexes {', ...indexes.map(index => '    ' + index), '  }');
        lines.push('}', '');
        const groups = new Map<number, ForeignKey[]>();
        for (const key of metadata<ForeignKey>('foreign_key_list', name)) {
          const group = groups.get(key.id) ?? [];
          group.push(key);
          groups.set(key.id, group);
        }
        for (const group of groups.values()) {
          group.sort((a, b) => a.seq - b.seq);
          const target = tables.find(t => t.toLowerCase() === group[0]!.table.toLowerCase());
          if (!target) { warnings.add('unresolved foreign keys'); continue; }
          const dest = group.map(k => k.to ?? primary(target)[k.seq]);
          if (dest.some(c => !c)) { warnings.add('unresolved foreign keys'); continue; }
          const endpoint = (table: string, names: string[]) => identifier(table) + '.' +
            (names.length === 1 ? identifier(names[0]!) : columns(names));
          refs.push('Ref: ' + endpoint(name, group.map(k => k.from)) + ' > ' + endpoint(target, dest as string[]));
        }
      }
      const dbml = [...lines, ...refs].join('\n');
      const result = parseDbml(dbml);
      if (!result.schema) throw Error(result.error.message);
      return { ok: true, dbml, schema: result.schema, warnings: [...warnings] };
    } finally { db.close(); }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : String(error) };
  }
}
