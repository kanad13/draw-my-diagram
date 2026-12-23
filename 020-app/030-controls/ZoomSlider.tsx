/**
 * Continuous range-slider zoom control (`ZoomSlider`) synced to viewport zoom.
 *
 * Wraps `<input type="range">` with step buttons so keyboard, pointer, and
 * automated test callers can adjust zoom cleanly between 0.2x and 2.0x.
 * Honors `animationsEnabled` so reduced-motion mode skips tweening.
 */
import { useReactFlow, useViewport } from '@xyflow/react';
import { useInteraction } from '../interactionContext';

/**
 * Renders the zoom slider and step buttons. Must sit inside a React Flow provider.
 */
export function ZoomSlider() {
  const { zoom } = useViewport();
  const { zoomTo } = useReactFlow();
  const { animationsEnabled } = useInteraction();

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        aria-label="Zoom out"
        onClick={() =>
          zoomTo(Math.max(0.2, +(zoom - 0.1).toFixed(2)), {
            duration: animationsEnabled ? 150 : 0,
          })
        }
        className="flex h-6 w-6 items-center justify-center rounded border border-slate-200 bg-white font-mono text-xs text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
      >
        -
      </button>
      <input
        type="range"
        min={0.2}
        max={2.0}
        step={0.05}
        value={zoom}
        aria-label="Zoom slider"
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
          zoomTo(Math.min(2.0, +(zoom + 0.1).toFixed(2)), {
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
