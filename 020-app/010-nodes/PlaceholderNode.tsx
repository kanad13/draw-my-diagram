/**
 * Dashed-border card (`placeholder`) representing planned or deferred capabilities.
 *
 * Visually distinguishes unbuilt roadmap slots from active runtime nodes while
 * retaining tooltip, appendix, and handle support for forward-looking connections.
 */
import { useState } from 'react';
import type { NodeProps } from '@xyflow/react';
import type { AppNode } from './BaseCardNode';
import { renderNodeHandles } from './handles';
import { BaseNodeFrame, NodeAppendix, NodeDiagramLink, NodeTooltip } from './nodeUtilities';

/**
 * Renders one muted, dashed card for planned work.
 *
 * @param props.data - Node specification of the planned item.
 * @param props.selected - Whether the reader selected this card.
 */
export function PlaceholderNode({ data, selected }: NodeProps<AppNode>) {
  const [hovered, setHovered] = useState(false);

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
      <BaseNodeFrame tone={data.tone ?? 'neutral'} selected={selected} dashed>
        <div className="flex h-full flex-col items-center justify-center px-3 py-2 text-center">
          <span className="rounded border border-dashed border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-400">
            {data.tag ?? 'Placeholder'}
          </span>
          <div className="mt-1.5 text-[12px] font-semibold text-slate-600 dark:text-slate-300">{data.title}</div>
          {data.subtitle ? (
            <div className="mt-0.5 text-[10px] leading-snug text-slate-500 dark:text-slate-400">{data.subtitle}</div>
          ) : null}
        </div>
        {renderNodeHandles(data.handles, data.title, data.tone ?? 'neutral', data.diagramDirection)}
      </BaseNodeFrame>
      <NodeDiagramLink diagramId={data.opensDiagram} tone={data.tone} />
    </div>
  );
}
