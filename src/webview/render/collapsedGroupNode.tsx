import { useEffect } from 'preact/hooks';
import { startGroupDrag, type DragBatch } from '../drag/dragController';
import { store } from '../state/store';
import { memo } from 'preact/compat';
import { schedulePersist } from '../persistence';
import { lodForZoom } from './lod';
import type { TableDiffStatus } from '../../shared/types';

interface CollapsedGroupNodeProps {
  batch?: DragBatch;
  name: string;
  tableCount: number;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  note?: string | null;
  diffStatus?: TableDiffStatus;
}

/** Drop this group's hover label. Unmounting under the cursor (drag to move, double-click toggle, culling,
 *  hiding from the panel) fires no mouseleave, so the label would otherwise stay on screen. */
export function clearGroupLabel(name: string): void {
  if (store.getState().tooltip?.title === name) store.getState().setTooltip(null);
}

function CollapsedGroupNodeImpl({ batch, name, tableCount, x, y, w, h, color, diffStatus, note }: CollapsedGroupNodeProps) {
  useEffect(() => () => clearGroupLabel(name), [name]);
  const onDblClick = () => {
    clearGroupLabel(name);
    store.getState().setGroup(name, { collapsed: false });
    schedulePersist();
  };
  // At low zoom (`rect` LOD) the scaled-down name is hard to read — reveal it as a
  // screen-space label on hover (shared tooltip slot ⇒ at most one label visible).
  const onEnter = (e: Event) => {
    const s = store.getState();
    if (lodForZoom(s.viewport.zoom, s.settings.lod) !== 'rect' && !note) return;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    s.setTooltip({ title: name, body: note ?? '', x: r.left, y: r.top });
  };
  const onLeave = () => {
    if (store.getState().tooltip) store.getState().setTooltip(null);
  };
  return (
    <div
      class={`ddd-group-node${diffStatus ? ` is-diff-${diffStatus}` : ''}`}
      data-group-id={name}
      onPointerDown={(e) => startGroupDrag(e, name, e.currentTarget, batch)}
      onDblClick={onDblClick}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      title={note ?? `${name} — ${tableCount} tables (double-click to expand)`}
      style={{
        position: 'absolute',
        transform: `translate(${x}px, ${y}px)`,
        width: `${w}px`,
        height: `${h}px`,
        background: color,
        borderColor: color,
      }}
    >
      <div class="ddd-group-node__name">{name}</div>
      <div class="ddd-group-node__count">{tableCount} tables</div>
    </div>
  );
}

// memo: App re-renders on many store slices; this only re-renders via its own subscriptions.
export const CollapsedGroupNode = memo(CollapsedGroupNodeImpl);
