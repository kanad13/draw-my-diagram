/**
 * Top-level DrawMyDiagram workspace hosting the switcher, canvas, and drawers.
 *
 * Architectural Purpose:
 *   Converts schema-validated `DiagramDocument` records into interactive React
 *   Flow graphs, coordinates dual-theme tokens and motion preferences, and
 *   mounts navigation controls, DevTools, and `DetailDrawer`.
 *
 * Approach & Invariants:
 *   Orders nodes topologically by `parentId` depth before passing them to React
 *   Flow. Hides cards that a later reveal step shows, and dims other non-active
 *   elements to `0.06` in Slide View and `0.35` on 1-hop Overview hover. Follows
 *   browser history, so Back returns to the earlier diagram, slide, and step. Caps Slide View `fitView` auto-zoom at `SLIDE_FIT_MAX_ZOOM`
 *   so single-card slides and top appendices clear the top-center banner. Enforces
 *   the deterministic `Escape` stack (`shortcuts` or `about` popup ->
 *   `DetailDrawer` -> `DevTools` -> Slide View exit).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  MarkerType,
  MiniMap,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
} from '@xyflow/react';
import type { DiagramDocument, DetailPayload } from './types';
import { REGISTERED_DIAGRAMS, getDiagramTitle } from './diagramRegistry';
import { nodeTypes } from './010-nodes';
import type { AppNode } from './010-nodes/BaseCardNode';
import { edgeTypes } from './020-edges';
import type { AppEdge } from './020-edges/EdgeWithButton';
import { NodeSearch, SlideControls, ZoomSelect, ZoomSlider } from './030-controls';
import { DevTools } from './040-misc/DevTools';
import { AboutPanel } from './040-misc/AboutPanel';
import { DetailDrawer } from './040-misc/DetailDrawer';
import { InteractionContext, buildNodeDetail } from './interactionContext';
import { countSteps, expandTargetIds, findRevealStep, movePosition, splitByReveal } from './slideNavigation';
import type { DeckPosition } from './slideNavigation';
import { getToneStyle } from './tones';
import { getDefaultLocation, parseLocation, readReturnTo, writeLocation } from './viewerLocation';
import type { ViewMode, ViewerLocation } from './viewerLocation';
import { useTheme } from './theme';
import type { ThemePreference } from './theme';

const SLIDE_DIMMED_OPACITY = 0.06;
// Cap Slide View auto-zoom so single-card slides and top appendices clear the top banner.
const SLIDE_FIT_MAX_ZOOM = 1.75;
const HOVER_DIMMED_OPACITY = 0.35;
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

const THEME_LABELS: Record<ThemePreference, string> = {
  system: 'Theme: System',
  light: 'Theme: Light',
  dark: 'Theme: Dark',
};

const ARIA_LABEL_CONFIG = {
  'node.a11yDescription.default':
    'Press Enter or Space to inspect a node. Press Escape to close details.',
  'node.a11yDescription.keyboardDisabled':
    'Press Enter or Space to inspect a node. Arrow keys navigate slides while presenting.',
  'node.a11yDescription.ariaLiveMessage': ({
    direction,
    x,
    y,
  }: {
    direction: string;
    x: number;
    y: number;
  }) => `Moved selected node ${direction}. New position, x: ${Math.round(x)}, y: ${Math.round(y)}.`,
  'edge.a11yDescription.default': 'Press Enter or Space to select an edge.',
  'controls.ariaLabel': 'Canvas controls',
  'minimap.ariaLabel': 'Diagram overview minimap',
  'handle.ariaLabel': 'Connection handle',
};

/**
 * Reads the operating system `prefers-reduced-motion: reduce` media query safely.
 *
 * @returns `true` when reduced motion is preferred and `matchMedia` is available.
 */
function getPrefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(REDUCED_MOTION_QUERY).matches
    : false;
}

/**
 * Computes the 1-hop neighborhood of a hovered node for Overview highlighting.
 *
 * Includes ancestor `labeledGroup` containers so highlighted leaf cards keep
 * legible boundary context while unrelated nodes dim.
 *
 * @param hoveredId - ID of the currently hovered non-group node.
 * @param doc - Active diagram document containing nodes and edges.
 * @returns Sets of active node IDs and active incident edge IDs.
 */
