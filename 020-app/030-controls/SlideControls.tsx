/**
 * Bottom-center slide navigation pill (`SlideControls`) for camera-based decks.
 *
 * Surfaces `Prev`, active slide indicator (`1 / N · Title`), `Next`, optional
 * caption, and an `Overview` / `Present Slides` toggle whenever a diagram
 * defines `slides[]`. Uses descriptive `aria-label` attributes so automated
 * browser checks drive navigation without brittle CSS selectors.
 */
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
}

export function SlideControls({
  slides,
  activeIndex,
  viewMode,
  onPrev,
  onNext,
  onToggleMode,
  onFocusActive,
}: SlideControlsProps) {
  const activeSlide = slides[activeIndex];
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
      {isSlides && activeSlide.caption ? (
        <div
          data-dmd-slide-caption="true"
          className="max-w-xl rounded-md border border-slate-200 bg-white/95 px-3 py-1.5 text-center text-xs text-slate-700 shadow-xs"
        >
          {activeSlide.caption}
        </div>
      ) : null}

      <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white/95 px-2 py-1.5 shadow-sm">
        <button
          type="button"
          aria-label="Previous slide"
          disabled={isSlides && atFirst}
          onClick={onPrev}
          className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Prev
        </button>

        <button
          type="button"
          aria-label="Focus current slide"
          onClick={onFocusActive}
          className="flex max-w-[260px] items-center gap-1.5 rounded-md px-2.5 py-1 text-xs text-slate-800 hover:bg-slate-100"
        >
          <span className="shrink-0 font-mono text-[11px] font-semibold text-slate-500">
            {activeIndex + 1} / {slides.length}
          </span>
          <span className="truncate font-medium">{activeSlide.title}</span>
        </button>

        <button
          type="button"
          aria-label="Next slide"
          disabled={isSlides && atLast}
          onClick={onNext}
          className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next
        </button>

        <span className="mx-0.5 h-4 w-px bg-slate-200" aria-hidden="true" />

        <button
          type="button"
          aria-label="Toggle slide overview"
          onClick={onToggleMode}
          className={[
            'shrink-0 whitespace-nowrap rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
            isSlides
              ? 'border-slate-900 bg-slate-900 text-white hover:bg-slate-800'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100',
          ].join(' ')}
        >
          {isSlides ? 'Overview' : 'Present Slides'}
        </button>
      </div>
    </Panel>
  );
}
