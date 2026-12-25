/**
 * Continuous range-slider zoom control (`ZoomSlider`) synced to viewport zoom.
 *
 * The slider stays within the limits in `viewport.ts`. The step buttons call the
 * workspace, so they and the `+` and `-` keys always zoom by the same amount.
 * Honors `animationsEnabled` so reduced-motion mode skips tweening.
 */
import { useReactFlow, useViewport } from '@xyflow/react';
import { useInteraction } from '../interactionContext';
import { MAX_ZOOM, MIN_ZOOM } from '../viewport';
import { usePointerBlur } from './usePointerBlur';

/**
 * Renders the zoom slider and step buttons. Must sit inside a React Flow provider.
 */
export function ZoomSlider() {
  const { zoom } = useViewport();
  const { zoomTo } = useReactFlow();
  const { animationsEnabled, onZoomStep } = useInteraction();
  const blur = usePointerBlur();

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        aria-label="Zoom out"
        title="Zoom out (-)"
        onClick={() => onZoomStep?.(-1)}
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
        title="Drag to zoom"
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
        title="Zoom in (+)"
        onClick={() => onZoomStep?.(1)}
        className="flex h-6 w-6 items-center justify-center rounded border border-slate-200 bg-white font-mono text-xs text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
      >
        +
      </button>
    </div>
  );
}
