/**
 * Preset zoom dropdown (`ZoomSelect`) showing the live zoom percentage.
 *
 * Displays the current zoom level via `useViewport()` and sets a
 * fixed percentage or returns to Overview through the workspace.
 * Honors `animationsEnabled` so reduced-motion mode jumps without a glide.
 */
import { useReactFlow, useViewport } from '@xyflow/react';
import { useInteraction } from '../interactionContext';
import { CAMERA_MOVE_MS, easeCamera } from '../viewport';
import { usePointerBlur } from './usePointerBlur';

const PRESETS = [0.5, 0.75, 1, 1.25, 1.5, 2];

/**
 * Renders the zoom presets. Must sit inside a React Flow provider.
 */
export function ZoomSelect() {
  const { zoom } = useViewport();
  const { zoomTo } = useReactFlow();
  const { animationsEnabled, onShowOverview } = useInteraction();
  const blur = usePointerBlur();
  const pct = Math.round(zoom * 100);

  return (
    <select
      aria-label="Zoom preset"
      title="Choose a zoom level, or Fit View for the whole diagram (0)"
      value="current"
      {...blur.props}
      onChange={(e) => {
        const val = e.target.value;
        if (val === 'fit') {
          onShowOverview?.();
        } else if (val !== 'current') {
          zoomTo(Number(val), { duration: animationsEnabled ? CAMERA_MOVE_MS : 0, ease: easeCamera });
        }
        blur.afterChange(e.currentTarget);
      }}
      className="h-6 rounded border border-slate-200 bg-white px-1.5 font-mono text-[11px] text-slate-700 focus-visible:border-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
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
