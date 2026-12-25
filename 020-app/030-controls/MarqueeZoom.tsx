/**
 * Box that a reader draws on the canvas to zoom into it (`MarqueeZoom`).
 *
 * Architectural Purpose:
 *   React Flow has no zoom box. Its selection box accepts only the left button and
 *   selects cards while it draws, so this component owns the whole gesture and hands
 *   the finished box to the workspace, which moves the camera.
 *
 * Approach & Invariants:
 *   Only the right mouse button draws, because React Flow uses every other gesture.
 *   Listeners sit on `window` in the capture phase, because React and React Flow would
 *   otherwise move the canvas or a card with the same drag. Events that do not belong to
 *   a box pass through untouched, so touch, wheel, and pinch keep working. Bars, panels, and
 *   the minimap never start a box.
 */
import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useReactFlow } from '@xyflow/react';
import type { Rect } from '@xyflow/react';

/** A hand shakes by a few pixels during a click, so a shorter drag draws nothing. */
const DRAG_START_PX = 6;
/** A smaller box is a slip of the hand, and would jump straight to the highest zoom. */
const MIN_BOX_PX = 12;
/** Browsers report no double-click for the right button. 500 ms is the usual system limit. */
const DOUBLE_CLICK_MS = 500;

const RIGHT_BUTTON = 2;

interface MarqueeZoomProps {
  canvasRef: RefObject<HTMLDivElement | null>;
  onFrameArea: (area: Rect) => void;
  onReset: () => void;
}

/**
 * Listens for the gesture and draws the box. Must sit inside a React Flow provider.
 *
 * @param props - Component props.
 * @param props.canvasRef - Element that holds the canvas; the box never leaves it.
 * @param props.onFrameArea - Receives the finished box in canvas units.
 * @param props.onReset - Runs on a double right-click.
 * @returns The box while the reader draws it, or `null`.
 */
export function MarqueeZoom(props: MarqueeZoomProps) {
  const { canvasRef } = props;
  const { screenToFlowPosition } = useReactFlow();
  const [box, setBox] = useState<Rect | null>(null);
  // The listeners outlive a render, so a drag must read the newest callbacks from here.
  const latest = useRef({ ...props, screenToFlowPosition });
  latest.current = { ...props, screenToFlowPosition };

  useEffect(() => {
    let start: { x: number; y: number; pointerId: number } | null = null;
    let drawn: Rect | null = null;
    let lastRightClick = { time: -Infinity, x: 0, y: 0 };
    let ownsMenu = false;

    const isOnCanvas = (target: EventTarget | null) =>
      target instanceof Element &&
      Boolean(canvasRef.current?.contains(target)) &&
      !target.closest('.react-flow__panel, aside, [role="dialog"]');

    const draw = (next: Rect | null) => {
      drawn = next;
      setBox(next);
    };
    const stop = () => {
      start = null;
      draw(null);
    };

    const onPointerDown = (event: PointerEvent) => {
      ownsMenu = false;
      if (!isOnCanvas(event.target)) return;
      // Ctrl+click is the right-click of a Mac without a second button, and it opens the menu.
      if (event.button !== RIGHT_BUTTON || event.ctrlKey) return;
      ownsMenu = true;
      start = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
      // Keeps the drag when the pointer leaves the window, and hides a left press during it from React Flow.
      canvasRef.current?.setPointerCapture(event.pointerId);
      event.stopPropagation();
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!start || event.pointerId !== start.pointerId) return;
      event.stopPropagation();
      const canvas = canvasRef.current?.getBoundingClientRect();
      if (!canvas) return;
      if (!drawn && Math.hypot(event.clientX - start.x, event.clientY - start.y) < DRAG_START_PX) return;
      const x = Math.min(canvas.right, Math.max(canvas.left, event.clientX));
      const y = Math.min(canvas.bottom, Math.max(canvas.top, event.clientY));
      draw({
        x: Math.min(x, start.x) - canvas.left,
        y: Math.min(y, start.y) - canvas.top,
        width: Math.abs(x - start.x),
        height: Math.abs(y - start.y),
      });
    };

    const onPointerUp = (event: PointerEvent) => {
      if (!start || event.pointerId !== start.pointerId) return;
      event.stopPropagation();
      const area = drawn;
      stop();
      const canvas = canvasRef.current?.getBoundingClientRect();
      if (area && canvas) {
        lastRightClick.time = -Infinity;
        if (area.width < MIN_BOX_PX || area.height < MIN_BOX_PX) return;
        const toFlow = latest.current.screenToFlowPosition;
        const from = toFlow({ x: canvas.left + area.x, y: canvas.top + area.y });
        const to = toFlow({ x: canvas.left + area.x + area.width, y: canvas.top + area.y + area.height });
        latest.current.onFrameArea({ ...from, width: to.x - from.x, height: to.y - from.y });
        return;
      }
      const isDouble =
        event.timeStamp - lastRightClick.time < DOUBLE_CLICK_MS &&
        Math.hypot(event.clientX - lastRightClick.x, event.clientY - lastRightClick.y) < DRAG_START_PX;
      // A third click must start a new pair instead of resetting again.
      lastRightClick = { time: isDouble ? -Infinity : event.timeStamp, x: event.clientX, y: event.clientY };
      if (isDouble) latest.current.onReset();
    };

    // macOS and Linux open the menu on press, before a drag looks different from a click.
    // Windows opens it on release, possibly over another element. The press decides both.
    const onContextMenu = (event: MouseEvent) => {
      if (ownsMenu && event.button === RIGHT_BUTTON) event.preventDefault();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !start) return;
      // One press closes one layer, so the workspace must not see this press.
      event.preventDefault();
      event.stopPropagation();
      stop();
    };

    const options = { capture: true };
    window.addEventListener('pointerdown', onPointerDown, options);
    window.addEventListener('pointermove', onPointerMove, options);
    window.addEventListener('pointerup', onPointerUp, options);
    window.addEventListener('pointercancel', stop, options);
    window.addEventListener('blur', stop);
    window.addEventListener('contextmenu', onContextMenu, options);
    window.addEventListener('keydown', onKeyDown, options);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, options);
      window.removeEventListener('pointermove', onPointerMove, options);
      window.removeEventListener('pointerup', onPointerUp, options);
      window.removeEventListener('pointercancel', stop, options);
      window.removeEventListener('blur', stop);
      window.removeEventListener('contextmenu', onContextMenu, options);
      window.removeEventListener('keydown', onKeyDown, options);
    };
  }, [canvasRef]);

  if (!box) return null;
  return (
    <div
      data-dmd-marquee="true"
      aria-hidden="true"
      className="pointer-events-none absolute z-30 rounded-sm border-2 border-blue-600 bg-blue-500/15 dark:border-blue-400"
      style={{ left: box.x, top: box.y, width: box.width, height: box.height }}
    />
  );
}
