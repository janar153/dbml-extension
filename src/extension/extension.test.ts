import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

vi.mock('vscode', () => import('./testing/vscodeFake'));

import { commands, fake, FakeMemento, Uri } from './testing/vscodeFake';
import { activate } from './extension';
import { DiagramPanel } from './panel';

let dir = '';
const context = () => ({ subscriptions: [] as unknown[], extensionUri: Uri.file('/ext'), globalStorageUri: Uri.file(join(dir, 'global')), globalState: new FakeMemento() });

beforeEach(() => {
  fake.reset();
  dir = mkdtempSync(join(tmpdir(), 'dddbml-ext-'));
  writeFileSync(join(dir, 'a.dbml'), 'Table a {\n  id int\n}\n');
  writeFileSync(join(dir, 'b.dbml'), 'Table b {\n  id int\n}\n');
  activate(context() as never);
});
afterEach(() => {
  DiagramPanel.disposeAll();
  rmSync(dir, { recursive: true, force: true });
});

describe('dbml-extension.openDiagram', () => {
  it('opens the file clicked in the explorer, not the active editor (F12)', async () => {
    fake.activeEditorUri = Uri.file(join(dir, 'a.dbml'));
    const clicked = Uri.file(join(dir, 'b.dbml'));
    await commands.executeCommand('dbml-extension.openDiagram', clicked);
    expect(DiagramPanel.get(clicked as never)).toBeDefined();
    expect(DiagramPanel.get(fake.activeEditorUri as never)).toBeUndefined();
  });

  it('opens from the explorer with no editor open (F12)', async () => {
    const clicked = Uri.file(join(dir, 'b.dbml'));
    await commands.executeCommand('dbml-extension.openDiagram', clicked);
    expect(DiagramPanel.get(clicked as never)).toBeDefined();
  });

  it('refuses a read-only git: view of the file instead of opening a bogus diagram (F69)', async () => {
    const path = join(dir, 'a.dbml');
    fake.activeEditorUri = Uri.parse(`git://${path}?${JSON.stringify({ path, ref: 'HEAD' })}`);
    await commands.executeCommand('dbml-extension.openDiagram');
    expect(fake.panels).toHaveLength(0);
    expect(fake.messages.some((m) => m.level === 'error')).toBe(true);
  });
});

describe('dbml-extension.autoArrange', () => {
  it('offers no "place new tables" scope: new tables are placed as soon as they appear (F19b)', async () => {
    const uri = Uri.file(join(dir, 'a.dbml'));
    await commands.executeCommand('dbml-extension.openDiagram', uri);
    await commands.executeCommand('dbml-extension.autoArrange');
    expect(fake.quickPicks).toHaveLength(1);
    expect(fake.quickPicks[0]!.map((i) => i.label)).toEqual(['Re-arrange all', 'Re-arrange selection', 'Order edges only']);
  });
});

describe('code → diagram links (spec 19)', () => {
  it('links each whole Table declaration to dbml-extension.revealInDiagram', async () => {
    writeFileSync(join(dir, 'c.dbml'), '// Table ghost\nTable "auth"."users" {\n  id int\n}\n');
    const doc = await fake.document(Uri.file(join(dir, 'c.dbml')));
    expect(fake.linkProviders).toHaveLength(1);
    const links = await fake.linkProviders[0]!.provider.provideDocumentLinks(doc);
    expect(links).toHaveLength(1);
    const link = links[0]!;
    expect(link.range.start).toMatchObject({ line: 1, character: 0 });
    expect(link.range.end).toMatchObject({ line: 3, character: 1 });
    expect(link.tooltip).toBe('Focus in diagram');
    expect(link.target?.scheme).toBe('command');
    expect(link.target?.path).toBe('dbml-extension.revealInDiagram');
    expect(JSON.parse(link.target!.query)).toEqual([doc.uri.toString(), 'auth.users']);
  });

  it('masks the permanent link underline over each linked block, without unlinking it (#4)', async () => {
    const uri = Uri.file(join(dir, 'a.dbml'));
    const doc = await fake.document(uri);
    fake.visibleEditorUris = [uri];
    const links = await fake.linkProviders[0]!.provider.provideDocumentLinks(doc);
    expect(links).toHaveLength(1);
    expect(fake.decorationsOn(uri)).toEqual([{ options: { textDecoration: 'none' }, ranges: [links[0]!.range] }]);
  });

  it('flashes the Ctrl+clicked block in its editor, then clears it', async () => {
    const uri = Uri.file(join(dir, 'a.dbml'));
    const doc = await fake.document(uri);
    fake.visibleEditorUris = [uri];
    const [link] = await fake.linkProviders[0]!.provider.provideDocumentLinks(doc);
    await commands.executeCommand('dbml-extension.revealInDiagram', uri.toString(), 'public.a');
    const flash = () => fake.decorationsOn(uri).find((d) => 'backgroundColor' in d.options);
    expect(flash()?.ranges).toEqual([link!.range]);
    await vi.waitFor(() => expect(flash()?.ranges).toEqual([]), { timeout: 2000 });
  });

  it('opens the diagram for that file and focuses the table once the webview is ready', async () => {
    const uri = Uri.file(join(dir, 'a.dbml'));
    await commands.executeCommand('dbml-extension.revealInDiagram', uri.toString(), 'public.a');
    const web = fake.panels[0]!;
    expect(web.posted.some((m) => m.type === 'diagram:focusTable')).toBe(false);
    await web.receive({ type: 'ready' });
    await vi.waitFor(() => expect(web.posted.find((m) => m.type === 'diagram:focusTable')?.payload).toEqual({ table: 'public.a' }));
    expect(web.posted.findIndex((m) => m.type === 'schema:update')).toBeLessThan(web.posted.findIndex((m) => m.type === 'diagram:focusTable'));
  });
});

