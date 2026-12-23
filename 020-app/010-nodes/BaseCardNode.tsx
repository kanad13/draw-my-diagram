/**
 * Standard rectangular process, service, or gateway card node (`baseCard`).
 *
 * Composes node utilities with symmetric per-side inner padding whenever
 * labeled or button handles occupy the left, right, top, or bottom edges so
 * port pills never overlap card copy.
 */
import { useState } from 'react';
import type { Node, NodeProps } from '@xyflow/react';
import type { DiagramNodeSpec } from '../types';
import { getToneStyle } from '../tones';
import { renderNodeHandles } from './handles';
import { BaseNodeFrame, NodeAppendix, NodeDiagramLink, NodeTooltip, StatusIndicator } from './nodeUtilities';

export type FlowNodeData = DiagramNodeSpec & {
  diagramDirection: 'LR' | 'TB';
  [key: string]: unknown;
};

export type AppNode = Node<FlowNodeData>;

function getSidePadPx(handles: AppNode['data']['handles'], side: 'left' | 'right'): number {
  let maxLen = 0;
  for (const h of handles ?? []) {
    if ((h.kind === 'labeled' || h.kind === 'button') && h.position === side) {
      const labelLen = (h.label ?? (h.kind === 'button' ? '+' : '')).length;
      if (labelLen > maxLen) maxLen = labelLen;
    }
  }
  if (maxLen === 0) return 12;
  // Match 040-scripts/010-layout.mjs so even 18-char side handle labels never touch card copy.
  return Math.max(56, Math.round(maxLen * 6.6 + 28));
}

/**
 * Renders one card with its status, copy, metric, and ports.
 *
 * @param props.data - Node specification plus the diagram direction, which places default ports.
 * @param props.selected - Whether the reader selected this card.
 */
export function BaseCardNode({ data, selected }: NodeProps<AppNode>) {
  const [hovered, setHovered] = useState(false);
  const toneStyle = getToneStyle(data.tone);
  const leftPadPx = getSidePadPx(data.handles, 'left');
  const rightPadPx = getSidePadPx(data.handles, 'right');
  const hasBottomLabel = (data.handles ?? []).some(
    (h) => (h.kind === 'labeled' || h.kind === 'button') && h.position === 'bottom'
  );
  const hasTopLabel = (data.handles ?? []).some(
    (h) => (h.kind === 'labeled' || h.kind === 'button') && h.position === 'top'
  );

  return (
    <div
      className="relative h-full w-full"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      data-dmd-node={data.id}
      data-dmd-kind={data.kind}
    >
      <NodeTooltip text={data.tooltip} visible={hovered && !selected} />
      <NodeAppendix appendix={data.appendix} tone={data.tone} />
      <BaseNodeFrame tone={data.tone} selected={selected}>
        <div
          style={{ paddingLeft: `${leftPadPx}px`, paddingRight: `${rightPadPx}px` }}
          className={[
            'flex h-full flex-col justify-between gap-1.5',
            hasTopLabel ? 'pt-6' : 'pt-2.5',
            hasBottomLabel ? 'pb-7.5' : 'pb-2.5',
          ].join(' ')}
        >
          <div className="flex items-start justify-between gap-2">
            {data.tag ? (
              <span
                className={[
                  'inline-block rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wide',
                  toneStyle.badgeBg,
                  toneStyle.badgeText,
                ].join(' ')}
              >
                {data.tag}
              </span>
            ) : (
              <span />
            )}
            <StatusIndicator status={data.status} />
          </div>

          <div className="min-w-0">
            <div className="truncate text-[13px] font-semibold leading-tight text-slate-900 dark:text-slate-50">
              {data.title}
            </div>
            {data.subtitle ? (
              <div className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-600 dark:text-slate-300">
                {data.subtitle}
              </div>
            ) : null}
          </div>

          {data.metric ? (
            <div className="border-t border-slate-100 pt-1 font-mono text-[10px] font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300">
              {data.metric}
            </div>
          ) : null}
        </div>
        {renderNodeHandles(data.handles, data.title, data.tone, data.diagramDirection)}
      </BaseNodeFrame>
      <NodeDiagramLink diagramId={data.opensDiagram} tone={data.tone} />
    </div>
  );
}
