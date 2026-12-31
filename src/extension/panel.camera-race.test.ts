import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('vscode', () => import('./testing/vscodeFake'));

// The race needs the shared write held open while the camera arrives; real fs is too fast to hit it.
const gate = vi.hoisted(() => ({ hold: false, started: false, release: (): void => undefined }));
vi.mock('./layoutStore', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./layoutStore')>();
  return {
    ...actual,
    updateSharedLayout: async (...args: Parameters<typeof actual.updateSharedLayout>) => {
      if (gate.hold) {
        gate.started = true;
        await new Promise<void>((resolve) => { gate.release = resolve; });
      }
      return actual.updateSharedLayout(...args);
    },
  };
});

import { fake, Uri, workspace } from './testing/vscodeFake';
import { DiagramPanel } from './panel';
import { readSidecarText, parseLayout } from './layoutStore';
import { readViewState } from './viewStateStore';
import { cleanupDirs, openPanel, persistPayload, settle } from './testing/panelHarness';

beforeEach(() => {
  fake.reset();
  gate.hold = false;
  gate.started = false;
});
afterEach(() => {
  gate.release();
  DiagramPanel.disposeAll();
  cleanupDirs();
});

describe('camera saved while a layout flush is writing the sidecar (spec 03, F26)', () => {
  it('keeps the newer camera instead of the one the flush captured', async () => {
    const h = await openPanel();
    gate.hold = true;
    await h.web.receive(persistPayload(h, { 'public.a': { x: 70, y: 0 }, 'public.b': { x: 400, y: 0 } }));
    await vi.waitFor(() => expect(gate.started).toBe(true));
    await h.web.receive({ type: 'viewport:persist', payload: { x: 123, y: 456, zoom: 2 } });
    await settle(50);
    gate.release();
    await DiagramPanel.settle();
    const context = { globalStorageUri: Uri.file(`${h.dir}/global`) };
    const vs = await readViewState(context as never, h.dbml as never);
    expect(vs?.viewport).toEqual({ x: 123, y: 456, zoom: 2 });
  });

  it('serializes overlapping shared layout writes so the latest positions survive', async () => {
    const h = await openPanel();
    gate.hold = true;
    await h.web.receive(persistPayload(h, { 'public.a': { x: 70, y: 0 }, 'public.b': { x: 400, y: 0 } }));
    await vi.waitFor(() => expect(gate.started).toBe(true));
    gate.hold = false;
    await h.web.receive(persistPayload(h, { 'public.a': { x: 250, y: 120 }, 'public.b': { x: 500, y: 80 } }));
    await settle(250);
    gate.release();
    await DiagramPanel.settle();
    const text = await readSidecarText(h.dbml as never);
    expect(text).not.toBeNull();
    const saved = parseLayout(text!);
    expect(saved.tables['public.a']).toMatchObject({ x: 250, y: 120 });
    expect(saved.tables['public.b']).toMatchObject({ x: 500, y: 80 });
  });

  it('does not overwrite the sidecar when reading it fails with a non-FileNotFound error', async () => {
    const h = await openPanel();
    await h.web.receive(persistPayload(h, { 'public.a': { x: 70, y: 0 }, 'public.b': { x: 400, y: 0 } }));
    await settle(250);
    await DiagramPanel.settle();

    const spy = vi.spyOn(workspace.fs, 'readFile').mockRejectedValueOnce(new Error('EACCES: permission denied'));
    await h.web.receive(persistPayload(h, { 'public.a': { x: 999, y: 999 }, 'public.b': { x: 400, y: 0 } }));
    await settle(250);
    await DiagramPanel.settle();
    spy.mockRestore();

    const text = await readSidecarText(h.dbml as never);
    expect(text).not.toBeNull();
    const saved = parseLayout(text!);
    expect(saved.tables['public.a']).toMatchObject({ x: 70, y: 0 });
  });
});
