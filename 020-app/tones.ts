/**
 * Closed semantic color palette tokens shared across nodes, badges, and edges.
 *
 * Centralizes Tailwind class sets and SVG hex strokes so diagram JSON stays
 * restricted to named semantic tones rather than arbitrary ad-hoc hex colors.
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
    border: 'border-slate-300',
    headerBg: 'bg-slate-100',
    headerText: 'text-slate-800',
    bg: 'bg-white',
    groupBg: 'bg-slate-100/70',
    groupBorder: 'border-slate-300',
    badgeBg: 'bg-slate-100',
    badgeText: 'text-slate-700',
    stroke: '#64748b',
    dot: '#475569',
  },
  blue: {
    border: 'border-blue-300',
    headerBg: 'bg-blue-50',
    headerText: 'text-blue-900',
    bg: 'bg-white',
    groupBg: 'bg-blue-50/50',
    groupBorder: 'border-blue-300',
    badgeBg: 'bg-blue-100',
    badgeText: 'text-blue-800',
    stroke: '#2563eb',
    dot: '#1d4ed8',
  },
  emerald: {
    border: 'border-emerald-300',
    headerBg: 'bg-emerald-50',
    headerText: 'text-emerald-900',
    bg: 'bg-white',
    groupBg: 'bg-emerald-50/50',
    groupBorder: 'border-emerald-300',
    badgeBg: 'bg-emerald-100',
    badgeText: 'text-emerald-800',
    stroke: '#059669',
    dot: '#047857',
  },
  amber: {
    border: 'border-amber-300',
    headerBg: 'bg-amber-50',
    headerText: 'text-amber-900',
    bg: 'bg-white',
    groupBg: 'bg-amber-50/50',
    groupBorder: 'border-amber-300',
    badgeBg: 'bg-amber-100',
    badgeText: 'text-amber-800',
    stroke: '#d97706',
    dot: '#b45309',
  },
  rose: {
    border: 'border-rose-300',
    headerBg: 'bg-rose-50',
    headerText: 'text-rose-900',
    bg: 'bg-white',
    groupBg: 'bg-rose-50/50',
    groupBorder: 'border-rose-300',
    badgeBg: 'bg-rose-100',
    badgeText: 'text-rose-800',
    stroke: '#e11d48',
    dot: '#be123c',
  },
  violet: {
    border: 'border-violet-300',
    headerBg: 'bg-violet-50',
    headerText: 'text-violet-900',
    bg: 'bg-white',
    groupBg: 'bg-violet-50/50',
    groupBorder: 'border-violet-300',
    badgeBg: 'bg-violet-100',
    badgeText: 'text-violet-800',
    stroke: '#7c3aed',
    dot: '#6d28d9',
  },
};

export function getToneStyle(tone?: Tone): ToneStyle {
  return TONE_STYLES[tone ?? 'neutral'];
}
