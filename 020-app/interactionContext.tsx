/**
 * Shared viewer callbacks and the words that readers see for diagram terms.
 *
 * Cards, lines, and controls sit deep inside React Flow, so they reach the
 * drawer, the camera, and linked diagrams through this context. The detail
 * builders live here because a click, a key press, and a search must all show the
 * same facts.
 */
import { createContext, useContext } from 'react';
import type { DetailPayload, DiagramEdgeSpec, DiagramNodeSpec, NodeKind, StatusKind } from './types';

/** Words for node kinds; the JSON names mean nothing to a reader. */
export const KIND_LABELS: Record<NodeKind, string> = {
  baseCard: 'Card',
  databaseSchema: 'Table',
  placeholder: 'Planned item',
  labeledGroup: 'Group',
  textCard: 'Text card',
};

/** Words for statuses, shared by status dots and line badges. */
export const STATUS_LABELS: Record<Exclude<StatusKind, 'none'>, string> = {
  idle: 'Idle',
  active: 'Active',
  loading: 'Loading',
  success: 'Healthy',
  warning: 'Warning',
  error: 'Error',
};

export interface InteractionContextValue {
  animationsEnabled: boolean;
  onSelectDetail: (payload: DetailPayload) => void;
  onSelectEdge?: (edgeId: string) => void;
  onZoomStep?: (direction: 1 | -1) => void;
  onShowOverview?: () => void;
  onFocusNode?: (nodeId: string) => void;
  onOpenDiagram?: (diagramId: string) => void;
}

export const InteractionContext = createContext<InteractionContextValue>({
  animationsEnabled: true,
  onSelectDetail: () => {},
});

/**
 * Reads the shared viewer callbacks and the pause-motion state.
 *
 * @returns Context value; harmless defaults apply outside the provider.
 */
export function useInteraction(): InteractionContextValue {
  return useContext(InteractionContext);
}

/**
 * Collects the drawer content for a node, so clicks and search show the same facts.
 *
 * @param node - Clicked or searched node.
 * @returns Payload for `DetailDrawer`.
 */
export function buildNodeDetail(node: DiagramNodeSpec): DetailPayload {
  return {
    title: node.title,
    category: KIND_LABELS[node.kind],
    subtitle: node.subtitle,
    tone: node.tone,
    status: node.status,
    tag: node.tag,
    metric: node.metric,
    tooltip: node.tooltip,
    details: node.details,
    opensDiagram: node.opensDiagram,
  };
}

/**
 * Describes a line by the cards that it joins.
 *
 * @param edge - Line to describe.
 * @param nodes - Nodes of the same diagram.
 * @returns Text such as `Shop → Bank`.
 */
export function describeEdgeRoute(edge: DiagramEdgeSpec, nodes: DiagramNodeSpec[]): string {
  const titleOf = (id: string) => nodes.find((node) => node.id === id)?.title ?? id;
  return `${titleOf(edge.source)} → ${titleOf(edge.target)}`;
}

/**
 * Collects the drawer content for a line.
 *
 * @param edge - Clicked line.
 * @param nodes - Nodes of the same diagram.
 * @returns Payload for `DetailDrawer`.
 */
export function buildEdgeDetail(edge: DiagramEdgeSpec, nodes: DiagramNodeSpec[]): DetailPayload {
  const route = describeEdgeRoute(edge, nodes);
  const label = edge.label || edge.buttonLabel;
  return {
    title: label || route,
    category: 'Line',
    subtitle: label ? route : undefined,
    tone: edge.tone,
    details: edge.details,
  };
}
