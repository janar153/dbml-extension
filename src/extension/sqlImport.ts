import { maskSqlLiterals } from './sqlHints';
import { importer } from '@dbml/core';
import type { Schema } from '../shared/types';
import { parseDbml } from './parser';

export type ImportDialect = 'postgres' | 'mysql' | 'mssql';
export type ImportResult =
  | { ok: true; dbml: string; schema: Schema; warnings: string[] }
  | { ok: false; message: string };

// The importer silently skips some statements. Inspect leading keywords for review hints
// only, leaving parsing and dialect-specific quoting to the converter.
function reviewWarnings(sql: string): string[] {
  const masked = maskSqlLiterals(sql);
  const warnings = new Set<string>();
  for (const statement of masked.split(/;|^\s*GO\s*$/im)) {
    const words = statement.trimStart().replace(/\s+/g, ' ').toUpperCase();
    if (!words || /^(CREATE (?:UNIQUE )?(?:TABLE|INDEX|SCHEMA|TYPE)|COMMENT ON)\b/.test(words)) continue;
    const keyword = words.match(/^(?:CREATE\s+|ALTER\s+|DROP\s+)?[A-Z]+/)?.[0];
    if (keyword) warnings.add(keyword);
  }
  return [...warnings];
}

export function importSql(source: string, dialect: ImportDialect): ImportResult {
  try {
    const dbml = importer.import(source, dialect, { includeRecords: false });
    if (!dbml.trim()) return { ok: false, message: 'No tables found. Choose the correct dialect and a schema script containing CREATE TABLE statements.' };
    const result = parseDbml(dbml);
    if (result.error) return { ok: false, message: 'Cannot preview the converted DBML. Check the dialect and simplify the DDL. ' + result.error.message };
    if (!result.schema.tables.length) return { ok: false, message: 'No tables found. Import a script containing CREATE TABLE statements.' };
    return { ok: true, dbml, schema: result.schema, warnings: reviewWarnings(source) };
  } catch (error) {
    const diagnostic = (error as { diags?: { text?: string; location?: { start?: { line?: number } } }[] } | null)?.diags?.[0];
    const line = diagnostic?.location?.start?.line;
    const detail = diagnostic?.text ?? (error instanceof Error ? error.message : 'Unsupported SQL');
    return { ok: false, message: `SQL import failed${line ? ' on line ' + line : ''}. Check the dialect or export schema-only DDL. ${detail.slice(0, 200)}` };
  }
}
