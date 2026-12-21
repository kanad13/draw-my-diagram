/**
 * Lightweight React context coordinating animation state and drawer inspection.
 *
 * Allows deeply nested custom handles, nodes, and edge buttons to open the
 * shared `DetailDrawer` and read the global pause-motion toggle without prop
 * drilling through React Flow's `data` objects.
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
