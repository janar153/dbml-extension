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

export function registerEditorProviders(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.languages.registerDefinitionProvider(selector, { provideDefinition: definitions }),
    vscode.languages.registerReferenceProvider(selector, { provideReferences: references }),
    vscode.languages.registerCompletionItemProvider(selector, { provideCompletionItems: completions }, '.', '>', '<', '-'),
    vscode.languages.registerDocumentSymbolProvider(selector, { provideDocumentSymbols: documentSymbols }),
  );
}
