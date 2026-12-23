/**
 * Continuous range-slider zoom control (`ZoomSlider`) synced to viewport zoom.
 *
 * Wraps `<input type="range">` with step buttons so keyboard, pointer, and
 * automated test callers can adjust zoom within the limits in `viewport.ts`.
 * Honors `animationsEnabled` so reduced-motion mode skips tweening.
 */
import { useReactFlow, useViewport } from '@xyflow/react';
import { useInteraction } from '../interactionContext';
import { MAX_ZOOM, MIN_ZOOM } from '../viewport';
import { usePointerBlur } from './usePointerBlur';

/** Equal visible change per press at every zoom level. */
const ZOOM_STEP = 1.2;

/**
 * Renders the zoom slider and step buttons. Must sit inside a React Flow provider.
 */
export function ZoomSlider() {
  const { zoom } = useViewport();
  const { zoomTo } = useReactFlow();
  const { animationsEnabled } = useInteraction();
  const blur = usePointerBlur();

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        aria-label="Zoom out"
        onClick={() =>
          zoomTo(Math.max(MIN_ZOOM, zoom / ZOOM_STEP), {
            duration: animationsEnabled ? 150 : 0,
          })
        }
        className="flex h-6 w-6 items-center justify-center rounded border border-slate-200 bg-white font-mono text-xs text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
      >
        -
      </button>
      <input
        type="range"
        min={MIN_ZOOM}
        max={MAX_ZOOM}
        step="any"
        value={zoom}
        aria-label="Zoom slider"
        aria-valuetext={`${Math.round(zoom * 100)}%`}
        {...blur.props}
        onPointerUp={(e) => blur.afterChange(e.currentTarget)}
        onChange={(e) =>
          zoomTo(Number(e.target.value), {
            duration: animationsEnabled ? 50 : 0,
          })
        }
        className="h-1.5 w-24 cursor-pointer accent-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:accent-blue-400"
      />
      <button
        type="button"
        aria-label="Zoom in"
        onClick={() =>
          zoomTo(Math.min(MAX_ZOOM, zoom * ZOOM_STEP), {
            duration: animationsEnabled ? 150 : 0,
          })
        }
        className="flex h-6 w-6 items-center justify-center rounded border border-slate-200 bg-white font-mono text-xs text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
      >
        +
      </button>
    </div>
  );
}
