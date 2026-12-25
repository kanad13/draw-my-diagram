/**
 * Shared TypeScript contract for PresentMyDiagrams documents and detail payloads.
 *
 * Mirrors the closed enums and field shapes in `030-diagrams/010-schema.json`
 * so compile-time checks stay aligned with runtime diagram JSON files.
 */
export type Tone = 'neutral' | 'blue' | 'emerald' | 'amber' | 'rose' | 'violet';

export type StatusKind =
  | 'none'
  | 'idle'
  | 'active'
  | 'loading'
  | 'success'
  | 'warning'
  | 'error';

export type HandleSide = 'left' | 'right' | 'top' | 'bottom';
export type HandleKind = 'base' | 'labeled' | 'button';

export interface HandleSpec {
  id: string;
  type: 'source' | 'target';
  position: HandleSide;
  kind?: HandleKind;
  label?: string;
  actionNote?: string;
}

export interface AppendixSpec {
  position: HandleSide;
  text: string;
}

export interface SchemaField {
  name: string;
  type: string;
  handle?: 'source' | 'target' | 'both';
}

export type NodeKind = 'baseCard' | 'databaseSchema' | 'placeholder' | 'labeledGroup' | 'textCard';
export type LabelPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
export type InitialView = 'overview' | 'slides';

export interface SlideStepSpec {
  /** Nodes this step adds. */
  show?: string[];
  /** Edges that wait for this step, such as a reply between cards that already show. */
  showEdges?: string[];
  caption?: string;
}

export interface SlideSpec {
  id: string;
  title: string;
  targetIds: string[];
  caption?: string;
  steps?: SlideStepSpec[];
}

export interface DiagramNodeSpec {
  id: string;
  kind: NodeKind;
  title: string;
  subtitle?: string;
  tag?: string;
  tone?: Tone;
  status?: StatusKind;
  appendix?: AppendixSpec;
  tooltip?: string;
  metric?: string;
  details?: string | string[];
  items?: string[];
  fields?: SchemaField[];
  labelPosition?: LabelPosition;
  handles?: HandleSpec[];
  parentId?: string;
  width?: number;
  height?: number;
  position?: { x: number; y: number };
  pinned?: boolean;
  opensDiagram?: string;
}

export type EdgeKind = 'standard' | 'edgeWithButton' | 'edgeWithNodeData' | 'animatedSvg';

export interface DiagramEdgeSpec {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
  kind?: EdgeKind;
  label?: string;
  buttonLabel?: string;
  tone?: Tone;
  dashed?: boolean;
  durationSec?: number;
  details?: string | string[];
}

/** Credit for the tool, not for the diagram's author. */
export interface MadeWithSpec {
  tool: string;
  creator: string;
  website: string;
  repository: string;
}

export interface DiagramDocument {
  id: string;
  madeWith?: MadeWithSpec;
  title: string;
  subtitle?: string;
  direction: 'LR' | 'TB';
  initialView?: InitialView;
  slides?: SlideSpec[];
  nodes: DiagramNodeSpec[];
  edges: DiagramEdgeSpec[];
}

export interface DetailPayload {
  title: string;
  category: string;
  subtitle?: string;
  tone?: Tone;
  status?: StatusKind;
  tag?: string;
  metric?: string;
  tooltip?: string;
  details?: string | string[];
  opensDiagram?: string;
}
