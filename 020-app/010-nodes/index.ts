/**
 * React Flow `nodeTypes` registry mapping schema `kind` enums to components.
 */
import type { NodeTypes } from '@xyflow/react';
import { BaseCardNode } from './BaseCardNode';
import { DatabaseSchemaNode } from './DatabaseSchemaNode';
import { PlaceholderNode } from './PlaceholderNode';
import { LabeledGroupNode } from './LabeledGroupNode';

export const nodeTypes: NodeTypes = {
  baseCard: BaseCardNode,
  databaseSchema: DatabaseSchemaNode,
  placeholder: PlaceholderNode,
  labeledGroup: LabeledGroupNode,
};
