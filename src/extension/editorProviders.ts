import { renameIdentifier, renameToken } from './rename';
import * as vscode from 'vscode';
import type { OutlineEntry } from './outline';
import { liveProject } from './liveProject';
import { parseRequest } from './parseService';

const selector: vscode.DocumentSelector = [{ language: 'dbml', scheme: 'file' }, { language: 'dbml', scheme: 'untitled' }];

async function documentSymbols(doc: vscode.TextDocument): Promise<vscode.DocumentSymbol[]> {
  const version = doc.version;
  const items = await parseRequest({ op: 'outline', source: doc.getText() }, 'outline:' + doc.uri.toString());
  if (!items || doc.version !== version) return [];
  const kinds = { table: vscode.SymbolKind.Class, column: vscode.SymbolKind.Field, enum: vscode.SymbolKind.Enum,
    value: vscode.SymbolKind.EnumMember, tablegroup: vscode.SymbolKind.Namespace };
  const convert = (item: OutlineEntry): vscode.DocumentSymbol => {
    const symbol = new vscode.DocumentSymbol(item.name, '', kinds[item.kind],
      new vscode.Range(doc.positionAt(item.start), doc.positionAt(item.end)),
      new vscode.Range(doc.positionAt(item.nameStart), doc.positionAt(item.nameEnd)));
    symbol.children = item.children.map(convert);
    return symbol;
  };
  return items.map(convert);
}

function cursorAt(doc: vscode.TextDocument, position: vscode.Position) {
  return { offset: doc.offsetAt(position), line: position.line, character: position.character };
}

async function completions(doc: vscode.TextDocument, position: vscode.Position) {
  const version = doc.version;
  const results = await parseRequest({
    op: 'completions', source: doc.getText(), cursor: cursorAt(doc, position), project: liveProject(doc.uri),
  }, 'complete:' + doc.uri.toString());
  if (!results || doc.version !== version) return [];
  const kinds: Record<number, vscode.CompletionItemKind> = {
    3: vscode.CompletionItemKind.Field, 5: vscode.CompletionItemKind.Class,
    8: vscode.CompletionItemKind.Module, 15: vscode.CompletionItemKind.Enum,
  };
  return results.map(({ label, insert, kind }) => {
    const item = new vscode.CompletionItem(label, kinds[kind]);
    item.insertText = insert;
    return item;
  });
}

function locations(doc: vscode.TextDocument, results: import('./languageTools').SymbolLocation[]) {
  return results.map(({ file, start, end }) => new vscode.Location(
    doc.uri.scheme === 'untitled' || file === '/main.dbml' && !vscode.workspace.isTrusted ? doc.uri : vscode.Uri.file(file),
    new vscode.Range(start.line, start.column, end.line, end.column)));
}

async function definitions(doc: vscode.TextDocument, position: vscode.Position) {
  const version = doc.version;
  const results = await parseRequest({
    op: 'definitions', source: doc.getText(), cursor: cursorAt(doc, position), project: liveProject(doc.uri),
  }, 'definitions:' + doc.uri.toString());
  return results && version === doc.version ? locations(doc, results) : [];
}

async function references(doc: vscode.TextDocument, position: vscode.Position, options: vscode.ReferenceContext,
  token: vscode.CancellationToken) {
  const version = doc.version;
  const project = liveProject(doc.uri);
  const folder = project && vscode.workspace.getWorkspaceFolder(doc.uri);
  const files = folder ? (await vscode.workspace.findFiles(
    new vscode.RelativePattern(folder, '**/*.dbml'), undefined, undefined, token,
  )).map((uri) => uri.fsPath) : [];
  if (token.isCancellationRequested || version !== doc.version) return [];
  const results = await parseRequest({
    op: 'references', source: doc.getText(), cursor: cursorAt(doc, position), project,
    files, includeDeclaration: options.includeDeclaration,
  }, 'references:' + doc.uri.toString());
  return results && version === doc.version ? locations(doc, results) : [];
}

async function rename(doc: vscode.TextDocument, position: vscode.Position, name: string, token: vscode.CancellationToken) {
  const replacement = renameIdentifier(name);
  const versions = new Map(vscode.workspace.textDocuments.map(d => [d, d.version]));
  const hits = await references(doc, position, { includeDeclaration: true }, token);
  const edit = new vscode.WorkspaceEdit();
  const snapshots = new Map<vscode.TextDocument, Array<{ start: number; end: number }>>();
  let original: string | undefined;
  for (const hit of hits) {
    const target = await vscode.workspace.openTextDocument(hit.uri);
    if (!versions.has(target)) versions.set(target, target.version);
    const part = renameToken(target.getText(hit.range));
    original ??= part.name;
    if (original !== part.name) throw Error('Cannot safely rename aliased or ambiguous references.');
    const start = target.offsetAt(hit.range.start) + part.offset;
    const end = start + part.name.length;
    const ranges = snapshots.get(target) ?? [];
    if (ranges.some(r => r.start === start)) continue;
    ranges.push({ start, end });
    snapshots.set(target, ranges);
    edit.replace(hit.uri, new vscode.Range(target.positionAt(start), target.positionAt(end)), replacement);
  }
  if (!original) throw Error('Select an unambiguous DBML declaration or reference.');
  const project = liveProject(doc.uri);
  const buffers = new Map(project?.buffers);
  for (const [target, ranges] of snapshots) {
    let source = target.getText();
    const before = await parseRequest({ op: 'parse', source,
      project: project && { ...project, entry: target.uri.fsPath,
        buffers: new Map(project.buffers).set(doc.uri.fsPath, doc.getText()) } }, 'rename:' + target.uri.fsPath);
    if (!before?.schema) throw Error('Resolve DBML errors before renaming.');
    for (const { start, end } of ranges.sort((a, b) => b.start - a.start)) {
      source = source.slice(0, start) + replacement + source.slice(end);
    }
    buffers.set(target.uri.fsPath, source);
  }
  for (const target of snapshots.keys()) {
    const entry = target.uri.fsPath;
    const result = await parseRequest({ op: 'parse', source: buffers.get(entry)!,
      project: project && { ...project, entry, buffers } }, 'rename:' + entry);
    if (!result?.schema) throw Error(result?.error?.message ?? 'Cannot validate rename.');
  }
  if (token.isCancellationRequested || [...versions].some(([d, v]) => d.version !== v && snapshots.has(d))) {
    throw Error('Document changed. Retry rename.');
  }
  return edit;
}

export function registerEditorProviders(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.languages.registerRenameProvider(selector, { provideRenameEdits: rename }),
    vscode.languages.registerDefinitionProvider(selector, { provideDefinition: definitions }),
    vscode.languages.registerReferenceProvider(selector, { provideReferences: references }),
    vscode.languages.registerCompletionItemProvider(selector, { provideCompletionItems: completions }, '.', '>', '<', '-'),
    vscode.languages.registerDocumentSymbolProvider(selector, { provideDocumentSymbols: documentSymbols }),
  );
}
