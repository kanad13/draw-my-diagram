import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ELK from 'elkjs/lib/elk.bundled.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIAGRAMS_DIR = path.join(ROOT, '030-diagrams');

const elk = new ELK();

// Fixed spacing constants keep diagrams visually uniform across authoring sessions.
const GROUP_PAD_TOP = 64; // Guarantees corner label clearance above child nodes.
const GROUP_PAD_BOTTOM = 40;
const GROUP_PAD_SIDE = 40;
const NODE_GAP = 72;
const LAYER_GAP = 220; // Reserves generous room for EdgeWithNodeData badges and EdgeWithButton pills.
const APPENDIX_EXTRA_PAD = 32;

function estimateGroupLabelMinWidth(node) {
  const tagW = node.tag ? node.tag.length * 7 + 20 : 0;
  const titleW = node.title.length * 8;
  const subtitleW = node.subtitle ? node.subtitle.length * 6 + 12 : 0;
  return Math.round(tagW + titleW + subtitleW + 84);
}

function getHandlePadding(handles) {
  const sideCounts = { left: 0, right: 0, top: 0, bottom: 0 };
  let hasLeftLabel = false;
  let hasRightLabel = false;
  let hasTopOrBottomLabel = false;
  for (const h of handles) {
    sideCounts[h.position] = (sideCounts[h.position] ?? 0) + 1;
    if ((h.kind === 'labeled' || h.kind === 'button') && h.position === 'left') {
      hasLeftLabel = true;
    }
    if ((h.kind === 'labeled' || h.kind === 'button') && h.position === 'right') {
      hasRightLabel = true;
    }
    if ((h.kind === 'labeled' || h.kind === 'button') && (h.position === 'top' || h.position === 'bottom')) {
      hasTopOrBottomLabel = true;
    }
  }
  return {
    sideCounts,
    extraWidth: (hasLeftLabel ? 56 : 0) + (hasRightLabel ? 56 : 0),
    extraHeight: hasTopOrBottomLabel ? 22 : 0,
    handleHeight: 40 + Math.max(sideCounts.left, sideCounts.right, 1) * 30,
  };
}

function estimateNodeSize(node) {
  if (node.kind === 'labeledGroup') {
    return { width: node.width ?? 420, height: node.height ?? 240 };
  }

  const handles = node.handles ?? [];
  const hp = getHandlePadding(handles);

  if (node.kind === 'databaseSchema') {
    const fields = node.fields ?? [];
    const headerRowLen =
      node.title.length +
      (node.tag ? node.tag.length + 3 : 0) +
      (node.status && node.status !== 'none' ? 11 : 0);
    const maxFieldLen = fields.reduce(
      (max, f) => Math.max(max, f.name.length + f.type.length),
      Math.max(headerRowLen, (node.subtitle ?? '').length * 0.65)
    );
    const width = Math.max(272, Math.min(400, 110 + maxFieldLen * 7)) + hp.extraWidth;
    const headerH = node.subtitle ? 58 : 42;
    const height = Math.max(headerH + fields.length * 28 + 6 + hp.extraHeight, handles.length > 0 ? hp.handleHeight : 0);
    return { width: Math.round(width), height: Math.round(height) };
  }

  if (node.kind === 'placeholder') {
    const width = 224 + hp.extraWidth;
    const height = Math.max((node.subtitle ? 92 : 76) + hp.extraHeight, handles.length > 0 ? hp.handleHeight : 0);
    return { width: Math.round(width), height: Math.round(height) };
  }

  // baseCard sizing scales with handle density, subtitle, and metric line.
  const baseHeight = 68 + (node.subtitle ? 26 : 0) + (node.metric ? 22 : 0) + hp.extraHeight;
  const height = Math.max(baseHeight, hp.handleHeight);

  const width = Math.max(240, Math.min(350, 148 + node.title.length * 4.5 + hp.extraWidth));
  return { width: Math.round(width), height: Math.round(height) };
}