function computeHoverActiveIds(
  hoveredId: string,
  doc: DiagramDocument
): { nodes: Set<string>; edges: Set<string> } {
  const byId = new Map(doc.nodes.map((n) => [n.id, n]));
  const activeNodes = new Set<string>([hoveredId]);
  const activeEdges = new Set<string>();

  for (const edge of doc.edges) {
    if (edge.source === hoveredId || edge.target === hoveredId) {
      activeEdges.add(edge.id);
      activeNodes.add(edge.source);
      activeNodes.add(edge.target);
    }
  }

  // Keep ancestor labeledGroup frames readable around highlighted leaf cards.
  const queue = [...activeNodes];
  while (queue.length > 0) {
    const cur = queue.pop()!;
    const parentId = byId.get(cur)?.parentId;
    if (parentId && byId.has(parentId) && !activeNodes.has(parentId)) {
      activeNodes.add(parentId);
      queue.push(parentId);
    }
  }

  return { nodes: activeNodes, edges: activeEdges };
}

/**
 * Converts a schema-validated diagram document into React Flow nodes and edges.
 *
 * Sorts nodes by `parentId` depth (with groups before siblings) because React
 * Flow requires every parent node to precede its descendants.
 *
 * @param doc - Active diagram document from the build-time registry.
 * @returns Ordered `nodes` and styled `edges` ready for `<ReactFlow>`.
 */
function buildFlowGraph(doc: DiagramDocument): { nodes: AppNode[]; edges: AppEdge[] } {
  const byId = new Map(doc.nodes.map((n) => [n.id, n]));
  const depthCache = new Map<string, number>();
  const getDepth = (id: string, visiting = new Set<string>()): number => {
    if (depthCache.has(id)) return depthCache.get(id)!;
    if (visiting.has(id)) return 0;
    visiting.add(id);
    const parentId = byId.get(id)?.parentId;
    const depth = parentId && byId.has(parentId) ? getDepth(parentId, visiting) + 1 : 0;
    depthCache.set(id, depth);
    return depth;
  };
  const orderedSpecs = [...doc.nodes].sort((a, b) => {
    const dDiff = getDepth(a.id) - getDepth(b.id);
    if (dDiff !== 0) return dDiff;
    const aGroup = a.kind === 'labeledGroup' ? 0 : 1;
    const bGroup = b.kind === 'labeledGroup' ? 0 : 1;
    return aGroup - bGroup;
  });

  const nodes: AppNode[] = orderedSpecs.map((spec) => {
    const isGroup = spec.kind === 'labeledGroup';
    const depth = getDepth(spec.id);
    return {
      id: spec.id,
      type: spec.kind,
      position: spec.position ?? { x: 0, y: 0 },
      parentId: spec.parentId,
      extent: spec.parentId ? 'parent' : undefined,
      zIndex: isGroup ? depth : depth + 2,
      style: {
        width: spec.width ?? (isGroup ? 360 : 230),
        height: spec.height ?? (isGroup ? 200 : 96),
      },
      data: {
        ...spec,
        diagramDirection: doc.direction,
      },
    };
  });

  const edges: AppEdge[] = doc.edges.map((spec) => {
    const toneStyle = getToneStyle(spec.tone);
    const kind = spec.kind ?? 'standard';
    const isStandard = kind === 'standard';
    return {
      id: spec.id,
      source: spec.source,
      target: spec.target,
      sourceHandle: spec.sourceHandle,
      targetHandle: spec.targetHandle,
      type: isStandard ? 'smoothstep' : kind,
      label: isStandard ? spec.label : undefined,
      labelStyle: isStandard
        ? { fontSize: 10, fontFamily: 'ui-monospace, monospace', fill: 'var(--dmd-edge-label-text)' }
        : undefined,
      labelBgStyle: isStandard
        ? { fill: 'var(--dmd-edge-label-bg)', fillOpacity: 0.92 }
        : undefined,
      labelBgPadding: isStandard ? [4, 2] : undefined,
      labelBgBorderRadius: isStandard ? 4 : undefined,
      style: isStandard
        ? {
            stroke: toneStyle.stroke,
            strokeWidth: 1.75,
            strokeDasharray: spec.dashed ? '6 4' : undefined,
          }
        : undefined,
      markerEnd: {
        type: MarkerType.ArrowClosed,
        width: 14,
        height: 14,
        color: toneStyle.stroke,
      },
      data: { ...spec },
    };
  });

  return { nodes, edges };
}

