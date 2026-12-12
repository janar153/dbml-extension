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

export function registerEditorProviders(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.languages.registerCompletionItemProvider(selector, { provideCompletionItems: completions }, '.', '>', '<', '-'),
    vscode.languages.registerDocumentSymbolProvider(selector, { provideDocumentSymbols: documentSymbols }),
  );
}
