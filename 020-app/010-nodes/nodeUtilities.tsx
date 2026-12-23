/**
 * Reusable typography-first React Flow node utility primitives.
 *
 * Provides `BaseNodeFrame`, `StatusIndicator`, `NodeAppendix`,
 * `NodeDiagramLink`, and `NodeTooltip` using pure CSS and `<NodeToolbar>` so custom nodes share
 * uniform visual affordances with zero icon packs.
 */
import type { ReactNode } from 'react';
import { NodeToolbar, Position } from '@xyflow/react';
import type { AppendixSpec, HandleSide, StatusKind, Tone } from '../types';
import { getDiagramTitle } from '../diagramRegistry';
import { useInteraction } from '../interactionContext';
import { getToneStyle } from '../tones';

interface BaseNodeFrameProps {
  tone?: Tone;
  selected?: boolean;
  dashed?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * Provides the standard rounded card frame with light/dark surface and selection ring.
 *
 * @param props - Tone, selection state, dashed placeholder flag, extra classes, and children.
 * @returns Styled card wrapper element.
 */
export function BaseNodeFrame({
  tone = 'neutral',
  selected = false,
  dashed = false,
  className = '',
  children,
}: BaseNodeFrameProps) {
  const toneStyle = getToneStyle(tone);
  return (
    <div
      className={[
        'relative h-full w-full rounded-lg border shadow-xs transition-shadow',
        dashed ? 'border-dashed bg-slate-50/80 dark:bg-slate-900/80' : toneStyle.bg,
        toneStyle.border,
        selected
          ? 'ring-2 ring-slate-900/70 ring-offset-1 shadow-sm dark:ring-slate-100/80 dark:ring-offset-slate-950'
          : 'hover:shadow-sm',
        className,
      ].join(' ')}
    >
      {children}
    </div>
  );
}

const STATUS_META: Record<
  Exclude<StatusKind, 'none'>,
  { label: string; colorClass: string; textClass: string; pulse?: boolean; spin?: boolean }
> = {
  idle: { label: 'Idle', colorClass: 'bg-slate-400', textClass: 'text-slate-400' },
  active: {
    label: 'Active',
    colorClass: 'bg-blue-500',
    textClass: 'text-blue-500',
    pulse: true,
  },
  loading: {
    label: 'Loading',
    colorClass: 'border-2 border-slate-300 border-t-blue-600 bg-transparent',
    textClass: 'text-blue-600',
    spin: true,
  },
  success: { label: 'Healthy', colorClass: 'bg-emerald-500', textClass: 'text-emerald-500' },
  warning: {
    label: 'Warning',
    colorClass: 'bg-amber-500',
    textClass: 'text-amber-500',
    pulse: true,
  },
  error: {
    label: 'Error',
    colorClass: 'bg-rose-600',
    textClass: 'text-rose-600',
    pulse: true,
  },
};

/**
 * Renders a color-coded status dot and uppercase label; hides when `'none'` or unset.
 *
 * @param props - Optional closed-enum `StatusKind` value.
 * @returns Status indicator badge or `null`.
 */
export function StatusIndicator({ status }: { status?: StatusKind }) {
  if (!status || status === 'none') return null;
  const meta = STATUS_META[status];
  return (
    <span
      className="inline-flex items-center gap-1.5"
      title={`Status: ${meta.label}`}
      aria-label={`Status: ${meta.label}`}
    >
      <span
        className={[
          'relative inline-block h-2.5 w-2.5 shrink-0 rounded-full',
          meta.colorClass,
          meta.textClass,
          meta.pulse ? 'dmd-status-pulse' : '',
          meta.spin ? 'dmd-status-spin' : '',
        ].join(' ')}
      />
      <span className="text-[10px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {meta.label}
      </span>
    </span>
  );
}

const APPENDIX_POSITION_CLASS: Record<HandleSide, string> = {
  top: 'bottom-full left-1/2 mb-1.5 -translate-x-1/2',
  bottom: 'top-full left-1/2 mt-1.5 -translate-x-1/2',
  left: 'right-full top-1/2 mr-1.5 -translate-y-1/2',
  right: 'left-full top-1/2 ml-1.5 -translate-y-1/2',
};

/**
 * Renders an external pill anchored outside a card edge with `data-dmd-appendix`.
 *
 * @param props - Optional appendix side/text spec and semantic tone.
 * @returns Positioned appendix pill or `null`.
 */
export function NodeAppendix({
  appendix,
  tone = 'neutral',
}: {
  appendix?: AppendixSpec;
  tone?: Tone;
}) {
  if (!appendix?.text) return null;
  const toneStyle = getToneStyle(tone);
  return (
    <div
      data-dmd-appendix="true"
      className={[
        'pointer-events-none absolute z-10 whitespace-nowrap rounded border px-1.5 py-0.5 text-[10px] font-medium shadow-xs',
        toneStyle.border,
        toneStyle.badgeBg,
        toneStyle.badgeText,
        APPENDIX_POSITION_CLASS[appendix.position],
      ].join(' ')}
    >
      {appendix.text}
    </div>
  );
}

/**
 * Renders the button that opens a node's linked diagram.
 *
 * Sits mostly below the bottom-right border, clear of the subtitle
 * and of the centered bottom appendix and handle labels, so it needs no extra space in the offline layout.
 *
 * @param props - Optional linked diagram ID and semantic tone.
 * @returns Link button, or `null` when the node has no bundled target.
 */
export function NodeDiagramLink({ diagramId, tone = 'neutral' }: { diagramId?: string; tone?: Tone }) {
  const { onOpenDiagram } = useInteraction();
  const title = diagramId ? getDiagramTitle(diagramId) : null;
  if (!diagramId || !title) return null;
  const toneStyle = getToneStyle(tone);
  return (
    <button
      type="button"
      aria-label={`Open diagram: ${title}`}
      title={`Open diagram: ${title}`}
      data-dmd-diagram-link={diagramId}
      onClick={(event) => {
        event.stopPropagation();
        onOpenDiagram?.(diagramId);
      }}
      className={[
        'nodrag nopan absolute -bottom-3.5 right-3 z-10 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold shadow-xs transition-colors',
        'hover:bg-slate-900 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:hover:bg-slate-100 dark:hover:text-slate-900',
        toneStyle.border,
        toneStyle.bg,
        toneStyle.badgeText,
      ].join(' ')}
    >
      Open &rsaquo;
    </button>
  );
}

/**
 * Displays a concise hover note above a node using React Flow's `<NodeToolbar>`.
 *
 * @param props - Optional tooltip text and hover visibility flag.
 * @returns `<NodeToolbar>` tooltip or `null`.
 */
export function NodeTooltip({
  text,
  visible,
}: {
  text?: string;
  visible: boolean;
}) {
  if (!text) return null;
  return (
    <NodeToolbar isVisible={visible} position={Position.Top} offset={8}>
      <div className="max-w-[240px] rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] leading-snug text-slate-50 shadow-md dark:border-slate-500 dark:bg-slate-950">
        {text}
      </div>
    </NodeToolbar>
  );
}
