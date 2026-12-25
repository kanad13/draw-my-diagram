/**
 * Popup (`ShortcutsPanel`) that lists the keyboard shortcuts.
 *
 * The keys themselves are handled in `App.tsx`; change both together.
 */
import { useRef } from 'react';
import { useReturnFocus } from '../useReturnFocus';

const SHORTCUTS = [
  ['Search cards', '/ or Cmd/Ctrl+K'],
  ['Show the whole diagram', '0'],
  ['Zoom in / out', '+ / -'],
  ['Draw a box to zoom into', 'Z'],
  ['Next / previous step', '→ / ←'],
  ['First / last slide', 'Home / End'],
  ['Open card or line details', 'Enter'],
  ['Show shortcuts', '?'],
  ['Close panel or leave slides', 'Esc'],
];

/**
 * Renders the shortcut list.
 *
 * @param props - Panel callbacks.
 * @param props.onClose - Callback invoked by the close button.
 */
export function ShortcutsPanel({ onClose }: { onClose: () => void }) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  useReturnFocus(panelRef, 'always');
  return (
    <div
      ref={panelRef}
      tabIndex={-1}
      role="dialog"
      aria-label="Keyboard shortcuts"
      data-dmd-shortcuts-popover="true"
      className="w-72 max-w-[85cqw] rounded-lg border border-slate-200 bg-white/95 p-3 text-xs shadow-lg backdrop-blur-xs focus:outline-none dark:border-slate-700 dark:bg-slate-900/95"
    >
      <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-1.5 dark:border-slate-800">
        <span className="font-mono text-[10px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
          Shortcuts
        </span>
        <button
          type="button"
          aria-label="Close keyboard shortcuts"
          onClick={onClose}
          className="rounded px-1 font-mono text-xs text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-slate-400 dark:hover:bg-slate-800"
        >
          x
        </button>
      </div>
      <dl className="space-y-1 text-[11px] text-slate-700 dark:text-slate-300">
        {SHORTCUTS.map(([action, keys]) => (
          <div key={action} className="flex justify-between gap-2">
            <dt>{action}</dt>
            <dd className="whitespace-nowrap font-mono text-slate-600 dark:text-slate-400">{keys}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