function getAppendixMargin(node) {
  const pos = node.appendix?.position;
  return {
    top: pos === 'top' ? APPENDIX_EXTRA_PAD : 0,
    bottom: pos === 'bottom' ? APPENDIX_EXTRA_PAD : 0,
    left: pos === 'left' ? 96 : 0,
    right: pos === 'right' ? 96 : 0,
  };
}

function buildElkChildren(parentId, nodesByParent, sizedMap, edgesByNode, elkDirection) {
  const children = nodesByParent.get(parentId ?? null) ?? [];
  return children.map((node) => {
    const isGroup = node.kind === 'labeledGroup';
    const margin = getAppendixMargin(node);
    const padTop =
      isGroup && (node.labelPosition === 'top-left' || node.labelPosition === 'top-right' || !node.labelPosition)
        ? GROUP_PAD_TOP
        : GROUP_PAD_SIDE;
    const padBottom =
      isGroup && (node.labelPosition === 'bottom-left' || node.labelPosition === 'bottom-right')
        ? GROUP_PAD_TOP
        : GROUP_PAD_BOTTOM;

    // ELK applies spacing options per container, so groups must repeat direction and gap settings.
    const childObj = {
      id: node.id,
      layoutOptions: isGroup
        ? {
            'elk.algorithm': 'layered',
            'elk.direction': elkDirection,
            'elk.spacing.nodeNode': String(NODE_GAP),
            'elk.layered.spacing.nodeNodeBetweenLayers': String(LAYER_GAP),
            'elk.spacing.edgeNode': '36',
            'elk.layered.spacing.edgeNodeBetweenLayers': '56',
            'elk.padding': `[top=${padTop},left=${GROUP_PAD_SIDE},bottom=${padBottom},right=${GROUP_PAD_SIDE}]`,
          }
        : {
            'elk.margins': `[top=${margin.top},left=${margin.left},bottom=${margin.bottom},right=${margin.right}]`,
          },
    };

    if (isGroup) {
      const nested = buildElkChildren(node.id, nodesByParent, sizedMap, edgesByNode, elkDirection);
      if (nested.length > 0) {
        childObj.children = nested;
      } else {
        const size = sizedMap.get(node.id);
        childObj.width = size.width;
        childObj.height = size.height;
      }
    } else {
      const size = sizedMap.get(node.id);
      childObj.width = size.width;
      childObj.height = size.height;
      const nodePorts = edgesByNode.get(node.id);
      if (nodePorts && nodePorts.size > 0) {
        childObj.ports = [...nodePorts.values()];
      }
    }

    return childObj;
  });
}

function collectLayoutPositions(elkNode, outMap) {
  if (elkNode.id !== 'root') {
    outMap.set(elkNode.id, {
      x: Math.round(elkNode.x ?? 0),
      y: Math.round(elkNode.y ?? 0),
      width: Math.round(elkNode.width ?? 0),
      height: Math.round(elkNode.height ?? 0),
    });
  }
  for (const child of elkNode.children ?? []) {
    collectLayoutPositions(child, outMap);
  }
}

