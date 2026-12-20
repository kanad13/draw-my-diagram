import { createContext, useContext } from 'react';
import type { DetailPayload } from './types';

export interface InteractionContextValue {
  animationsEnabled: boolean;
  onSelectDetail: (payload: DetailPayload) => void;
  selectedDetailTitle: string | null;
}

export const InteractionContext = createContext<InteractionContextValue>({
  animationsEnabled: true,
  onSelectDetail: () => {},
  selectedDetailTitle: null,
});

export function useInteraction(): InteractionContextValue {
  return useContext(InteractionContext);
}
