/**
 * Smooth-step edge displaying combined metadata read from endpoint nodes.
 *
 * Uses React Flow's `useNodesData` hook to summarize source and target metrics
 * (or statuses) directly in the midpoint badge so handoff values stay synced
 * with the connected node specs, and dims both path and portal when
 * `style.opacity < 1`.
 */
import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath, useNodesData } from '@xyflow/react';
import type { EdgeProps } from '@xyflow/react';
import type { AppEdge } from './EdgeWithButton';
import type { AppNode } from '../010-nodes/BaseCardNode';
import { getToneStyle } from '../tones';

/**
 * Draws one line whose badge repeats the metrics of both cards.
 *
 * @param props - Endpoint geometry from React Flow, plus the edge specification in `data`.
 */
export function EdgeWithNodeData({
  id,
  source,
  target,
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
  const toneStyle = getToneStyle(data?.tone);
  const opacity = style?.opacity !== undefined ? Number(style.opacity) : 1;
  const nodesData = useNodesData<AppNode>([source, target]);
  const sourceNode = nodesData.find((n) => n.id === source)?.data;
  const targetNode = nodesData.find((n) => n.id === target)?.data;

  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    borderRadius: 10,
  });

  const leftVal =
    sourceNode?.metric ??
    (sourceNode?.status && sourceNode.status !== 'none' ? sourceNode.status : sourceNode?.tag);
  const rightVal =
    targetNode?.metric ??
    (targetNode?.status && targetNode.status !== 'none' ? targetNode.status : targetNode?.tag);

  const summary =
    leftVal && rightVal
      ? `${leftVal} → ${rightVal}`
      : leftVal || rightVal || data?.label || 'data link';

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
          data-dmd-edge-data={id}
          style={{
            position: 'absolute',
            transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            pointerEvents: 'none',
            opacity,
          }}
          className={[
            'z-10 whitespace-nowrap rounded border px-2 py-0.5 font-mono text-[9px] font-medium shadow-xs',
            toneStyle.border,
            toneStyle.badgeBg,
            toneStyle.badgeText,
          ].join(' ')}
        >
          {data?.label ? <span className="mr-1 font-semibold">{data.label}:</span> : null}
          <span>{summary}</span>
        </div>
      </EdgeLabelRenderer>
    </>
  );
}