describe('dbml-extension.importSql', () => {
  it('offers only the supported dialects and respects cancellation', async () => {
    writeFileSync(join(dir, 'input.sql'), "-- AUTO_INCREMENT\nCREATE TABLE t (note text DEFAULT 'AUTO_INCREMENT');");
    await commands.executeCommand('dbml-extension.importSql', Uri.file(join(dir, 'input.sql')));
    expect(fake.quickPicks[0]?.map((i) => i.label)).toEqual(['PostgreSQL', 'MySQL / MariaDB', 'SQL Server']);
    expect(fake.shownDocuments).toHaveLength(0);
    expect(fake.panels).toHaveLength(0);
  });

  it.each(['postgres', 'mssql'])('recovers when %s rejects MySQL AUTO_INCREMENT', async (dialect) => {
    const uri = Uri.file(join(dir, 'input.sql'));
    writeFileSync(uri.fsPath, 'CREATE TABLE users (user_id INT PRIMARY KEY AUTO_INCREMENT); -- SERIAL or IDENTITY(1,1)');
    await commands.executeCommand('dbml-extension.importSql', uri);
    expect(fake.quickPicks[0]?.[0]).toMatchObject({ label: 'MySQL / MariaDB', description: 'Recommended for AUTO_INCREMENT' });
    await commands.executeCommand('dbml-extension.importSql', uri, dialect);
    expect(fake.messages.some((m) => m.level === 'error')).toBe(false);
    expect(fake.messages.at(-1)?.text).toContain('Imported as MySQL / MariaDB');
    expect(fake.shownDocuments).toHaveLength(1);
    expect(fake.panels).toHaveLength(1);
    fake.panels[0]!.dispose();
  });

  it('reports invalid SQL when neither parser can import it', async () => {
    const uri = Uri.file(join(dir, 'broken.sql'));
    writeFileSync(uri.fsPath, 'CREATE TABLE users (id INT PRIMARY KEY AUTO_INCREMENT,');
    await commands.executeCommand('dbml-extension.importSql', uri, 'postgres');
    expect(fake.messages.at(-1)).toMatchObject({ level: 'error', text: expect.stringContaining('MySQL / MariaDB also failed') });
    expect(fake.shownDocuments).toHaveLength(0);
    expect(fake.panels).toHaveLength(0);
  });

  it('opens an unsaved draft and hydrates a snapshot without attaching a file panel', async () => {
    const input = join(dir, 'input.sql');
    writeFileSync(input, 'CREATE TABLE draft (id int PRIMARY KEY);');
    await commands.executeCommand('dbml-extension.importSql', Uri.file(input), 'postgres');
    expect(fake.shownDocuments[0]?.doc).toMatchObject({ uri: { scheme: 'untitled' } });
    const panel = fake.panels[0]!;
    expect(panel.webview.html).toContain('data-import-preview');
    await panel.receive({ type: 'ready' });
    expect(panel.posted.find((m) => m.type === 'schema:update')?.payload).toMatchObject({
      schema: { tables: [{ tableName: 'draft' }] }, parseError: null,
    });
    expect(DiagramPanel.get(Uri.file(input) as never)).toBeUndefined();
    panel.dispose();
  });
});
