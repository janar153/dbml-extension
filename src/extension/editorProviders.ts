import * as vscode from 'vscode';
import type { OutlineEntry } from './outline';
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

export function registerEditorProviders(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.languages.registerDocumentSymbolProvider(selector, { provideDocumentSymbols: documentSymbols }),
  );
}
