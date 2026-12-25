/**
 * Closed semantic color palette tokens shared across nodes, badges, and edges.
 *
 * Centralizes light/dark Tailwind class sets and CSS-variable SVG strokes so
 * diagram JSON stays restricted to named semantic tones rather than raw hexes.
 * Dark mode keeps card bodies opaque (`slate-800` on a `slate-900` canvas) while using
 * translucent tints on headers, badges, and group containers.
 */
import type { Tone } from './types';

export interface ToneStyle {
  border: string;
  headerBg: string;
  headerText: string;
  bg: string;
  groupBg: string;
  groupBorder: string;
  badgeBg: string;
  badgeText: string;
  stroke: string;
  dot: string;
}

export const TONE_STYLES: Record<Tone, ToneStyle> = {
  neutral: {
    border: 'border-slate-300 dark:border-slate-500/70',
    headerBg: 'bg-slate-100 dark:bg-slate-700/40',
    headerText: 'text-slate-800 dark:text-slate-100',
    bg: 'bg-white dark:bg-slate-800',
    groupBg: 'bg-slate-100/70 dark:bg-slate-800/35',
    groupBorder: 'border-slate-300 dark:border-slate-600/80',
    badgeBg: 'bg-slate-100 dark:bg-slate-700/70',
    badgeText: 'text-slate-700 dark:text-slate-200',
    stroke: 'var(--pmd-tone-neutral-stroke)',
    dot: 'var(--pmd-tone-neutral-dot)',
  },
  blue: {
    border: 'border-blue-300 dark:border-blue-400/60',
    headerBg: 'bg-blue-50 dark:bg-blue-500/15',
    headerText: 'text-blue-900 dark:text-blue-200',
    bg: 'bg-white dark:bg-slate-800',
    groupBg: 'bg-blue-50/50 dark:bg-blue-500/10',
    groupBorder: 'border-blue-300 dark:border-blue-400/50',
    badgeBg: 'bg-blue-100 dark:bg-blue-500/20',
    badgeText: 'text-blue-800 dark:text-blue-200',
    stroke: 'var(--pmd-tone-blue-stroke)',
    dot: 'var(--pmd-tone-blue-dot)',
  },
  emerald: {
    border: 'border-emerald-300 dark:border-emerald-400/60',
    headerBg: 'bg-emerald-50 dark:bg-emerald-500/15',
    headerText: 'text-emerald-900 dark:text-emerald-200',
    bg: 'bg-white dark:bg-slate-800',
    groupBg: 'bg-emerald-50/50 dark:bg-emerald-500/10',
    groupBorder: 'border-emerald-300 dark:border-emerald-400/50',
    badgeBg: 'bg-emerald-100 dark:bg-emerald-500/20',
    badgeText: 'text-emerald-800 dark:text-emerald-200',
    stroke: 'var(--pmd-tone-emerald-stroke)',
    dot: 'var(--pmd-tone-emerald-dot)',
  },
  amber: {
    border: 'border-amber-300 dark:border-amber-400/60',
    headerBg: 'bg-amber-50 dark:bg-amber-500/15',
    headerText: 'text-amber-900 dark:text-amber-200',
    bg: 'bg-white dark:bg-slate-800',
    groupBg: 'bg-amber-50/50 dark:bg-amber-500/10',
    groupBorder: 'border-amber-300 dark:border-amber-400/50',
    badgeBg: 'bg-amber-100 dark:bg-amber-500/20',
    badgeText: 'text-amber-800 dark:text-amber-200',
    stroke: 'var(--pmd-tone-amber-stroke)',
    dot: 'var(--pmd-tone-amber-dot)',
  },
  rose: {
    border: 'border-rose-300 dark:border-rose-400/60',
    headerBg: 'bg-rose-50 dark:bg-rose-500/15',
    headerText: 'text-rose-900 dark:text-rose-200',
    bg: 'bg-white dark:bg-slate-800',
    groupBg: 'bg-rose-50/50 dark:bg-rose-500/10',
    groupBorder: 'border-rose-300 dark:border-rose-400/50',
    badgeBg: 'bg-rose-100 dark:bg-rose-500/20',
    badgeText: 'text-rose-800 dark:text-rose-200',
    stroke: 'var(--pmd-tone-rose-stroke)',
    dot: 'var(--pmd-tone-rose-dot)',
  },
  violet: {
    border: 'border-violet-300 dark:border-violet-400/60',
    headerBg: 'bg-violet-50 dark:bg-violet-500/15',
    headerText: 'text-violet-900 dark:text-violet-200',
    bg: 'bg-white dark:bg-slate-800',
    groupBg: 'bg-violet-50/50 dark:bg-violet-500/10',
    groupBorder: 'border-violet-300 dark:border-violet-400/50',
    badgeBg: 'bg-violet-100 dark:bg-violet-500/20',
    badgeText: 'text-violet-800 dark:text-violet-200',
    stroke: 'var(--pmd-tone-violet-stroke)',
    dot: 'var(--pmd-tone-violet-dot)',
  },
};

/**
 * Returns the light/dark style tokens for a semantic tone.
 *
 * @param tone - Optional semantic tone name; defaults to `'neutral'`.
 * @returns Matching `ToneStyle` with Tailwind classes and CSS-variable SVG colors.
 */
export function getToneStyle(tone?: Tone): ToneStyle {
  return TONE_STYLES[tone ?? 'neutral'];
}
