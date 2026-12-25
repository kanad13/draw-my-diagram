/**
 * Search box (`NodeSearch`) that finds a card and shows it on the canvas.
 *
 * Follows the ARIA combobox pattern: focus stays in the input while the arrow keys
 * move through the results. Enter or a click opens the result and moves to the slide
 * that shows it, or to Overview. The list shows eight matches at most. Escape closes
 * the list and leaves the box, and that key press does not reach the workspace.
 */
import { useId, useMemo, useState } from 'react';
import type { KeyboardEvent, RefObject } from 'react';
import type { DiagramNodeSpec } from '../types';
import { KIND_LABELS, useInteraction } from '../interactionContext';

const MAX_RESULTS = 8;

/**
 * Renders the search box and its list of matches.
 *
 * @param props - Component props.
 * @param props.nodes - Nodes of the active diagram; other diagrams are not searched.
 * @param props.inputRef - Reference that lets the workspace focus the box.
 */
export function NodeSearch({
  nodes,
  inputRef,
}: {
  nodes: DiagramNodeSpec[];
  inputRef: RefObject<HTMLInputElement | null>;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const { onFocusNode } = useInteraction();
  const listId = useId();

  const matches = useMemo(() => {
    const wanted = query.trim().toLowerCase();
    return nodes.filter((node) =>
      [node.title, node.id, node.tag, node.subtitle].some((text) => text?.toLowerCase().includes(wanted))
    );
  }, [nodes, query]);
  const shown = matches.slice(0, MAX_RESULTS);
  const active = shown[activeIndex];

  const choose = (node: DiagramNodeSpec) => {
    setQuery(node.title);
    setOpen(false);
    onFocusNode?.(node.id);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      setOpen(false);
      event.currentTarget.blur();
    } else if (event.key === 'Enter' && open && active) {
      choose(active);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActiveIndex((index) =>
        open && shown.length > 0 ? (index + step + shown.length) % shown.length : 0
      );
      setOpen(true);
    } else {
      return;
    }
    event.preventDefault();
  };

  return (
    <div className="relative w-52 max-w-full">
      <input
        ref={inputRef}
        type="search"
        role="combobox"
        aria-label="Search cards"
        title="Find a card by any text on it (/)"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && active ? `${listId}-${active.id}` : undefined}
        value={query}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        onChange={(event) => {
          setQuery(event.target.value);
          setActiveIndex(0);
          setOpen(true);
        }}
        placeholder="Search cards... (/)"
        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 placeholder:text-slate-500 focus-visible:border-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400"
      />
      {open ? (
        // Keeping focus in the input lets a click finish before the list closes.
        <div
          onMouseDown={(event) => event.preventDefault()}
          className="absolute right-0 top-full z-30 mt-1 max-h-72 w-64 max-w-[90vw] overflow-y-auto rounded-md border border-slate-200 bg-white py-1 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-800"
        >
          <ul id={listId} role="listbox" aria-label="Matching cards">
            {shown.map((node, index) => (
              <li
                key={node.id}
                id={`${listId}-${node.id}`}
                role="option"
                aria-selected={index === activeIndex}
                data-dmd-search-result={node.id}
                onClick={() => choose(node)}
                onMouseMove={() => setActiveIndex(index)}
                className={[
                  'flex cursor-pointer items-center justify-between gap-2 px-3 py-1.5',
                  index === activeIndex ? 'bg-slate-100 dark:bg-slate-700' : '',
                ].join(' ')}
              >
                <span className="truncate font-medium text-slate-800 dark:text-slate-100">{node.title}</span>
                <span className="shrink-0 font-mono text-[10px] text-slate-600 dark:text-slate-300">
                  {node.tag || KIND_LABELS[node.kind]}
                </span>
              </li>
            ))}
          </ul>
          <p role="status" className="px-3 text-[10px] text-slate-600 dark:text-slate-300">
            {shown.length === 0
              ? 'No matching cards.'
              : matches.length > shown.length
                ? `First ${shown.length} of ${matches.length}. Type more to narrow the list.`
                : ''}
          </p>
        </div>
      ) : null}
    </div>
  );
}
