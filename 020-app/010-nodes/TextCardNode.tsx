/**
 * Plain-text bulleted card node (`textCard`) for slide-camera decks and notes.
 *
 * Renders concise, wrapped bullet items with pure Tailwind CSS typography and
 * zero Markdown dependencies. Exposes `data-dmd-text-body="true"` so Playwright
 * can verify `scrollHeight <= clientHeight` and catch clipped bullets.
 */
import { useState } from 'react';
import type { NodeProps } from '@xyflow/react';
import type { AppNode } from './BaseCardNode';
import { getToneStyle } from '../tones';
import { renderNodeHandles } from './handles';
import { BaseNodeFrame, NodeAppendix, NodeDiagramLink, NodeTooltip, StatusIndicator } from './nodeUtilities';

function getSidePadPx(handles: AppNode['data']['handles'], side: 'left' | 'right'): number {
  let maxLen = 0;
  for (const h of handles ?? []) {
    if ((h.kind === 'labeled' || h.kind === 'button') && h.position === side) {
      const labelLen = (h.label ?? (h.kind === 'button' ? '+' : '')).length;
      if (labelLen > maxLen) maxLen = labelLen;
    }
  }
  if (maxLen === 0) return 16;
  // Match 040-scripts/010-layout.mjs so side handle pills never touch card copy.
  return Math.max(56, Math.round(maxLen * 6.6 + 28));
}

/**
 * Renders one card of plain-text bullets.
 *
 * @param props.data - Node specification whose `items` become bullets.
 * @param props.selected - Whether the reader selected this card.
 */
export function TextCardNode({ data, selected }: NodeProps<AppNode>) {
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
  const items = data.items ?? [];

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
          data-dmd-text-body="true"
          style={{ paddingLeft: `${leftPadPx}px`, paddingRight: `${rightPadPx}px` }}
          className={[
            'flex h-full flex-col gap-2 overflow-hidden',
            hasTopLabel ? 'pt-7' : 'pt-3.5',
            hasBottomLabel ? 'pb-7' : 'pb-3.5',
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

          <div className="min-w-0 border-b border-slate-100 pb-2 dark:border-slate-700">
            <div className="text-[14px] font-bold leading-tight text-slate-900 dark:text-slate-50">
              {data.title}
            </div>
            {data.subtitle ? (
              <div className="mt-1 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                {data.subtitle}
              </div>
            ) : null}
          </div>

          <ul className="space-y-1.5 text-[12px] leading-[1.45] text-slate-700 dark:text-slate-200">
            {items.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span
                  aria-hidden="true"
                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: toneStyle.stroke }}
                />
                <span className="min-w-0">{item}</span>
              </li>
            ))}
          </ul>
        </div>
        {renderNodeHandles(data.handles, data.title, data.tone, data.diagramDirection)}
      </BaseNodeFrame>
      <NodeDiagramLink diagramId={data.opensDiagram} tone={data.tone} />
    </div>
  );
}
