/**
 * Bottom-center slide navigation pill (`SlideControls`) for camera-based decks.
 *
 * Surfaces `Prev`, an interactive `1 / N · Title` button with a slide-jump
 * picker popover, `Next`, optional caption, and an `Overview` / `Present Slides`
 * toggle whenever a diagram defines `slides[]`.
 */
import { useEffect, useRef, useState } from 'react';
import { Panel } from '@xyflow/react';
import type { SlideSpec } from '../types';

export interface SlideControlsProps {
  slides: SlideSpec[];
  activeIndex: number;
  viewMode: 'overview' | 'slides';
  onPrev: () => void;
  onNext: () => void;
  onToggleMode: () => void;
  onFocusActive: () => void;
  onSelectSlide: (index: number) => void;
}

export function SlideControls({
  slides,
  activeIndex,
  viewMode,
  onPrev,
  onNext,
  onToggleMode,
  onFocusActive,
  onSelectSlide,
}: SlideControlsProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const activeSlide = slides[activeIndex];

  useEffect(() => {
    if (!pickerOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setPickerOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setPickerOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [pickerOpen]);

  if (!activeSlide) return null;

  const isSlides = viewMode === 'slides';
  const atFirst = activeIndex <= 0;
  const atLast = activeIndex >= slides.length - 1;

  return (
    <Panel
      position="bottom-center"
      data-dmd-slide-controls="true"
      className="flex max-w-[90vw] flex-col items-center gap-1.5"
    >
      <div ref={containerRef} className="relative flex flex-col items-center gap-1.5">
        {pickerOpen ? (
          <div
            role="menu"
            aria-label="Jump to slide"
            data-dmd-slide-picker="true"
            className="mb-1 max-h-64 w-72 overflow-y-auto rounded-lg border border-slate-200 bg-white/95 py-1 shadow-lg backdrop-blur-xs dark:border-slate-700 dark:bg-slate-800/95"
          >
            {slides.map((slide, idx) => {
              const isCurrent = idx === activeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onSelectSlide(idx);
                    setPickerOpen(false);
                  }}
                  className={[
                    'flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                    isCurrent
                      ? 'bg-blue-50 font-semibold text-blue-800 dark:bg-blue-500/20 dark:text-blue-200'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700',
                  ].join(' ')}
                >
                  <span className="w-5 shrink-0 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                    {idx + 1}.
                  </span>
                  <span className="truncate">{slide.title}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        {isSlides && activeSlide.caption ? (
          <div
            data-dmd-slide-caption="true"
            className="max-w-xl rounded-md border border-slate-200 bg-white/95 px-3 py-1.5 text-center text-xs text-slate-700 shadow-xs dark:border-slate-700 dark:bg-slate-800/95 dark:text-slate-200"
          >
            {activeSlide.caption}
          </div>
        ) : null}

        <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white/95 px-2 py-1.5 shadow-sm dark:border-slate-700 dark:bg-slate-800/95">
          <button
            type="button"
            aria-label="Previous slide"
            disabled={isSlides && atFirst}
            onClick={onPrev}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Prev
          </button>

          <button
            type="button"
            aria-label="Focus current slide"
            aria-expanded={pickerOpen}
            onClick={() => {
              onFocusActive();
              setPickerOpen((prev) => !prev);
            }}
            className="flex max-w-[260px] items-center gap-1.5 rounded-md px-2.5 py-1 text-xs text-slate-800 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <span className="shrink-0 font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {activeIndex + 1} / {slides.length}
            </span>
            <span className="truncate font-medium">{activeSlide.title}</span>
          </button>

          <button
            type="button"
            aria-label="Next slide"
            disabled={isSlides && atLast}
            onClick={onNext}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Next
          </button>

          <span className="mx-0.5 h-4 w-px bg-slate-200 dark:bg-slate-700" aria-hidden="true" />

          <button
            type="button"
            aria-label="Toggle slide overview"
            onClick={() => {
              setPickerOpen(false);
              onToggleMode();
            }}
            className={[
              'shrink-0 whitespace-nowrap rounded-md border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
              isSlides
                ? 'border-slate-900 bg-slate-900 text-white hover:bg-slate-800 dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700',
            ].join(' ')}
          >
            {isSlides ? 'Overview' : 'Present Slides'}
          </button>
        </div>
      </div>
    </Panel>
  );
}
