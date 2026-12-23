/**
 * Toggleable viewport and node-geometry inspector (`DevTools`).
 *
 * Displays live viewport coordinates, a table of node bounds and parents, and
 * a `Copy Positions` action that emits `"pinned": true` JSON (falling back to
 * a selectable `<textarea>` when clipboard access is blocked on `file://`).
 */
import { useState } from 'react';
import { useNodes, useViewport } from '@xyflow/react';
import type { AppNode } from '../010-nodes/BaseCardNode';

/**
 * Renders the inspector panel. Must sit inside a React Flow provider.
 *
 * @param props.onClose - Hides the panel.
 */
export function DevTools({ onClose }: { onClose: () => void }) {
  const viewport = useViewport();
  const nodes = useNodes<AppNode>();
  const [copiedJson, setCopiedJson] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<string>('');

  const buildPinnedJson = () => {
    const entries = nodes.map((n) => ({
      id: n.id,
      parentId: n.parentId,
      position: { x: Math.round(n.position.x), y: Math.round(n.position.y) },
      pinned: true,
    }));
    return JSON.stringify(entries, null, 2);
  };

  const handleCopy = async () => {
    const json = buildPinnedJson();
    try {
      await navigator.clipboard.writeText(json);
      setCopyStatus('Copied pinned positions JSON.');
      setCopiedJson(null);
    } catch {
      // Clipboard API can fail on file:// origins; expose selectable text instead.
      setCopiedJson(json);
      setCopyStatus('Select and copy the JSON below.');
    }
  };

  return (
    <aside
      aria-label="DevTools panel"
      className="absolute bottom-3 right-3 z-30 flex max-h-[60vh] w-[420px] flex-col overflow-hidden rounded-lg border border-slate-300 bg-white/95 shadow-lg backdrop-blur-xs dark:border-slate-700 dark:bg-slate-900/95"
    >
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-100 px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] font-bold text-slate-800 dark:text-slate-100">DevTools</span>
          <span className="font-mono text-[10px] text-slate-600 dark:text-slate-400">
            x:{Math.round(viewport.x)} y:{Math.round(viewport.y)} z:{viewport.zoom.toFixed(2)}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopy}
            className="rounded border border-slate-300 bg-white px-2 py-0.5 font-mono text-[10px] font-medium text-slate-700 hover:bg-slate-900 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:hover:bg-slate-100 dark:hover:text-slate-900"
          >
            Copy Positions
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close DevTools"
            className="rounded px-1.5 py-0.5 font-mono text-xs text-slate-600 hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            x
          </button>
        </div>
      </div>

      {copyStatus ? (
        <div className="border-b border-slate-200 bg-slate-50 px-3 py-1 font-mono text-[10px] text-slate-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
          {copyStatus}
        </div>
      ) : null}

      {copiedJson ? (
        <textarea
          readOnly
          value={copiedJson}
          className="h-28 w-full border-b border-slate-200 bg-slate-50 p-2 font-mono text-[10px] text-slate-800 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
        />
      ) : null}

      <div className="overflow-auto">
        <table className="w-full border-collapse text-left font-mono text-[10px]">
          <thead className="sticky top-0 bg-slate-50 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            <tr>
              <th className="border-b border-slate-200 px-2.5 py-1 dark:border-slate-700">id</th>
              <th className="border-b border-slate-200 px-2 py-1 dark:border-slate-700">parent</th>
              <th className="border-b border-slate-200 px-2 py-1 dark:border-slate-700">x,y</th>
              <th className="border-b border-slate-200 px-2 py-1 dark:border-slate-700">w×h</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700 dark:divide-slate-800 dark:text-slate-200">
            {nodes.map((n) => (
              <tr key={n.id} className={n.selected ? 'bg-blue-50/70 dark:bg-blue-500/15' : ''}>
                <td className="truncate px-2.5 py-1 font-semibold">{n.id}</td>
                <td className="truncate px-2 py-1 text-slate-500 dark:text-slate-400">{n.parentId ?? '-'}</td>
                <td className="px-2 py-1">
                  {Math.round(n.position.x)},{Math.round(n.position.y)}
                </td>
                <td className="px-2 py-1">
                  {Math.round(Number(n.style?.width ?? n.measured?.width ?? 0))}×
                  {Math.round(Number(n.style?.height ?? n.measured?.height ?? 0))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </aside>
  );
}
