/**
 * Lightweight React context coordinating animation, drawer, and camera callbacks.
 *
 * Allows deeply nested custom handles, nodes, edge buttons, and controls to
 * open `DetailDrawer`, follow a link to another diagram, read the pause-motion
 * toggle, exit Slide View, or focus a searched node without prop drilling through React Flow's `data` objects.
 */
import { createContext, useContext } from 'react';
import type { DetailPayload, DiagramNodeSpec } from './types';

export interface InteractionContextValue {
  animationsEnabled: boolean;
  onSelectDetail: (payload: DetailPayload) => void;
  selectedDetailTitle: string | null;
  onRequestOverview?: () => void;
  onFocusNode?: (nodeId: string) => void;
  onOpenDiagram?: (diagramId: string) => void;
}

export const InteractionContext = createContext<InteractionContextValue>({
  animationsEnabled: true,
  onSelectDetail: () => {},
  selectedDetailTitle: null,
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
    category: node.kind,
    subtitle: node.subtitle,
    tone: node.tone,
    status: node.status,
    tag: node.tag,
    metric: node.metric,
    details: node.details,
    opensDiagram: node.opensDiagram,
  };
}
