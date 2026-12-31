import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseLayout, serializeSharedLayout, sidecarUri, updateSharedLayout } from './layoutStore';
import { Uri } from './testing/vscodeFake';
import type { Layout } from '../shared/types';

vi.mock('vscode', () => import('./testing/vscodeFake'));

const dirs: string[] = [];
afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }); });

describe('shared sidecar concurrent writes', () => {
  it('keeps independent edits from two extension hosts', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'dbml-layout-lock-'));
    dirs.push(dir);
    const dbmlUri = Uri.file(join(dir, 'diagram.dbml')) as never;
    const baseline: Layout = { version: 1, viewport: { x: 0, y: 0, zoom: 1 }, tables: { a: { x: 0, y: 0 }, b: { x: 0, y: 0 } }, groups: {}, edges: {} };
    const baselineText = serializeSharedLayout(baseline);
    writeFileSync(sidecarUri(dbmlUri).fsPath, baselineText);
    const left = { ...baseline, tables: { ...baseline.tables, a: { x: 10, y: 0 } } };
    const right = { ...baseline, tables: { ...baseline.tables, b: { x: 20, y: 0 } } };

    await Promise.all([
      updateSharedLayout(dbmlUri, baselineText, left),
      updateSharedLayout(dbmlUri, baselineText, right),
    ]);

    const result = parseLayout(readFileSync(sidecarUri(dbmlUri).fsPath, 'utf8'));
    expect(result.tables).toEqual({ a: { x: 10, y: 0 }, b: { x: 20, y: 0 } });
  });
});
