import { outline } from './outline';
import { completions, definitions, references } from './languageTools';
import type { ParseJob, ParseReply } from './parseClient';
import { dbmlIssues, parseDbml } from './parser';
import { importSqlite } from './sqliteImport';
import { importSql } from './sqlImport';
import { generateSql } from './exporters/generateSql';
import { computeSchemaEdit } from './schemaEdits';
import { findColumnLocation, findTableLine, findTableDeclarationRanges } from './tableLocation';

// Incomplete syntax or removed modules can interrupt an editor query. Keep the shared worker alive.
function editorResults<T>(query: () => T[]): T[] {
  try { return query(); } catch { return []; }
}

/** The worker's dispatcher; also run in-process by the test setup, which has no worker bundle. */
export function runParseJob(job: ParseJob): ParseReply {
  const id = job.id;
  switch (job.op) {
    case 'diagnostics': return { id, op: 'diagnostics', value: dbmlIssues(job.source, job.project) };
    case 'outline': return { id, op: 'outline', value: editorResults(() => outline(job.source)) };
    case 'completions': return { id, op: 'completions', value: editorResults(() => completions(job.source, job.cursor, job.project)) };
    case 'references': return { id, op: 'references', value: editorResults(() =>
      references(job.source, job.cursor, job.project, job.files, job.includeDeclaration)) };
    case 'definitions': return { id, op: 'definitions', value: editorResults(() => definitions(job.source, job.cursor, job.project)) };
    case 'parse': return { id, op: 'parse', value: parseDbml(job.source, job.project) };
    case 'importSqlite': return { id, op: 'importSqlite', value: importSqlite(job.path) };
    case 'importSql': return { id, op: 'importSql', value: importSql(job.source, job.dialect) };
    case 'sql': {
      try {
        return { id, op: 'sql', value: { ok: true, ...generateSql(job.source, job.dialect, job.project) } };
      } catch (err) {
        return { id, op: 'sql', value: { ok: false, message: err instanceof Error ? err.message : String(err) } };
      }
    }
    case 'locate': return { id, op: 'locate', value: findTableLine(job.source, job.table) };
    case 'locateColumn': return { id, op: 'locateColumn', value: findColumnLocation(job.source, job.table, job.column) };
    case 'tableLinks': return { id, op: 'tableLinks', value: findTableDeclarationRanges(job.source) };
    case 'schemaEdit': return { id, op: 'schemaEdit', value: computeSchemaEdit(job.source, job.intent) };
  }
}
