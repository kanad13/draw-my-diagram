/**
 * Pure rules for moving through slides and revealing cards step by step.
 *
 * Architectural Purpose:
 *   Keeps deck rules out of `App.tsx`, so the keyboard, slide bar, search box,
 *   and page address all agree on what each position shows.
 *
 * Approach & Invariants:
 *   A slide without `steps` has exactly one position, so older decks need no
 *   changes. A slide with `steps` opens on its first step. A target that
 *   no step lists shows from the start. A card inside a listed group follows
 *   that group unless a step lists the card itself. An edge shows with its cards
 *   unless a later step lists it in `showEdges`.
 */
import type { DiagramEdgeSpec, DiagramNodeSpec, SlideSpec } from './types';

/** Zero-based slide and reveal step. */
export interface DeckPosition {
  slide: number;
  step: number;
}

/**
 * Expands target IDs to include every card nested inside a targeted group.
 *
 * @param targetIds - Node or group IDs named by a slide.
 * @param nodes - All node specifications in the diagram.
 * @returns Every target ID plus its descendants.
 */
export function expandTargetIds(targetIds: string[], nodes: DiagramNodeSpec[]): Set<string> {
  const childrenByParent = new Map<string, string[]>();
  for (const node of nodes) {
    if (!node.parentId) continue;
    const list = childrenByParent.get(node.parentId) ?? [];
    list.push(node.id);
    childrenByParent.set(node.parentId, list);
  }

  const active = new Set<string>();
  const stack = [...targetIds];
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (active.has(id)) continue;
    active.add(id);
    const children = childrenByParent.get(id);
    if (children) stack.push(...children);
  }
  return active;
}

/**
 * Counts the positions inside one slide.
 *
 * @param slide - Slide to inspect.
 * @returns Number of steps, or `1` for a slide without steps.
 */
export function countSteps(slide: SlideSpec | undefined): number {
  return Math.max(1, slide?.steps?.length ?? 0);
}

/**
 * Finds the step that first shows a targeted node.
 *
 * @param nodeId - Targeted node ID.
 * @param slide - Slide that targets the node.
 * @param nodes - All node specifications in the diagram.
 * @returns Zero-based step index; `0` when no step lists the node or its groups.
 */
export function findRevealStep(nodeId: string, slide: SlideSpec, nodes: DiagramNodeSpec[]): number {
  const parentOf = new Map(nodes.map((n) => [n.id, n.parentId]));
  for (let id: string | undefined = nodeId; id; id = parentOf.get(id)) {
    const step = (slide.steps ?? []).findIndex((s) => s.show?.includes(id!));
    if (step >= 0) return step;
  }
  return 0;
}

/**
 * Splits a slide into cards shown now, and cards and edges still to come.
 *
 * @param slide - Active slide.
 * @param step - Zero-based active step.
 * @param nodes - All node specifications in the diagram.
 * @param edges - All edge specifications in the diagram.
 * @returns Shown and not-yet-revealed node IDs, and not-yet-revealed edge IDs.
 */
export function splitByReveal(
  slide: SlideSpec,
  step: number,
  nodes: DiagramNodeSpec[],
  edges: DiagramEdgeSpec[]
): { shown: Set<string>; upcoming: Set<string>; upcomingEdges: Set<string> } {
  const shown = new Set<string>();
  const upcoming = new Set<string>();
  for (const id of expandTargetIds(slide.targetIds, nodes)) {
    (findRevealStep(id, slide, nodes) <= step ? shown : upcoming).add(id);
  }
  const waiting = new Set((slide.steps ?? []).slice(step + 1).flatMap((s) => s.showEdges ?? []));
  const upcomingEdges = new Set(
    edges.filter((e) => waiting.has(e.id) || upcoming.has(e.source) || upcoming.has(e.target)).map((e) => e.id)
  );
  return { shown, upcoming, upcomingEdges };
}

/**
 * Finds the next or previous position in a deck.
 *
 * Stepping back into a slide lands on its last step, so `Prev` always undoes `Next`.
 *
 * @param slides - Ordered slides.
 * @param from - Current position.
 * @param direction - `1` for next or `-1` for previous.
 * @returns New position, or `null` at either end of the deck.
 */
export function movePosition(
  slides: SlideSpec[],
  from: DeckPosition,
  direction: 1 | -1
): DeckPosition | null {
  const step = from.step + direction;
  if (step >= 0 && step < countSteps(slides[from.slide])) return { slide: from.slide, step };
  const slide = from.slide + direction;
  if (slide < 0 || slide >= slides.length) return null;
  return { slide, step: direction === 1 ? 0 : countSteps(slides[slide]) - 1 };
}

/**
 * Moves an out-of-range position to the nearest valid one.
 *
 * @param slides - Ordered slides; must not be empty.
 * @param wanted - Requested position.
 * @returns Position that exists in the deck.
 */
export function clampPosition(slides: SlideSpec[], wanted: DeckPosition): DeckPosition {
  const clamp = (value: number, count: number) => Math.max(0, Math.min(count - 1, value));
  const slide = clamp(wanted.slide, slides.length);
  return { slide, step: clamp(wanted.step, countSteps(slides[slide])) };
}

/**
 * Finds the deck position that shows a searched node.
 *
 * Keeps the current slide when it targets the node, and never hides cards that
 * the presenter already revealed there.
 *
 * @param nodeId - Node to show.
 * @param slides - Ordered slides.
 * @param from - Current position.
 * @param nodes - All node specifications in the diagram.
 * @returns Position that shows the node, or `null` when no slide targets it.
 */
export function findNodePosition(
  nodeId: string,
  slides: SlideSpec[],
  from: DeckPosition,
  nodes: DiagramNodeSpec[]
): DeckPosition | null {
  const targets = (slide: SlideSpec | undefined) =>
    slide !== undefined && expandTargetIds(slide.targetIds, nodes).has(nodeId);
  if (targets(slides[from.slide])) {
    return {
      slide: from.slide,
      step: Math.max(from.step, findRevealStep(nodeId, slides[from.slide], nodes)),
    };
  }
  const slide = slides.findIndex(targets);
  return slide < 0 ? null : { slide, step: findRevealStep(nodeId, slides[slide], nodes) };
}
