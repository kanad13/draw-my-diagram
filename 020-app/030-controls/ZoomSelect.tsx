/**
 * Preset zoom dropdown (`ZoomSelect`) showing the live zoom percentage.
 *
 * Displays the current zoom level via `useViewport()` and dispatches either
 * `zoomTo()` for fixed percentages or `fitView()` for the full-canvas reset.
 */
import { useReactFlow, useViewport } from '@xyflow/react';
import { useInteraction } from '../interactionContext';

const PRESETS = [0.5, 0.75, 1, 1.25, 1.5, 2];

export function ZoomSelect() {
  const { zoom } = useViewport();
  const { zoomTo, fitView } = useReactFlow();
  const { onRequestOverview } = useInteraction();
  const pct = Math.round(zoom * 100);

  return (
    <select
      aria-label="Zoom preset"
      value="current"
      onChange={(e) => {
        const val = e.target.value;
        if (val === 'fit') {
          onRequestOverview?.();
          fitView({ padding: 0.16, duration: 200 });
          return;
        }
        if (val !== 'current') {
          zoomTo(Number(val), { duration: 200 });
        }
      }}
      className="h-6 rounded border border-slate-200 bg-white px-1.5 font-mono text-[11px] text-slate-700 focus:border-slate-400 focus:outline-none"
    >
      <option value="current">{pct}%</option>
      <option value="fit">Fit View</option>
      {PRESETS.map((level) => (
        <option key={level} value={String(level)}>
          {Math.round(level * 100)}%
        </option>
      ))}
    </select>
  );
}
