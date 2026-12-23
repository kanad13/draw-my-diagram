/**
 * Focus rule for dropdowns that a presenter operates with the mouse.
 *
 * A dropdown keeps focus after a mouse choice, and the arrow keys then change the
 * dropdown instead of the slide. Keyboard users keep focus, because losing it after
 * every choice would send them back to the start of the page.
 */
import { useMemo, useRef } from 'react';

/**
 * Releases focus after a choice made with the mouse.
 *
 * @returns `props` for the control, and `afterChange` to call from its change handler.
 */
export function usePointerBlur() {
  const usedPointer = useRef(false);
  return useMemo(
    () => ({
      props: {
        onPointerDown: () => {
          usedPointer.current = true;
        },
        onKeyDown: () => {
          usedPointer.current = false;
        },
      },
      afterChange: (element: HTMLElement) => {
        if (usedPointer.current) element.blur();
      },
    }),
    []
  );
}
