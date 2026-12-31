import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { expect, it } from 'vitest';
import { importSqlite } from './sqliteImport';

it('reads only metadata and preserves composite keys without writing to the database', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dbml-sqlite-'));
  try {
    const path = join(dir, 'test.db');
    expect(importSqlite(path).ok).toBe(false);
    expect(readdirSync(dir)).toEqual([]);
    const db = new DatabaseSync(path);
    db.exec(`CREATE TABLE "owner's table"(a INT, b INT, PRIMARY KEY(a,b));
      CREATE TABLE child(id INTEGER PRIMARY KEY, a INT, b INT, label TEXT UNIQUE DEFAULT 'new',
        FOREIGN KEY(a,b) REFERENCES "owner's table");
      INSERT INTO child(label) VALUES ('private row');`);
    db.close();
    const before = readFileSync(path);
    const result = importSqlite(path);
    if (!result.ok) throw Error(result.message);
    expect(result.dbml).not.toContain('private row');
    expect(result.schema.tables).toHaveLength(2);
    expect(result.schema.refs[0]?.source.columns).toEqual(['a', 'b']);
    expect(result.dbml).toContain('[unique]');
    expect(readFileSync(path)).toEqual(before);
    expect(readdirSync(dir)).toEqual(['test.db']);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

it('preserves SQLite AUTOINCREMENT through DBML import', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dbml-sqlite-'));
  try {
    const path = join(dir, 'test.db');
    const db = new DatabaseSync(path);
    db.exec('CREATE TABLE records (id INTEGER PRIMARY KEY AUTOINCREMENT, value TEXT)');
    db.close();
    const result = importSqlite(path);
    if (!result.ok) throw Error(result.message);
    expect(result.schema.tables[0]?.columns.find((column) => column.name === 'id')?.increment).toBe(true);
    expect(result.dbml).toContain('[pk, increment]');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
