import { Filepath, Parser } from '@dbml/core';
import { projectParser, type DbmlProject } from './dbmlProject';
import { outline } from './outline';
import { lex } from './dbmlScan';

export interface Cursor { offset: number; line: number; character: number }
export interface Suggestion { label: string; insert: string; kind: number }

function tools(source: string, cursor: Cursor, project?: DbmlProject) {
  const file = new Filepath(project?.entry ?? '/main.dbml');
  const parser = project ? projectParser(source, project, new Set()) : new Parser();
  if (!project) parser.setDbmlSource(file, source);
  const compiler = parser.DBMLCompiler;
  const services = compiler.initMonacoServices();
  const position = { lineNumber: cursor.line + 1, column: cursor.character + 1 };
  // The compiler's Monaco adapter only needs the active URI and cursor offset.
  type Model = Parameters<typeof services.autocompletionProvider.provideCompletionItems>[0];
  const model = {
    uri: { scheme: 'file', toString: () => file.toUri({ protocol: 'file' }) },
    getOffsetAt: () => cursor.offset,
  } as Model;
  return { compiler, services, model, position, file };
}

export function completions(source: string, cursor: Cursor, project?: DbmlProject): Suggestion[] {
  const { compiler, services, model, position, file } = tools(source, cursor, project);
  const { suggestions } = services.autocompletionProvider.provideCompletionItems(model, position);
  // Monaco kinds: Field, Class, Module, Enum. Other entries include snippets and SQL types.
  const symbols: Suggestion[] = [];
  for (const item of suggestions) {
    if (![3, 5, 8, 15].includes(item.kind) || typeof item.label !== 'string') continue;
    symbols.push({ label: item.label, insert: item.insertText, kind: item.kind });
  }
  if (symbols.length) return symbols;

  // The upstream provider misses the second dot of schema.table.column.
  const prefix = source.slice(0, cursor.offset);
  const match = /(?:Ref\s*(?:\w+\s*)?:|[<>-])\s*((?:"[^"\n]+"|[\w]+)\.(?:"[^"\n]+"|[\w]+))\.\w*$/i.exec(prefix);
  if (!match || ['comment', 'string'].includes(lex(prefix).at(-1)?.kind ?? '')) return [];
  for (const path of compiler.reachableFiles(file)) {
    const text = compiler.getSource(path);
    if (!text) continue;
    const table = outline(text).find((s) => s.kind === 'table' && s.name === match[1]);
    if (table) return table.children.map((c) => ({ label: c.name, insert: c.name, kind: 3 }));
  }
  return [];
}
