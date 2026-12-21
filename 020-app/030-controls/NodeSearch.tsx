/**
 * Searchable dropdown control (`NodeSearch`) that jumps to and inspects nodes.
 *
 * Filters nodes by title, ID, tag, or subtitle, smoothly centers the viewport
 * on the selected node (honoring `animationsEnabled`), and opens its metadata
 * inside `DetailDrawer`. Pressing `Escape` closes the dropdown and blurs the
 * input without bubbling to the workspace `Escape` stack.
 */
import { useMemo, useRef, useState } from 'react';
import { useReactFlow } from '@xyflow/react';
import type { DiagramNodeSpec } from '../types';
import { useInteraction } from '../interactionContext';

export function NodeSearch({ nodes }: { nodes: DiagramNodeSpec[] }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { fitView } = useReactFlow();
  const { animationsEnabled, onSelectDetail, onFocusNode } = useInteraction();

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = nodes.filter((n) => {
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.id.toLowerCase().includes(q) ||
        (n.tag?.toLowerCase().includes(q) ?? false) ||
        (n.subtitle?.toLowerCase().includes(q) ?? false)
      );
    });
    return list.slice(0, 8);
  }, [nodes, query]);

  const handleSelect = (node: DiagramNodeSpec) => {
    setQuery(node.title);
    setOpen(false);
    inputRef.current?.blur();
    // Let the workspace exit dimming or switch slides before centering the target node.
    onFocusNode?.(node.id);
    fitView({
      nodes: [{ id: node.id }],
      padding: 0.4,
      maxZoom: 1.25,
      duration: animationsEnabled ? 250 : 0,
    });
    onSelectDetail({
      title: node.title,
      category: node.kind,
      subtitle: node.subtitle,
      tone: node.tone,
      status: node.status,
      tag: node.tag,
      metric: node.metric,
      details: node.details,
    });
  };

  return (
    <div className="relative w-52">
      <input
        ref={inputRef}
        type="search"
        value={query}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            setOpen(false);
            e.currentTarget.blur();
          }
        }}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        placeholder="Search nodes... (/)"
        aria-label="Search nodes"
        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 placeholder:text-slate-400 focus-visible:border-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400"
      />
      {open && matches.length > 0 ? (
        <ul
          role="listbox"
          className="absolute right-0 top-full z-30 mt-1 max-h-60 w-64 overflow-y-auto rounded-md border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-800"
        >
          {matches.map((node) => (
            <li key={node.id}>
              <button
                type="button"
                role="option"
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleSelect(node);
                }}
                className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-xs hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:hover:bg-slate-700"
              >
                <span className="truncate font-medium text-slate-800 dark:text-slate-100">
                  {node.title}
                </span>
                <span className="shrink-0 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                  {node.tag ?? node.kind}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
