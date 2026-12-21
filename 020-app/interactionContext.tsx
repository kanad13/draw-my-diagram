/**
 * Lightweight React context coordinating animation, drawer, and camera callbacks.
 *
 * Allows deeply nested custom handles, nodes, edge buttons, and controls to
 * open `DetailDrawer`, read the pause-motion toggle, exit Slide View, or focus
 * a searched node without prop drilling through React Flow's `data` objects.
 */
import { createContext, useContext } from 'react';
import type { DetailPayload } from './types';

export interface InteractionContextValue {
  animationsEnabled: boolean;
  onSelectDetail: (payload: DetailPayload) => void;
  selectedDetailTitle: string | null;
  onRequestOverview?: () => void;
  onFocusNode?: (nodeId: string) => void;
}

export const InteractionContext = createContext<InteractionContextValue>({
  animationsEnabled: true,
  onSelectDetail: () => {},
  selectedDetailTitle: null,
});

export function useInteraction(): InteractionContextValue {
  return useContext(InteractionContext);
}
