/**
 * Smooth-step edge with an interactive midpoint button (`edgeWithButton`).
 *
 * Surfaces protocol, SLA, or failover policies directly on the connector path,
 * opens `DetailDrawer` on click, and disables pointer events and focus
 * (`tabIndex={-1}`) only during Slide View dimming (`opacity <= 0.1`) so
 * Overview hover softening (`0.35`) leaves policy buttons interactive.
 */
import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath } from '@xyflow/react';
import type { Edge, EdgeProps } from '@xyflow/react';
import type { DiagramEdgeSpec } from '../types';
import { getToneStyle } from '../tones';
import { useInteraction } from '../interactionContext';

export type FlowEdgeData = DiagramEdgeSpec & {
  [key: string]: unknown;
};

export type AppEdge = Edge<FlowEdgeData>;

/**
 * Draws one line whose midpoint button opens the edge details.
 *
 * @param props - Endpoint geometry from React Flow, plus the edge specification in `data`.
 */
export function EdgeWithButton({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  markerEnd,
  data,
  style,
}: EdgeProps<AppEdge>) {
  const { onSelectDetail } = useInteraction();
  const toneStyle = getToneStyle(data?.tone);
  const opacity = style?.opacity !== undefined ? Number(style.opacity) : 1;
  const slideDimmed = opacity <= 0.1;

  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    borderRadius: 10,
  });

  const btnText = data?.buttonLabel ?? data?.label ?? 'Inspect';

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          stroke: toneStyle.stroke,
          strokeWidth: 1.75,
          strokeDasharray: data?.dashed ? '6 4' : undefined,
          opacity,
        }}
      />
      <EdgeLabelRenderer>
        <div
          style={{
            position: 'absolute',
            transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            pointerEvents: slideDimmed ? 'none' : 'all',
            opacity,
          }}
          className="nodrag nopan z-10"
        >
          <button
            type="button"
            data-dmd-edge-button={id}
            tabIndex={slideDimmed ? -1 : 0}
            onClick={(e) => {
              e.stopPropagation();
              onSelectDetail({
                title: data?.label ?? btnText,
                category: 'Edge Policy',
                tone: data?.tone,
                tag: `${data?.source ?? ''} → ${data?.target ?? ''}`,
                details:
                  data?.details ??
                  `Connection "${id}" carries label "${btnText}". Add details in diagram JSON to document protocol, SLA, or failover rules.`,
              });
            }}
            className={[
              'rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
              toneStyle.border,
              toneStyle.bg,
              toneStyle.badgeText,
              'hover:bg-slate-900 hover:text-white dark:hover:bg-slate-100 dark:hover:text-slate-900',
            ].join(' ')}
          >
            {btnText}
          </button>
        </div>
      </EdgeLabelRenderer>
    </>
  );
}