async function layoutDiagram(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const doc = JSON.parse(raw);

  const nodesByParent = new Map();
  const nodeMap = new Map();
  const sizedMap = new Map();

  for (const node of doc.nodes) {
    nodeMap.set(node.id, node);
    sizedMap.set(node.id, estimateNodeSize(node));
    const key = node.parentId ?? null;
    if (!nodesByParent.has(key)) nodesByParent.set(key, []);
    nodesByParent.get(key).push(node);
  }

  // Pass empty port map so ELK places compound nodes cleanly without over-constraining edge sides.
  const edgesByNode = new Map();

  const elkDirection = doc.direction === 'TB' ? 'DOWN' : 'RIGHT';
  const graph = {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': elkDirection,
      'elk.hierarchyHandling': 'INCLUDE_CHILDREN',
      'elk.spacing.nodeNode': String(NODE_GAP),
      'elk.layered.spacing.nodeNodeBetweenLayers': String(LAYER_GAP),
      'elk.spacing.edgeNode': '32',
      'elk.layered.spacing.edgeNodeBetweenLayers': '48',
      'elk.layered.nodePlacement.strategy': 'BRANDES_KOEPF',
      'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
      'elk.padding': '[top=40,left=40,bottom=40,right=40]',
    },
    children: buildElkChildren(null, nodesByParent, sizedMap, edgesByNode, elkDirection),
    edges: doc.edges
      .filter((e) => nodeMap.has(e.source) && nodeMap.has(e.target))
      .map((e) => ({
        id: e.id,
        sources: [e.source],
        targets: [e.target],
      })),
  };

  const laidOut = await elk.layout(graph);
  const posMap = new Map();
  collectLayoutPositions(laidOut, posMap);

  const updatedNodes = doc.nodes.map((node) => {
    const computed = posMap.get(node.id);
    if (!computed) return node;
    if (node.pinned && node.position) {
      return {
        ...node,
        width: node.width ?? computed.width,
        height: node.height ?? computed.height,
      };
    }
    return {
      ...node,
      position: { x: computed.x, y: computed.y },
      width: computed.width,
      height: computed.height,
    };
  });

  // Expand unpinned parent groups when a pinned child (plus its appendix margins) exceeds group bounds.
  const byId = new Map(updatedNodes.map((n) => [n.id, n]));
  for (const node of updatedNodes) {
    if (!node.parentId) continue;
    const parent = byId.get(node.parentId);
    if (!parent || parent.pinned) continue;
    const margin = getAppendixMargin(node);
    const minX = node.position.x - margin.left;
    const minY = node.position.y - margin.top;
    if (minX < GROUP_PAD_SIDE) {
      const shiftX = Math.round(GROUP_PAD_SIDE - minX);
      if (!node.pinned) node.position.x += shiftX;
      parent.width += shiftX;
    }
    if (minY < GROUP_PAD_TOP) {
      const shiftY = Math.round(GROUP_PAD_TOP - minY);
      if (!node.pinned) node.position.y += shiftY;
      parent.height += shiftY;
    }
    const neededW = node.position.x + node.width + margin.right + GROUP_PAD_SIDE;
    const neededH = node.position.y + node.height + margin.bottom + GROUP_PAD_BOTTOM;
    if (neededW > parent.width) parent.width = Math.round(neededW);
    if (neededH > parent.height) parent.height = Math.round(neededH);
  }

  // Ensure unpinned labeledGroups are wide enough that corner tag + title + subtitle never truncate.
  for (const node of updatedNodes) {
    if (node.kind !== 'labeledGroup' || node.pinned) continue;
    const minLabelW = estimateGroupLabelMinWidth(node);
    if (node.width < minLabelW) {
      node.width = minLabelW;
    }
  }

  const nextDoc = {
    ...doc,
    nodes: updatedNodes,
  };

  fs.writeFileSync(filePath, `${JSON.stringify(nextDoc, null, 2)}\n`, 'utf8');
  console.log(`laid out ${path.basename(filePath)} (${updatedNodes.length} nodes)`);
}

async function main() {
  const args = process.argv.slice(2);
  const allFiles = fs
    .readdirSync(DIAGRAMS_DIR)
    .filter((f) => f.endsWith('.json') && f !== '010-schema.json')
    .sort();

  const targets =
    args.length > 0
      ? allFiles.filter((f) => args.some((arg) => f.includes(arg)))
      : allFiles;

  if (targets.length === 0) {
    console.error('No matching diagram JSON files found.');
    process.exit(1);
  }

  for (const file of targets) {
    await layoutDiagram(path.join(DIAGRAMS_DIR, file));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
