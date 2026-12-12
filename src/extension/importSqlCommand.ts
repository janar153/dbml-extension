import * as vscode from 'vscode';
import { basename } from 'node:path';
import { SQL_DIALECTS } from './exporters/sqlDialects';
import { DiagramPanel } from './panel';
import { suggestsMySql } from './sqlHints';
import { parseRequest } from './parseService';

const choices = SQL_DIALECTS.flatMap(([dialect, label]) =>
  dialect === 'postgres' || dialect === 'mysql' || dialect === 'mssql' ? [{ dialect, label }] : []);

export async function importSqlCommand(context: vscode.ExtensionContext, arg?: unknown, format?: unknown): Promise<void> {
  const active = vscode.window.activeTextEditor?.document.uri;
  const uri = arg instanceof vscode.Uri ? arg : active && /\.(sql|ddl)$/i.test(active.path) ? active
    : (await vscode.window.showOpenDialog({
      title: 'Import SQL as DBML', canSelectMany: false, filters: { 'SQL scripts': ['sql', 'ddl'] },
    }))?.[0];
  if (!uri) return;
  try {
    const source = (await vscode.workspace.openTextDocument(uri)).getText();
    const mysql = choices.find((item) => item.dialect === 'mysql')!;
    const suggested = suggestsMySql(source);
    const options = suggested
      ? [{ ...mysql, description: 'Recommended for AUTO_INCREMENT' }, ...choices.filter((item) => item !== mysql)]
      : choices;
    const choice = choices.find((item) => item.dialect === format) ?? await vscode.window.showQuickPick(options, {
      title: 'Import SQL as DBML', placeHolder: 'Choose the source SQL dialect for ' + basename(uri.path),
    });
    if (!choice) return;

    const convert = (dialect: typeof choice.dialect) =>
      parseRequest({ op: 'importSql', source, dialect }, 'importSql:' + uri.toString());
    let result = await convert(choice.dialect);
    if (!result) return;
    // Retry only when the chosen parser rejected the MySQL token itself.
    if (!result.ok && suggested && choice.dialect !== 'mysql' && /\bAUTO_INCREMENT\b/i.test(result.message)) {
      const retry = await convert('mysql');
      if (!retry) return;
      if (!retry.ok) {
        void vscode.window.showErrorMessage(`${choice.label} rejected AUTO_INCREMENT. MySQL / MariaDB also failed. ${retry.message}`);
        return;
      }
      result = retry;
      void vscode.window.showInformationMessage(
        `Imported as MySQL / MariaDB because the script uses AUTO_INCREMENT. To generate ${choice.label} SQL, save the DBML and run Export Schema.`,
      );
    }
    if (!result.ok) {
      void vscode.window.showErrorMessage(result.message);
      return;
    }
    const draft = await vscode.workspace.openTextDocument({ language: 'dbml', content: result.dbml });
    await vscode.window.showTextDocument(draft, { preview: false });
    DiagramPanel.previewImport(context, basename(uri.path), result.schema);
    if (result.warnings.length) {
      void vscode.window.showWarningMessage(`Review the DBML before saving. These statements may be omitted or only partly converted: ${result.warnings.slice(0, 6).join(', ')}. Use schema-only DDL and add missing definitions manually.`);
    }
  } catch (error) {
    void vscode.window.showErrorMessage('Could not import SQL. ' + (error instanceof Error ? error.message : String(error)));
  }
}

export async function importSqliteCommand(context: vscode.ExtensionContext, arg?: unknown): Promise<void> {
  const uri = arg instanceof vscode.Uri ? arg : (await vscode.window.showOpenDialog({
    title: 'Import SQLite Database as DBML', canSelectMany: false,
    filters: { SQLite: ['sqlite', 'sqlite3', 'db', 'db3'], 'All files': ['*'] },
  }))?.[0];
  if (!uri) return;
  if (uri.scheme !== 'file') {
    void vscode.window.showErrorMessage('Select a local SQLite database.');
    return;
  }
  try {
    const result = await parseRequest({ op: 'importSqlite', path: uri.fsPath }, 'sqlite:' + uri.toString());
    if (!result) return;
    if (!result.ok) throw Error(result.message);
    const draft = await vscode.workspace.openTextDocument({ language: 'dbml', content: result.dbml });
    await vscode.window.showTextDocument(draft, { preview: false });
    DiagramPanel.previewImport(context, basename(uri.path), result.schema);
    if (result.warnings.length) void vscode.window.showWarningMessage('Review omitted SQLite metadata: ' + result.warnings.join(', '));
  } catch (error) {
    void vscode.window.showErrorMessage('Could not import SQLite. ' + (error instanceof Error ? error.message : String(error)));
  }
}
