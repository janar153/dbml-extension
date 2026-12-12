import { describe, expect, it } from 'vitest';
import { importSql } from './sqlImport';

describe('SQL schema import', () => {
  it.each([
    ['postgres', 'SERIAL'],
    ['mysql', 'INT AUTO_INCREMENT'],
    ['mssql', 'INT IDENTITY(1,1)'],
  ] as const)('round trips %s through DBML and the ERD model', (dialect, id) => {
    const result = importSql(`
      CREATE TABLE parent (id ${id} PRIMARY KEY);
      CREATE TABLE child (
        code varchar(12) NOT NULL UNIQUE,
        parent_id int,
        CONSTRAINT fk FOREIGN KEY (parent_id) REFERENCES parent(id)
      );`, dialect);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.warnings).toEqual([]);
    expect(result.schema.tables).toHaveLength(2);
    expect(result.schema.tables.find((t) => t.tableName === 'parent')?.columns[0]).toMatchObject({ name: 'id', pk: true });
    expect(result.schema.tables.find((t) => t.tableName === 'child')?.columns[0]).toMatchObject({ name: 'code', notNull: true, unique: true });
    expect(result.schema.refs).toHaveLength(1);
    const ref = result.schema.refs[0]!;
    expect([ref.source, ref.target]).toEqual(expect.arrayContaining([
      expect.objectContaining({ table: 'public.parent', columns: ['id'] }),
      expect.objectContaining({ table: 'public.child', columns: ['parent_id'] }),
    ]));
  });

  it('warns about skipped statements and never imports rows', () => {
    const result = importSql(`-- setup
      CREATE TABLE demo (id int PRIMARY KEY);
      INSERT INTO demo VALUES (12345);
      CREATE VIEW v AS SELECT * FROM demo;`, 'postgres');
    expect(result).toMatchObject({ ok: true, warnings: ['INSERT', 'CREATE VIEW'] });
    if (result.ok) expect(result.dbml).not.toContain('12345');
  });

  it('rejects empty scripts, scripts without tables and malformed SQL with recovery advice', () => {
    for (const sql of ['', 'CREATE VIEW v AS SELECT 1;', 'not sql;']) {
      expect(importSql(sql, 'postgres')).toMatchObject({ ok: false, message: expect.stringMatching(/dialect|CREATE TABLE/) });
    }
  });
});
