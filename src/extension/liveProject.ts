import * as vscode from 'vscode';
import { dirname } from 'node:path';
import type { DbmlProject } from './dbmlProject';

/** Snapshot open modules for the worker. Its existing root and realpath checks still apply. */
export function liveProject(uri: vscode.Uri): DbmlProject | undefined {
  if (uri.scheme !== 'file' || !vscode.workspace.isTrusted) return undefined;
  const entry = uri.fsPath;
  const root = vscode.workspace.getWorkspaceFolder(uri)?.uri.fsPath ?? dirname(entry);
  const buffers = new Map<string, string>();
  for (const doc of vscode.workspace.textDocuments) {
    if (doc.isDirty && doc.uri.scheme === 'file' && doc.uri.fsPath !== entry && /\.dbml$/i.test(doc.uri.fsPath)) {
      buffers.set(doc.uri.fsPath, doc.getText());
    }
  }
  return { entry, root, buffers };
}
