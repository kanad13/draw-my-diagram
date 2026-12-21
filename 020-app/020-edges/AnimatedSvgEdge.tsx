/**
 * Smooth-step edge with an inline SVG `<animateMotion>` flow dot (`animatedSvg`).
 *
 * Renders live directional motion without external animation libraries,
 * honors the global `Pause Motion` toggle via `useInteraction()`, and hides
 * animated dots while dimming path and portal labels when `style.opacity < 1`.
 */
import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath } from '@xyflow/react';
import type { EdgeProps } from '@xyflow/react';
import type { AppEdge } from './EdgeWithButton';
import { getToneStyle } from '../tones';
import { useInteraction } from '../interactionContext';

export function AnimatedSvgEdge({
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
  const { animationsEnabled } = useInteraction();
  const toneStyle = getToneStyle(data?.tone);
  const dimmed = Boolean(style?.opacity !== undefined && Number(style.opacity) < 1);

  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    borderRadius: 10,
  });

  const dur = `${data?.durationSec ?? 2.4}s`;

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          stroke: toneStyle.stroke,
          strokeWidth: 2,
          strokeDasharray: data?.dashed ? '6 4' : undefined,
          opacity: dimmed ? 0.06 : 1,
        }}
      />
      {animationsEnabled && !dimmed ? (
        <circle r="4" fill={toneStyle.dot} data-dmd-animated-dot={id}>
          <animateMotion dur={dur} repeatCount="indefinite" path={edgePath} />
        </circle>
      ) : null}
      {data?.label ? (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              pointerEvents: 'none',
              opacity: dimmed ? 0.06 : 1,
            }}
            className="rounded border border-slate-200 bg-white/95 px-1.5 py-0.5 font-mono text-[9px] font-medium text-slate-700 shadow-xs"
          >
            {data.label}
          </div>
        </EdgeLabelRenderer>
      ) : null}
    </>
  );
}
