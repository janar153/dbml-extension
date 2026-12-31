import * as vscode from 'vscode';
import { liveProject } from './liveProject';
import { parseRequest } from './parseService';

export function registerDiagnostics(context: vscode.ExtensionContext): void {
  const collection = vscode.languages.createDiagnosticCollection('dbml');
  const pending = new Map<string, NodeJS.Timeout>();
  const scheduleOpenEntries = () => vscode.workspace.textDocuments
    .filter((document) => document.languageId === 'dbml')
    .forEach(schedule);
  const schedule = (doc: vscode.TextDocument) => {
    if (doc.languageId !== 'dbml' || !['file', 'untitled'].includes(doc.uri.scheme)) return;
    const key = doc.uri.toString();
    clearTimeout(pending.get(key));
    const timer = setTimeout(async () => {
      const version = doc.version;
      const issues = await parseRequest({
        op: 'diagnostics', source: doc.getText(), project: liveProject(doc.uri),
      }, 'diagnostics:' + key);
      if (pending.get(key) !== timer || doc.isClosed || version !== doc.version) return;
      pending.delete(key);
      if (!issues) return;
      collection.set(doc.uri, issues.map(({ message, start, end }) => {
        const range = doc.validateRange(new vscode.Range(start.line, start.column, end.line, end.column));
        const diagnostic = new vscode.Diagnostic(range, message, vscode.DiagnosticSeverity.Error);
        diagnostic.source = 'DBML';
        return diagnostic;
      }));
    }, 250);
    pending.set(key, timer);
  };
  context.subscriptions.push(collection,
    vscode.workspace.onDidOpenTextDocument(schedule),
    vscode.workspace.onDidChangeTextDocument(({ document }) => {
      schedule(document);
      scheduleOpenEntries();
    }),
    vscode.workspace.onDidCloseTextDocument(({ uri }) => {
      clearTimeout(pending.get(uri.toString()));
      pending.delete(uri.toString());
      collection.delete(uri);
      scheduleOpenEntries();
    }),
    { dispose() { pending.forEach(clearTimeout); pending.clear(); } },
  );
  vscode.workspace.textDocuments.forEach(schedule);
}
