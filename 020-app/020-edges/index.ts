/**
 * React Flow `edgeTypes` registry mapping schema edge `kind` enums to components.
 */
import type { EdgeTypes } from '@xyflow/react';
import { EdgeWithButton } from './EdgeWithButton';
import { EdgeWithNodeData } from './EdgeWithNodeData';
import { AnimatedSvgEdge } from './AnimatedSvgEdge';

export const edgeTypes: EdgeTypes = {
  edgeWithButton: EdgeWithButton,
  edgeWithNodeData: EdgeWithNodeData,
  animatedSvg: AnimatedSvgEdge,
};