/**
 * Renders the interactive canvas workspace for the requested location.
 *
 * @param props - Requested location and navigation callbacks.
 * @param props.request - Location to show; a new object always moves the viewer there.
 * @param props.returnTo - Diagram that linked here, or `null`.
 * @param props.onOpenDiagram - Callback that opens a diagram, with `true` when a link opened it.
 * @returns Full-viewport header, React Flow canvas, controls, and detail drawer.
 */
function DiagramWorkspace({
  request,
  returnTo,
  onOpenDiagram,
}: {
  request: ViewerLocation;
  returnTo: string | null;
  onOpenDiagram: (id: string, viaLink?: boolean) => void;
}) {
  const activeEntry =
    REGISTERED_DIAGRAMS.find((entry) => entry.doc.id === request.diagramId) ?? REGISTERED_DIAGRAMS[0];
  const activeDoc = activeEntry?.doc;
  const { preference, resolvedTheme, cyclePreference } = useTheme();

  const initial = useMemo(
    () => (activeDoc ? buildFlowGraph(activeDoc) : { nodes: [], edges: [] }),
    [activeDoc]
  );

  const [nodes, setNodes, onNodesChange] = useNodesState<AppNode>(initial.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<AppEdge>(initial.edges);
  const [animationsEnabled, setAnimationsEnabled] = useState(() => !getPrefersReducedMotion());
  const motionOverrideRef = useRef(false);
  const [showDevTools, setShowDevTools] = useState(false);
  // The info and shortcuts popups share one corner, so only one can be open.
  const [openPopup, setOpenPopup] = useState<'shortcuts' | 'about' | null>(null);
  const [showMiniMap, setShowMiniMap] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 900 : true
  );
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [detail, setDetail] = useState<DetailPayload | null>(null);
  const slides = activeDoc?.slides ?? [];
  const hasSlides = slides.length > 0;
  const [viewMode, setViewMode] = useState<ViewMode>(request.viewMode);
  const [position, setPosition] = useState<DeckPosition>(request.position);
  // Adopting a new request during render keeps the old slide out of the new diagram's address.
  const [shownRequest, setShownRequest] = useState(request);
  if (request !== shownRequest) {
    setShownRequest(request);
    setViewMode(request.viewMode);
    setPosition(request.position);
  }
  const activeSlideIndex = position.slide;
  const { fitView } = useReactFlow();

  // Keep animations synced with live OS prefers-reduced-motion until user overrides.
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mql = window.matchMedia(REDUCED_MOTION_QUERY);
    const onChange = (event: MediaQueryListEvent) => {
      if (!motionOverrideRef.current) {
        setAnimationsEnabled(!event.matches);
      }
    };
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  const animDuration = useCallback(
    (ms: number) => (animationsEnabled ? ms : 0),
    [animationsEnabled]
  );

  const handleToggleMotion = useCallback(() => {
    motionOverrideRef.current = true;
    setAnimationsEnabled((prev) => !prev);
  }, []);

  const focusSlide = useCallback(
    (index: number, duration: number) => {
      const targetSlide = slides[index];
      if (!targetSlide) return;
      fitView({
        nodes: targetSlide.targetIds.map((id) => ({ id })),
        padding: 0.24,
        maxZoom: SLIDE_FIT_MAX_ZOOM,
        duration: animDuration(duration),
      });
    },
    [slides, fitView, animDuration]
  );

  useEffect(() => {
    const nextSlide =
      request.viewMode === 'slides' ? activeDoc?.slides?.[request.position.slide] : undefined;

    setNodes(initial.nodes);
    setEdges(initial.edges);
    setDetail(null);
    setHoveredNodeId(null);

    // Double-rAF + short fallback lets React Flow measure newly switched nodes before focusing the slide.
    let innerFrame = 0;
    const outerFrame = requestAnimationFrame(() => {
      innerFrame = requestAnimationFrame(() => {
        if (nextSlide) {
          fitView({
            nodes: nextSlide.targetIds.map((id) => ({ id })),
            padding: 0.24,
            maxZoom: SLIDE_FIT_MAX_ZOOM,
            duration: 0,
          });
        } else {
          fitView({ padding: 0.14, duration: 0 });
        }
      });
    });
    const timer = window.setTimeout(() => {
      if (nextSlide) {
        fitView({
          nodes: nextSlide.targetIds.map((id) => ({ id })),
          padding: 0.24,
          maxZoom: SLIDE_FIT_MAX_ZOOM,
          duration: 0,
        });
      }
    }, 120);
    return () => {
      cancelAnimationFrame(outerFrame);
      cancelAnimationFrame(innerFrame);
      window.clearTimeout(timer);
    };
  }, [activeDoc, initial, request, setNodes, setEdges, fitView]);

  // Moves inside a diagram update the address in place, so Back leaves the diagram in one press.
  useEffect(() => {
    if (activeDoc) writeLocation('replace', { diagramId: activeDoc.id, viewMode, position });
  }, [activeDoc, viewMode, position]);

  const reveal = useMemo(() => {
    if (!activeDoc || viewMode !== 'slides') return null;
    const slide = slides[position.slide];
    if (!slide) return null;
    return splitByReveal(slide, position.step, activeDoc.nodes);
  }, [activeDoc, viewMode, slides, position]);
  const activeNodeIds = reveal?.shown ?? null;

  const hoverActive = useMemo(() => {
    if (!activeDoc || viewMode !== 'overview' || !hoveredNodeId) return null;
    return computeHoverActiveIds(hoveredNodeId, activeDoc);
  }, [activeDoc, viewMode, hoveredNodeId]);

  useEffect(() => {
    setNodes((prev) =>
      prev.map((node) => {
        const upcoming = reveal?.upcoming.has(node.id) ?? false;
        const slideDimmed = reveal !== null && !reveal.shown.has(node.id);
        const hoverDimmed =
          !slideDimmed && hoverActive !== null && !hoverActive.nodes.has(node.id);
        const opacity = upcoming
          ? 0
          : slideDimmed
            ? SLIDE_DIMMED_OPACITY
            : hoverDimmed
              ? HOVER_DIMMED_OPACITY
              : 1;
        return {
          ...node,
          style: {
            ...node.style,
            opacity,
            // `visibility` also removes an upcoming card from focus and screen readers. The `hidden`
            // flag would drop it from `fitView`, and the camera would then move at every step.
            visibility: upcoming ? 'hidden' : 'visible',
            pointerEvents: slideDimmed ? 'none' : 'auto',
          },
        };
      })
    );
    setEdges((prev) =>
      prev.map((edge) => {
        const upcoming =
          reveal !== null && (reveal.upcoming.has(edge.source) || reveal.upcoming.has(edge.target));
        const slideDimmed =
          reveal !== null && (!reveal.shown.has(edge.source) || !reveal.shown.has(edge.target));
        const hoverDimmed =
          !slideDimmed && hoverActive !== null && !hoverActive.edges.has(edge.id);
        const opacity = slideDimmed
          ? SLIDE_DIMMED_OPACITY
          : hoverDimmed
            ? HOVER_DIMMED_OPACITY
            : 1;
        const isStandard = (edge.data?.kind ?? 'standard') === 'standard';
        return {
          ...edge,
          // Removes the line, its label, its button, and its moving dot together.
          hidden: upcoming,
          style: {
            ...edge.style,
            opacity,
            pointerEvents: slideDimmed ? 'none' : 'auto',
          },
          // React Flow renders standard edge labels as sibling <g> elements outside the path opacity.
          labelStyle: isStandard
            ? {
                ...edge.labelStyle,
                opacity,
              }
            : edge.labelStyle,
          labelBgStyle: isStandard
            ? {
                ...edge.labelBgStyle,
                fillOpacity: slideDimmed ? SLIDE_DIMMED_OPACITY : hoverDimmed ? 0.35 : 0.92,
              }
            : edge.labelBgStyle,
        };
      })
    );
  }, [reveal, hoverActive, setNodes, setEdges]);

  const goToPosition = useCallback(
    (next: DeckPosition) => {
      if (!hasSlides) return;
      const slide = Math.max(0, Math.min(slides.length - 1, next.slide));
      const step = Math.max(0, Math.min(countSteps(slides[slide]) - 1, next.step));
      setDetail(null);
      setHoveredNodeId(null);
      setViewMode('slides');
      setPosition({ slide, step });
      requestAnimationFrame(() => focusSlide(slide, 350));
    },
    [hasSlides, slides, focusSlide]
  );

  const goToSlide = useCallback((slide: number) => goToPosition({ slide, step: 0 }), [goToPosition]);

  // From Overview, the first press resumes the deck where the presenter left it.
  const moveBy = useCallback(
    (direction: 1 | -1) => {
      const next = viewMode === 'overview' ? position : movePosition(slides, position, direction);
      if (next) goToPosition(next);
    },
    [viewMode, position, slides, goToPosition]
  );

  const handleRequestOverview = useCallback(() => {
    setViewMode('overview');
  }, []);

  const handleToggleSlideMode = useCallback(() => {
    if (!hasSlides) return;
    setDetail(null);
    setHoveredNodeId(null);
    if (viewMode === 'slides') {
      setViewMode('overview');
      requestAnimationFrame(() => fitView({ padding: 0.14, duration: animDuration(300) }));
    } else {
      setViewMode('slides');
      requestAnimationFrame(() => focusSlide(activeSlideIndex, 350));
    }
  }, [hasSlides, viewMode, fitView, focusSlide, activeSlideIndex, animDuration]);

  const handleFocusNode = useCallback(
    (nodeId: string) => {
      if (!activeDoc || viewMode !== 'slides' || !hasSlides) return;
      const slideIdx = slides.findIndex((slide) =>
        expandTargetIds(slide.targetIds, activeDoc.nodes).has(nodeId)
      );
      if (slideIdx >= 0) {
        setPosition({ slide: slideIdx, step: findRevealStep(nodeId, slides[slideIdx], activeDoc.nodes) });
      } else {
        setViewMode('overview');
      }
    },
    [activeDoc, viewMode, hasSlides, slides]
  );

  // Unified keyboard handler: layered Escape stack, search focus, fit view, help, and slide keys.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const activeEl = document.activeElement as HTMLElement | null;
      const tag = activeEl?.tagName;
      const inFormControl =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        Boolean(activeEl?.isContentEditable);

      if (event.key === 'Escape') {
        if (inFormControl) return;
        if (openPopup) {
          event.preventDefault();
          setOpenPopup(null);
        } else if (detail) {
          event.preventDefault();
          setDetail(null);
        } else if (showDevTools) {
          event.preventDefault();
          setShowDevTools(false);
        } else if (hasSlides && viewMode === 'slides') {
          event.preventDefault();
          setViewMode('overview');
          requestAnimationFrame(() => fitView({ padding: 0.14, duration: animDuration(300) }));
        }
        return;
      }

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        const searchEl = document.querySelector<HTMLInputElement>('input[aria-label="Search nodes"]');
        searchEl?.focus();
        return;
      }

      if (inFormControl) return;

      if (event.key === '/') {
        event.preventDefault();
        const searchEl = document.querySelector<HTMLInputElement>('input[aria-label="Search nodes"]');
        searchEl?.focus();
        return;
      }

      if (event.key === '?') {
        event.preventDefault();
        setOpenPopup((prev) => (prev === 'shortcuts' ? null : 'shortcuts'));
        return;
      }

      if (event.key === '0') {
        event.preventDefault();
        setViewMode('overview');
        requestAnimationFrame(() => fitView({ padding: 0.14, duration: animDuration(250) }));
        return;
      }

      if (!hasSlides) return;

      if (event.key === 'ArrowRight') {
        event.preventDefault();
        moveBy(1);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        moveBy(-1);
      } else if (event.key === 'Home') {
        event.preventDefault();
        goToSlide(0);
      } else if (event.key === 'End') {
        event.preventDefault();
        goToSlide(slides.length - 1);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    openPopup,
    detail,
    showDevTools,
    hasSlides,
    viewMode,
    slides.length,
    goToSlide,
    moveBy,
    fitView,
    animDuration,
  ]);

  const onNodeClick = useCallback(
    (_: unknown, node: AppNode) => {
      if (activeNodeIds !== null && !activeNodeIds.has(node.id)) return;
      setDetail(buildNodeDetail(node.data));
    },
    [activeNodeIds]
  );

  const contextValue = useMemo(
    () => ({
      animationsEnabled,
      onSelectDetail: setDetail,
      selectedDetailTitle: detail?.title ?? null,
      onRequestOverview: handleRequestOverview,
      onFocusNode: handleFocusNode,
      onOpenDiagram: (id: string) => onOpenDiagram(id, true),
    }),
    [animationsEnabled, detail, handleRequestOverview, handleFocusNode, onOpenDiagram]
  );

  const activeSlide = hasSlides ? slides[activeSlideIndex] : null;
  const liveAnnouncement =
    viewMode === 'slides' && activeSlide
      ? [
          `Slide ${activeSlideIndex + 1} of ${slides.length}: ${activeSlide.title}`,
          activeSlide.steps ? `Step ${position.step + 1} of ${activeSlide.steps.length}` : '',
          activeSlide.steps?.[position.step]?.caption ?? '',
        ]
          .filter(Boolean)
          .join('. ')
      : '';

  if (!activeDoc) return null;

  return (
    <InteractionContext.Provider value={contextValue}>
      <div
        className={[
          'flex h-full w-full flex-col overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100',
          animationsEnabled ? '' : 'dmd-paused',
        ].join(' ')}
      >
        <div className="sr-only" aria-live="polite" data-dmd-live-region="true">
          {liveAnnouncement}
        </div>

        <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex min-w-0 items-center gap-3">
            <span className="font-mono text-xs font-bold tracking-tight text-slate-900 dark:text-slate-100">
              DrawMyDiagram
            </span>
            <span className="h-4 w-px bg-slate-200 dark:bg-slate-700" aria-hidden="true" />
            <select
              aria-label="Select diagram"
              value={activeDoc.id}
              onChange={(e) => onOpenDiagram(e.target.value)}
              className="rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800 focus-visible:border-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            >
              {REGISTERED_DIAGRAMS.map(({ doc }) => (
                <option key={doc.id} value={doc.id}>
                  {doc.title}
                </option>
              ))}
            </select>
            {activeDoc.subtitle ? (
              <span className="hidden truncate text-xs text-slate-500 lg:inline dark:text-slate-400">
                {activeDoc.subtitle}
              </span>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <NodeSearch nodes={activeDoc.nodes} />
            <button
              type="button"
              aria-label="Cycle color theme"
              onClick={cyclePreference}
              className="shrink-0 whitespace-nowrap rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {THEME_LABELS[preference]}
            </button>
            <button
              type="button"
              aria-label="Toggle animations"
              onClick={handleToggleMotion}
              className={[
                'shrink-0 whitespace-nowrap rounded-md border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                animationsEnabled
                  ? 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                  : 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-400/60 dark:bg-amber-500/20 dark:text-amber-200 dark:hover:bg-amber-500/30',
              ].join(' ')}
            >
              {animationsEnabled ? 'Pause Motion' : 'Resume Motion'}
            </button>
            <button
              type="button"
              aria-label="Toggle DevTools"
              onClick={() => setShowDevTools((prev) => !prev)}
              className={[
                'shrink-0 whitespace-nowrap rounded-md border px-2.5 py-1 font-mono text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                showDevTools
                  ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700',
              ].join(' ')}
            >
              DevTools
            </button>
          </div>
        </header>

        <div className="relative flex min-h-0 flex-1">
          <div className="@container relative h-full min-w-0 flex-1">
            <ReactFlow
              colorMode={resolvedTheme}
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onNodeClick={onNodeClick}
              onNodeMouseEnter={(_, node) => {
                if (node.data.kind !== 'labeledGroup') setHoveredNodeId(node.id);
              }}
              onNodeMouseLeave={() => setHoveredNodeId(null)}
              onPaneClick={() => {
                setDetail(null);
                setOpenPopup(null);
              }}
              disableKeyboardA11y={viewMode === 'slides'}
              ariaLabelConfig={ARIA_LABEL_CONFIG}
              minZoom={hasSlides ? 0.1 : 0.2}
              maxZoom={hasSlides ? 2.5 : 2.0}
              fitView
              fitViewOptions={{ padding: 0.14 }}
              proOptions={{ hideAttribution: true }}
            >
              <Background
                variant={BackgroundVariant.Dots}
                gap={18}
                size={1}
                color="var(--dmd-grid-dot)"
              />
              {showMiniMap ? (
                <MiniMap
                  pannable
                  zoomable
                  nodeColor={(n) => {
                    const data = n.data as AppNode['data'];
                    if (data.kind === 'labeledGroup') {
                      return resolvedTheme === 'dark' ? '#334155' : '#e2e8f0';
                    }
                    return getToneStyle(data.tone).stroke;
                  }}
                  className="!border !border-slate-200 !bg-white/90 dark:!border-slate-700 dark:!bg-slate-900/90"
                />
              ) : null}
              {returnTo && getDiagramTitle(returnTo) ? (
                <Panel position="top-left">
                  <button
                    type="button"
                    data-dmd-back="true"
                    onClick={() => window.history.back()}
                    className="max-w-60 truncate rounded-md border border-slate-300 bg-white/95 px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-slate-600 dark:bg-slate-800/95 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    &lsaquo; Back to {getDiagramTitle(returnTo)}
                  </button>
                </Panel>
              ) : null}
              <Panel
                position="bottom-left"
                className="flex flex-col items-start gap-1.5"
              >
                {openPopup === 'about' ? <AboutPanel onClose={() => setOpenPopup(null)} /> : null}
                {openPopup === 'shortcuts' ? (
                  <div
                    role="dialog"
                    aria-label="Keyboard shortcuts"
                    data-dmd-shortcuts-popover="true"
                    className="w-64 rounded-lg border border-slate-200 bg-white/95 p-3 text-xs shadow-lg backdrop-blur-xs dark:border-slate-700 dark:bg-slate-900/95"
                  >
                    <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-1.5 dark:border-slate-800">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                        Shortcuts
                      </span>
                      <button
                        type="button"
                        aria-label="Close keyboard shortcuts"
                        onClick={() => setOpenPopup(null)}
                        className="rounded px-1 font-mono text-xs text-slate-500 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-slate-400 dark:hover:bg-slate-800"
                      >
                        x
                      </button>
                    </div>
                    <dl className="space-y-1 text-[11px] text-slate-700 dark:text-slate-300">
                      <div className="flex justify-between gap-2">
                        <dt>Search nodes</dt>
                        <dd className="font-mono text-slate-500 dark:text-slate-400">/ or Cmd/Ctrl+K</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt>Fit view</dt>
                        <dd className="font-mono text-slate-500 dark:text-slate-400">0</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt>Step slides</dt>
                        <dd className="font-mono text-slate-500 dark:text-slate-400">← / →</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt>First / last slide</dt>
                        <dd className="font-mono text-slate-500 dark:text-slate-400">Home / End</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt>Show shortcuts</dt>
                        <dd className="font-mono text-slate-500 dark:text-slate-400">?</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt>Close layer / exit</dt>
                        <dd className="font-mono text-slate-500 dark:text-slate-400">Esc</dd>
                      </div>
                    </dl>
                  </div>
                ) : null}

                <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-white/95 px-2 py-1.5 shadow-xs dark:border-slate-700 dark:bg-slate-900/95">
                  {/* On a narrow canvas the slider would run under the slide bar; ZoomSelect still covers zooming. */}
                  <div className="hidden items-center gap-2 @min-[1180px]:flex">
                    <ZoomSlider />
                    <span className="h-4 w-px bg-slate-200 dark:bg-slate-700" aria-hidden="true" />
                  </div>
                  <ZoomSelect />
                  <span className="h-4 w-px bg-slate-200 dark:bg-slate-700" aria-hidden="true" />
                  <button
                    type="button"
                    aria-label="Toggle minimap"
                    aria-pressed={showMiniMap}
                    onClick={() => setShowMiniMap((prev) => !prev)}
                    className={[
                      'h-6 rounded border px-2 font-mono text-[10px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                      showMiniMap
                        ? 'border-slate-300 bg-slate-100 text-slate-900 hover:bg-slate-200 dark:border-slate-500 dark:bg-slate-700 dark:text-slate-100 dark:hover:bg-slate-600'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700',
                    ].join(' ')}
                  >
                    Map
                  </button>
                  <button
                    type="button"
                    aria-label="Toggle keyboard shortcuts"
                    aria-expanded={openPopup === 'shortcuts'}
                    onClick={() => setOpenPopup((prev) => (prev === 'shortcuts' ? null : 'shortcuts'))}
                    className={[
                      'flex h-6 w-6 items-center justify-center rounded border font-mono text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                      openPopup === 'shortcuts'
                        ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700',
                    ].join(' ')}
                  >
                    ?
                  </button>
                  <button
                    type="button"
                    aria-label="Toggle about panel"
                    aria-expanded={openPopup === 'about'}
                    onClick={() => setOpenPopup((prev) => (prev === 'about' ? null : 'about'))}
                    className={[
                      'flex h-6 w-6 items-center justify-center rounded border font-mono text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                      openPopup === 'about'
                        ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700',
                    ].join(' ')}
                  >
                    i
                  </button>
                </div>
              </Panel>
              {hasSlides ? (
                <SlideControls
                  slides={slides}
                  position={position}
                  viewMode={viewMode}
                  onPrev={() => moveBy(-1)}
                  onNext={() => moveBy(1)}
                  onToggleMode={handleToggleSlideMode}
                  onFocusActive={() => goToPosition(position)}
                  onSelectSlide={goToSlide}
                />
              ) : null}
            </ReactFlow>
            {showDevTools ? <DevTools onClose={() => setShowDevTools(false)} /> : null}
          </div>
          <DetailDrawer payload={detail} onClose={() => setDetail(null)} />
        </div>
      </div>
    </InteractionContext.Provider>
  );
}

/**
 * Chooses the location for the current address, or the first diagram by number.
 *
 * @returns Requested location, or `null` when no diagram is bundled.
 */
function readRequest(): ViewerLocation | null {
  const docs = REGISTERED_DIAGRAMS.map((entry) => entry.doc);
  const fallback = docs[0];
  if (!fallback) return null;
  return parseLocation(window.location.hash, docs) ?? getDefaultLocation(fallback);
}

/**
 * Root application component connecting browser history to the workspace.
 *
 * @returns Provider-wrapped {@link DiagramWorkspace}.
 */
export function App() {
  const [request, setRequest] = useState(readRequest);
  const [returnTo, setReturnTo] = useState(readReturnTo);

  // Covers Back, Forward, and an address that the reader edits by hand.
  useEffect(() => {
    const onPopState = () => {
      setRequest(readRequest());
      setReturnTo(readReturnTo());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const currentId = request?.diagramId ?? null;
  const openDiagram = useCallback(
    (id: string, viaLink = false) => {
      const entry = REGISTERED_DIAGRAMS.find(({ doc }) => doc.id === id);
      if (!entry) return;
      const next = getDefaultLocation(entry.doc);
      const nextReturnTo = viaLink ? currentId : null;
      writeLocation('push', next, nextReturnTo);
      setRequest(next);
      setReturnTo(nextReturnTo);
    },
    [currentId]
  );

  if (!request) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-sm text-slate-600 dark:text-slate-300">
        No diagram JSON files found in <code>030-diagrams/</code>.
      </div>
    );
  }

  return (
    <ReactFlowProvider>
      <DiagramWorkspace request={request} returnTo={returnTo} onOpenDiagram={openDiagram} />
    </ReactFlowProvider>
  );
}
