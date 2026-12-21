/**
 * Top-level DrawMyDiagram workspace hosting the switcher, canvas, and drawers.
 *
 * Converts schema-validated `DiagramDocument` records into React Flow nodes
 * and edges ordered topologically by `parentId` depth, wires all custom node
 * and edge registries, manages diagram switching, Slide View camera framing
 * with `opacity: 0.06` dimming, keyboard shortcuts, motion pause, DevTools,
 * and the `DetailDrawer`.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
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
import type { DiagramDocument, DetailPayload, DiagramNodeSpec } from './types';
import { REGISTERED_DIAGRAMS } from './diagramRegistry';
import { nodeTypes } from './010-nodes';
import type { AppNode } from './010-nodes/BaseCardNode';
import { edgeTypes } from './020-edges';
import type { AppEdge } from './020-edges/EdgeWithButton';
import { NodeSearch, SlideControls, ZoomSelect, ZoomSlider } from './030-controls';
import { DevTools } from './040-misc/DevTools';
import { DetailDrawer } from './040-misc/DetailDrawer';
import { InteractionContext } from './interactionContext';
import { getToneStyle } from './tones';

const DIMMED_OPACITY = 0.06;

function expandTargetIds(targetIds: string[], nodes: DiagramNodeSpec[]): Set<string> {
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

function buildFlowGraph(doc: DiagramDocument): { nodes: AppNode[]; edges: AppEdge[] } {
  // React Flow requires every ancestor to precede its descendants when parentId is set.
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
      labelStyle: isStandard ? { fontSize: 10, fontFamily: 'ui-monospace, monospace', fill: '#334155' } : undefined,
      labelBgStyle: isStandard ? { fill: '#ffffff', fillOpacity: 0.92 } : undefined,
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

function DiagramWorkspace({
  selectedId,
  onSelectDiagram,
}: {
  selectedId: string;
  onSelectDiagram: (id: string) => void;
}) {
  const activeEntry =
    REGISTERED_DIAGRAMS.find((entry) => entry.doc.id === selectedId) ?? REGISTERED_DIAGRAMS[0];
  const activeDoc = activeEntry?.doc;

  const initial = useMemo(
    () => (activeDoc ? buildFlowGraph(activeDoc) : { nodes: [], edges: [] }),
    [activeDoc]
  );

  const [nodes, setNodes, onNodesChange] = useNodesState<AppNode>(initial.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<AppEdge>(initial.edges);
  const [animationsEnabled, setAnimationsEnabled] = useState(true);
  const [showDevTools, setShowDevTools] = useState(false);
  const [detail, setDetail] = useState<DetailPayload | null>(null);
  const slides = activeDoc?.slides ?? [];
  const hasSlides = slides.length > 0;
  const [viewMode, setViewMode] = useState<'overview' | 'slides'>(
    activeDoc?.initialView === 'slides' && hasSlides ? 'slides' : 'overview'
  );
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const { fitView } = useReactFlow();

  const focusSlide = useCallback(
    (index: number, duration: number) => {
      const targetSlide = slides[index];
      if (!targetSlide) return;
      fitView({
        nodes: targetSlide.targetIds.map((id) => ({ id })),
        padding: 0.24,
        duration,
      });
    },
    [slides, fitView]
  );

  // Reset graph, detail drawer, and initial camera whenever the selected document changes.
  useEffect(() => {
    const nextHasSlides = (activeDoc?.slides?.length ?? 0) > 0;
    const nextMode: 'overview' | 'slides' =
      activeDoc?.initialView === 'slides' && nextHasSlides ? 'slides' : 'overview';

    setNodes(initial.nodes);
    setEdges(initial.edges);
    setDetail(null);
    setActiveSlideIndex(0);
    setViewMode(nextMode);

    // Double-rAF + short fallback lets React Flow measure newly switched nodes before focusing Slide 1.
    let innerFrame = 0;
    const outerFrame = requestAnimationFrame(() => {
      innerFrame = requestAnimationFrame(() => {
        if (nextMode === 'slides' && activeDoc?.slides?.[0]) {
          fitView({
            nodes: activeDoc.slides[0].targetIds.map((id) => ({ id })),
            padding: 0.24,
            duration: 0,
          });
        } else {
          fitView({ padding: 0.14, duration: 0 });
        }
      });
    });
    const timer = window.setTimeout(() => {
      if (nextMode === 'slides' && activeDoc?.slides?.[0]) {
        fitView({
          nodes: activeDoc.slides[0].targetIds.map((id) => ({ id })),
          padding: 0.24,
          duration: 0,
        });
      }
    }, 120);
    return () => {
      cancelAnimationFrame(outerFrame);
      cancelAnimationFrame(innerFrame);
      window.clearTimeout(timer);
    };
  }, [activeDoc, initial, setNodes, setEdges, fitView]);

  // Apply Slide View dimming in place so switching slides preserves user-dragged coordinates.
  const activeNodeIds = useMemo(() => {
    if (!activeDoc || viewMode !== 'slides') return null;
    const slide = slides[activeSlideIndex];
    if (!slide) return null;
    return expandTargetIds(slide.targetIds, activeDoc.nodes);
  }, [activeDoc, viewMode, slides, activeSlideIndex]);

  useEffect(() => {
    setNodes((prev) =>
      prev.map((node) => {
        const dimmed = activeNodeIds !== null && !activeNodeIds.has(node.id);
        return {
          ...node,
          style: {
            ...node.style,
            opacity: dimmed ? DIMMED_OPACITY : 1,
            pointerEvents: dimmed ? 'none' : 'auto',
          },
        };
      })
    );
    setEdges((prev) =>
      prev.map((edge) => {
        const dimmed =
          activeNodeIds !== null &&
          (!activeNodeIds.has(edge.source) || !activeNodeIds.has(edge.target));
        const isStandard = (edge.data?.kind ?? 'standard') === 'standard';
        return {
          ...edge,
          style: {
            ...edge.style,
            opacity: dimmed ? DIMMED_OPACITY : 1,
            pointerEvents: dimmed ? 'none' : 'auto',
          },
          // React Flow renders standard edge labels as sibling <g> elements outside the path opacity.
          labelStyle: isStandard
            ? {
                ...edge.labelStyle,
                opacity: dimmed ? DIMMED_OPACITY : 1,
              }
            : edge.labelStyle,
          labelBgStyle: isStandard
            ? {
                ...edge.labelBgStyle,
                fillOpacity: dimmed ? DIMMED_OPACITY : 0.92,
              }
            : edge.labelBgStyle,
        };
      })
    );
  }, [activeNodeIds, setNodes, setEdges]);

  const goToSlide = useCallback(
    (index: number) => {
      if (!hasSlides) return;
      const clamped = Math.max(0, Math.min(slides.length - 1, index));
      setDetail(null);
      setViewMode('slides');
      setActiveSlideIndex(clamped);
      requestAnimationFrame(() => focusSlide(clamped, 350));
    },
    [hasSlides, slides.length, focusSlide]
  );

  const handleRequestOverview = useCallback(() => {
    setViewMode('overview');
  }, []);

  const handleToggleSlideMode = useCallback(() => {
    if (!hasSlides) return;
    setDetail(null);
    if (viewMode === 'slides') {
      setViewMode('overview');
      requestAnimationFrame(() => fitView({ padding: 0.14, duration: 300 }));
    } else {
      setViewMode('slides');
      requestAnimationFrame(() => focusSlide(activeSlideIndex, 350));
    }
  }, [hasSlides, viewMode, fitView, focusSlide, activeSlideIndex]);

  const handleFocusNode = useCallback(
    (nodeId: string) => {
      if (!activeDoc || viewMode !== 'slides' || !hasSlides) return;
      const slideIdx = slides.findIndex((slide) =>
        expandTargetIds(slide.targetIds, activeDoc.nodes).has(nodeId)
      );
      if (slideIdx >= 0) {
        setActiveSlideIndex(slideIdx);
      } else {
        setViewMode('overview');
      }
    },
    [activeDoc, viewMode, hasSlides, slides]
  );

  useEffect(() => {
    if (!hasSlides) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const activeEl = document.activeElement as HTMLElement | null;
      const tag = activeEl?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        activeEl?.isContentEditable
      ) {
        return;
      }

      if (event.key === 'ArrowRight') {
        event.preventDefault();
        if (viewMode === 'overview') {
          goToSlide(activeSlideIndex);
        } else if (activeSlideIndex < slides.length - 1) {
          goToSlide(activeSlideIndex + 1);
        }
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        if (viewMode === 'overview') {
          goToSlide(activeSlideIndex);
        } else if (activeSlideIndex > 0) {
          goToSlide(activeSlideIndex - 1);
        }
      } else if (event.key === 'Escape' && viewMode === 'slides') {
        event.preventDefault();
        setViewMode('overview');
        requestAnimationFrame(() => fitView({ padding: 0.14, duration: 300 }));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hasSlides, viewMode, activeSlideIndex, slides.length, goToSlide, fitView]);

  const onNodeClick = useCallback((_: unknown, node: AppNode) => {
    if (activeNodeIds !== null && !activeNodeIds.has(node.id)) return;
    setDetail({
      title: node.data.title,
      category: node.data.kind,
      subtitle: node.data.subtitle,
      tone: node.data.tone,
      status: node.data.status,
      tag: node.data.tag,
      metric: node.data.metric,
      details: node.data.details,
    });
  }, [activeNodeIds]);

  const contextValue = useMemo(
    () => ({
      animationsEnabled,
      onSelectDetail: setDetail,
      selectedDetailTitle: detail?.title ?? null,
      onRequestOverview: handleRequestOverview,
      onFocusNode: handleFocusNode,
    }),
    [animationsEnabled, detail, handleRequestOverview, handleFocusNode]
  );

  if (!activeDoc) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-sm text-slate-600">
        No diagram JSON files found in <code>030-diagrams/</code>.
      </div>
    );
  }

  return (
    <InteractionContext.Provider value={contextValue}>
      <div
        className={[
          'flex h-full w-full flex-col overflow-hidden',
          animationsEnabled ? '' : 'dmd-paused',
        ].join(' ')}
      >
        <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="font-mono text-xs font-bold tracking-tight text-slate-900">
              DrawMyDiagram
            </span>
            <span className="h-4 w-px bg-slate-200" aria-hidden="true" />
            <select
              aria-label="Select diagram"
              value={activeDoc.id}
              onChange={(e) => onSelectDiagram(e.target.value)}
              className="rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800 focus:border-slate-500 focus:outline-none"
            >
              {REGISTERED_DIAGRAMS.map(({ doc }) => (
                <option key={doc.id} value={doc.id}>
                  {doc.title}
                </option>
              ))}
            </select>
            {activeDoc.subtitle ? (
              <span className="hidden truncate text-xs text-slate-500 lg:inline">
                {activeDoc.subtitle}
              </span>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <NodeSearch nodes={activeDoc.nodes} />
            <button
              type="button"
              aria-label="Toggle animations"
              onClick={() => setAnimationsEnabled((prev) => !prev)}
              className={[
                'shrink-0 whitespace-nowrap rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
                animationsEnabled
                  ? 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                  : 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100',
              ].join(' ')}
            >
              {animationsEnabled ? 'Pause Motion' : 'Resume Motion'}
            </button>
            <button
              type="button"
              aria-label="Toggle DevTools"
              onClick={() => setShowDevTools((prev) => !prev)}
              className={[
                'shrink-0 whitespace-nowrap rounded-md border px-2.5 py-1 font-mono text-xs font-medium transition-colors',
                showDevTools
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100',
              ].join(' ')}
            >
              DevTools
            </button>
          </div>
        </header>

        <div className="relative flex min-h-0 flex-1">
          <div className="relative h-full min-w-0 flex-1">
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onNodeClick={onNodeClick}
              onPaneClick={() => setDetail(null)}
              minZoom={hasSlides ? 0.1 : 0.2}
              maxZoom={hasSlides ? 2.5 : 2.0}
              fitView
              fitViewOptions={{ padding: 0.14 }}
              proOptions={{ hideAttribution: true }}
            >
              <Background variant={BackgroundVariant.Dots} gap={18} size={1} color="#cbd5e1" />
              <MiniMap
                pannable
                zoomable
                nodeColor={(n) => {
                  const data = n.data as AppNode['data'];
                  if (data.kind === 'labeledGroup') return '#e2e8f0';
                  return getToneStyle(data.tone).stroke;
                }}
                className="!border !border-slate-200 !bg-white/90"
              />
              <Panel
                position="bottom-left"
                className="flex items-center gap-2 rounded-md border border-slate-200 bg-white/95 px-2 py-1.5 shadow-xs"
              >
                <ZoomSlider />
                <span className="h-4 w-px bg-slate-200" aria-hidden="true" />
                <ZoomSelect />
              </Panel>
              {hasSlides ? (
                <SlideControls
                  slides={slides}
                  activeIndex={activeSlideIndex}
                  viewMode={viewMode}
                  onPrev={() =>
                    goToSlide(viewMode === 'overview' ? activeSlideIndex : activeSlideIndex - 1)
                  }
                  onNext={() =>
                    goToSlide(viewMode === 'overview' ? activeSlideIndex : activeSlideIndex + 1)
                  }
                  onToggleMode={handleToggleSlideMode}
                  onFocusActive={() => goToSlide(activeSlideIndex)}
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

export function App() {
  const defaultId = REGISTERED_DIAGRAMS[0]?.doc.id ?? '';
  const [selectedId, setSelectedId] = useState(defaultId);

  return (
    <ReactFlowProvider>
      <DiagramWorkspace selectedId={selectedId} onSelectDiagram={setSelectedId} />
    </ReactFlowProvider>
  );
}
