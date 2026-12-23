/**
 * Right-side drawer displaying metadata for clicked nodes, handles, or edges.
 *
 * Keeps card faces uncluttered by moving runbooks, SLAs, owners, and policy
 * notes into this on-demand inspection pane. Offers the linked diagram when the
 * selected node names one.
 */
import type { DetailPayload } from '../types';
import { getDiagramTitle } from '../diagramRegistry';
import { useInteraction } from '../interactionContext';
import { getToneStyle } from '../tones';
import { StatusIndicator } from '../010-nodes/nodeUtilities';

/**
 * Renders the drawer, or nothing while no item is selected.
 *
 * @param props.payload - Item to describe, or `null` to hide the drawer.
 * @param props.onClose - Clears the selection.
 */
export function DetailDrawer({
  payload,
  onClose,
}: {
  payload: DetailPayload | null;
  onClose: () => void;
}) {
  const { onOpenDiagram } = useInteraction();
  if (!payload) return null;
  const linkedId = payload.opensDiagram;
  const linkedTitle = linkedId ? getDiagramTitle(linkedId) : null;
  const toneStyle = getToneStyle(payload.tone);

  return (
    <aside
      aria-label="Detail drawer"
      data-dmd-detail-drawer="true"
      className="flex h-full w-80 shrink-0 flex-col border-l border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900"
    >
      <div className={['border-b px-4 py-3', toneStyle.border, toneStyle.headerBg].join(' ')}>
        <div className="flex items-start justify-between gap-2">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {payload.category}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close detail drawer"
            className="rounded px-1.5 py-0.5 font-mono text-xs text-slate-600 hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            x
          </button>
        </div>
        <h2 className={['mt-1 text-sm font-bold leading-snug', toneStyle.headerText].join(' ')}>
          {payload.title}
        </h2>
        {payload.subtitle ? (
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{payload.subtitle}</p>
        ) : null}
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3 text-xs text-slate-700 dark:text-slate-200">
        {(payload.tag || payload.metric || (payload.status && payload.status !== 'none')) && (
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            {payload.tag ? (
              <span
                className={[
                  'rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase',
                  toneStyle.badgeBg,
                  toneStyle.badgeText,
                ].join(' ')}
              >
                {payload.tag}
              </span>
            ) : null}
            <StatusIndicator status={payload.status} />
            {payload.metric ? (
              <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                {payload.metric}
              </span>
            ) : null}
          </div>
        )}

        {linkedId && linkedTitle ? (
          <button
            type="button"
            onClick={() => onOpenDiagram?.(linkedId)}
            className="w-full rounded-md border border-slate-900 bg-slate-900 px-3 py-1.5 text-left text-xs font-medium text-white hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-300"
          >
            Open diagram: {linkedTitle}
          </button>
        ) : null}

        <div>
          <h3 className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Details
          </h3>
          {Array.isArray(payload.details) ? (
            <ul className="list-disc space-y-1.5 pl-4 leading-relaxed">
              {payload.details.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          ) : payload.details ? (
            <p className="leading-relaxed">{payload.details}</p>
          ) : (
            <p className="italic text-slate-400">No extra details attached to this item.</p>
          )}
        </div>
      </div>
    </aside>
  );
}
