/**
 * Offline deterministic ELKjs layout runner for DrawMyDiagram JSON files.
 *
 * Computes node bounding sizes (including wrapped `textCard` bullet height),
 * corner-label clearance, appendix margins, hierarchical compound-group
 * coordinates, and disconnected slide-row placement strictly in Node.js so
 * `elkjs` stays out of `dist/index.html`. Preserves coordinates on nodes marked
 * `"pinned": true` and writes updated geometry back to disk.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ELK from 'elkjs/lib/elk.bundled.js';
import { stampCredit } from './040-credits.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIAGRAMS_DIR = path.join(ROOT, '030-diagrams');

const elk = new ELK();

// Fixed spacing constants keep diagrams visually uniform across authoring sessions.
const GROUP_PAD_TOP = 64; // Guarantees corner-label clearance above child nodes.
const GROUP_PAD_BOTTOM = 40;
const GROUP_PAD_SIDE = 40;
const NODE_GAP = 72;
const LAYER_GAP = 220; // Reserves horizontal room for EdgeWithNodeData badges and button pills.
const APPENDIX_EXTRA_PAD = 32;

/**
 * Estimates the minimum width required so a labeledGroup corner header does not truncate.
 *
 * @param {object} node Diagram node spec with `kind === 'labeledGroup'`.
 * @returns {number} Minimum pixel width covering tag, title, subtitle, and side padding.
 */
export function estimateGroupLabelMinWidth(node) {
  const tagW = node.tag ? node.tag.length * 7 + 20 : 0;
  const titleW = node.title.length * 8;
  const subtitleW = node.subtitle ? node.subtitle.length * 6 + 12 : 0;
  return Math.round(tagW + titleW + subtitleW + 84);
}

/**
 * Computes inner horizontal padding required for labeled and button handles on one side.
 *
 * Scales from a 56 px floor to match `BaseCardNode` and `TextCardNode` insets so
 * labels up to 18 characters never collide with card text.
 *
 * @param {Array<object>} handles Handle specs declared on the node.
 * @param {'left'|'right'} side Card side to measure.
 * @returns {number} Padding width in pixels (`0` when no labeled or button handle sits on that side).
 */
function getSideLabelPadPx(handles, side) {
  let maxLen = 0;
  for (const h of handles) {
    if ((h.kind === 'labeled' || h.kind === 'button') && h.position === side) {
      const labelLen = (h.label ?? (h.kind === 'button' ? '+' : '')).length;
      if (labelLen > maxLen) maxLen = labelLen;
    }
  }
  if (maxLen === 0) return 0;
  // Reserve 10px handle inset + ~6.6px per monospace char + 18px pill/gap clearance.
  return Math.max(56, Math.round(maxLen * 6.6 + 28));
}

/**
 * Aggregates per-side handle counts, padding widths, and minimum vertical handle height.
 *
 * @param {Array<object>} handles Handle specs declared on the node.
 * @returns {{ sideCounts: object, leftPad: number, rightPad: number, extraWidth: number, extraHeight: number, handleHeight: number }}
 */
function getHandlePadding(handles) {
  const sideCounts = { left: 0, right: 0, top: 0, bottom: 0 };
  let hasTopOrBottomLabel = false;
  for (const h of handles) {
    sideCounts[h.position] = (sideCounts[h.position] ?? 0) + 1;
    if ((h.kind === 'labeled' || h.kind === 'button') && (h.position === 'top' || h.position === 'bottom')) {
      hasTopOrBottomLabel = true;
    }
  }
  const leftPad = getSideLabelPadPx(handles, 'left');
  const rightPad = getSideLabelPadPx(handles, 'right');
  return {
    sideCounts,
    leftPad,
    rightPad,
    extraWidth: leftPad + rightPad,
    extraHeight: hasTopOrBottomLabel ? 22 : 0,
    handleHeight: 40 + Math.max(sideCounts.left, sideCounts.right, 1) * 30,
  };
}

/**
 * Estimates deterministic pixel dimensions for a diagram node before invoking ELK.
 *
 * Accounts for `databaseSchema` header tag and status width so table titles do
 * not truncate on narrow schemas, and respects custom handles on all leaf nodes.
 *
 * @param {object} node Diagram node spec.
 * @returns {{ width: number, height: number }} Rounded pixel dimensions.
 */
export function estimateNodeSize(node) {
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
    const width = Math.max(272, Math.min(640, 110 + maxFieldLen * 7.5)) + hp.extraWidth;
    const headerH = node.subtitle ? 58 : 42;
    const height = Math.max(
      headerH + fields.length * 28 + 6 + hp.extraHeight,
      handles.length > 0 ? hp.handleHeight : 0
    );
    return { width: Math.round(width), height: Math.round(height) };
  }

  if (node.kind === 'placeholder') {
    const width = 224 + hp.extraWidth;
    const height = Math.max(
      (node.subtitle ? 92 : 76) + hp.extraHeight,
      handles.length > 0 ? hp.handleHeight : 0
    );
    return { width: Math.round(width), height: Math.round(height) };
  }

  if (node.kind === 'textCard') {
    const items = node.items ?? [];
    const maxItemLen = items.reduce((max, item) => Math.max(max, item.length), 0);
    const width = (maxItemLen > 70 ? 420 : 380) + hp.extraWidth;
    const charsPerLine = maxItemLen > 70 ? 48 : 42;
    const headerH = node.subtitle ? 84 : 62;
    const totalLines = items.reduce(
      (sum, item) => sum + Math.max(1, Math.ceil(item.length / charsPerLine)),
      0
    );
    const height = Math.max(
      headerH + totalLines * 20 + items.length * 6 + 28 + hp.extraHeight,
      handles.length > 0 ? hp.handleHeight : 0
    );
    return { width: Math.round(width), height: Math.round(height) };
  }

  const baseHeight = 68 + (node.subtitle ? 26 : 0) + (node.metric ? 22 : 0) + hp.extraHeight;
  const height = Math.max(baseHeight, hp.handleHeight);
  // Add handle label padding after clamping base width so short titles still clear side pills.
  const width = Math.max(240, Math.min(350, 148 + node.title.length * 4.5)) + hp.extraWidth;
  return { width: Math.round(width), height: Math.round(height) };
}

/**
 * Returns ELK outer margins required to keep an external appendix pill clear of neighbors.
 *
 * @param {object} node Diagram node spec.
 * @returns {{ top: number, bottom: number, left: number, right: number }} Margin values in pixels.
 */
export function getAppendixMargin(node) {
  const pos = node.appendix?.position;
  return {
    top: pos === 'top' ? APPENDIX_EXTRA_PAD : 0,
    bottom: pos === 'bottom' ? APPENDIX_EXTRA_PAD : 0,
    left: pos === 'left' ? 96 : 0,
    right: pos === 'right' ? 96 : 0,
  };
}

function buildElkChildren(parentId, nodesByParent, sizedMap, elkDirection) {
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

    // ELK scopes spacing options per container, so nested groups must repeat direction and gaps.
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
      const nested = buildElkChildren(node.id, nodesByParent, sizedMap, elkDirection);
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

/**
 * Finds edges that close a loop, such as a reply to an earlier card.
 *
 * Left alone, `elkjs` may break the loop at any edge and place the last card
 * first. Walking from the first node in file order keeps the authored order.
 *
 * @param {object} doc Parsed DrawMyDiagram document.
 * @returns {Set<string>} IDs of edges that point back to a card on the current path.
 */
export function findLoopEdges(doc) {
  const outgoing = new Map(doc.nodes.map((node) => [node.id, []]));
  for (const edge of doc.edges) outgoing.get(edge.source)?.push(edge);
  const loopEdges = new Set();
  const state = new Map();
  const visit = (id) => {
    state.set(id, 'open');
    for (const edge of outgoing.get(id) ?? []) {
      if (state.get(edge.target) === 'open') loopEdges.add(edge.id);
      else if (!state.has(edge.target)) visit(edge.target);
    }
    state.set(id, 'done');
  };
  for (const node of doc.nodes) if (!state.has(node.id)) visit(node.id);
  return loopEdges;
}

/**
 * Computes deterministic coordinates and sizes for a diagram document in memory.
 *
 * Preserves `position` on nodes marked `"pinned": true`, expands groups around
 * unpinned children and appendix margins, and widens unpinned groups to fit
 * their corner labels. A pinned group never moves or shrinks; it grows only
 * when an unpinned child no longer fits.
 *
 * @param {object} doc Parsed DrawMyDiagram document.
 * @returns {Promise<object>} New diagram document with updated node geometry.
 */
export async function computeDiagramLayout(doc) {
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

  const elkDirection = doc.direction === 'TB' ? 'DOWN' : 'RIGHT';
  const loopEdges = findLoopEdges(doc);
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
    children: buildElkChildren(null, nodesByParent, sizedMap, elkDirection),
    edges: doc.edges
      .filter((e) => nodeMap.has(e.source) && nodeMap.has(e.target))
      .map((e) => ({
        id: e.id,
        // Placement only: a reversed reply keeps both cards in order, and the viewer still draws it backward.
        sources: [loopEdges.has(e.id) ? e.target : e.source],
        targets: [loopEdges.has(e.id) ? e.source : e.target],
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

  // Expand groups bottom-up so nested groups absorb pinned or appendix-bearing descendants.
  const byId = new Map(updatedNodes.map((n) => [n.id, n]));
  const getDepth = (node) => {
    let depth = 0;
    let cursor = node;
    const seen = new Set([node.id]);
    while (cursor?.parentId && byId.has(cursor.parentId) && !seen.has(cursor.parentId)) {
      seen.add(cursor.parentId);
      cursor = byId.get(cursor.parentId);
      depth += 1;
    }
    return depth;
  };
  const deepestFirst = [...updatedNodes].sort((a, b) => getDepth(b) - getDepth(a));

  for (const node of deepestFirst) {
    // Widen unpinned labeledGroups before expanding their parent so outer groups never clip inner groups.
    if (node.kind === 'labeledGroup' && !node.pinned) {
      const minLabelW = estimateGroupLabelMinWidth(node);
      if (node.width < minLabelW) {
        node.width = minLabelW;
      }
    }

    if (!node.parentId) continue;
    const parent = byId.get(node.parentId);
    // A pinned group with a pinned child is fully hand-placed. An unpinned child is re-sized above,
    // so its pinned group must still grow, or the child would escape the group's border.
    if (!parent || (parent.pinned && node.pinned)) continue;
    const margin = getAppendixMargin(node);
    const minX = node.position.x - margin.left;
    const minY = node.position.y - margin.top;
    if (minX < GROUP_PAD_SIDE) {
      const shiftX = Math.round(GROUP_PAD_SIDE - minX);
      if (!node.pinned) node.position.x += shiftX;
      // A pinned group keeps its earlier size between runs, so adding the shift would grow it every time.
      if (!parent.pinned) parent.width += shiftX;
    }
    if (minY < GROUP_PAD_TOP) {
      const shiftY = Math.round(GROUP_PAD_TOP - minY);
      if (!node.pinned) node.position.y += shiftY;
      if (!parent.pinned) parent.height += shiftY;
    }
    const neededW = node.position.x + node.width + margin.right + GROUP_PAD_SIDE;
    const neededH = node.position.y + node.height + margin.bottom + GROUP_PAD_BOTTOM;
    if (neededW > parent.width) parent.width = Math.round(neededW);
    if (neededH > parent.height) parent.height = Math.round(neededH);
  }

  // Place disconnected top-level slide roots left-to-right so unlinked slides never stack vertically.
  if (Array.isArray(doc.slides) && doc.slides.length > 0) {
    const getTopRootId = (nodeId) => {
      let cur = byId.get(nodeId);
      const seen = new Set();
      while (cur?.parentId && byId.has(cur.parentId) && !seen.has(cur.parentId)) {
        seen.add(cur.id);
        cur = byId.get(cur.parentId);
      }
      return cur?.id ?? null;
    };

    const slideRootOrder = [];
    const rootToSlideIndex = new Map();
    const seenRoots = new Set();
    doc.slides.forEach((slide, slideIdx) => {
      const roots = [];
      for (const targetId of slide.targetIds ?? []) {
        const rootId = getTopRootId(targetId);
        if (!rootId || seenRoots.has(rootId)) continue;
        seenRoots.add(rootId);
        roots.push(rootId);
        rootToSlideIndex.set(rootId, slideIdx);
      }
      if (roots.length > 0) slideRootOrder.push(roots);
    });

    const hasCrossSlideEdge = doc.edges.some((edge) => {
      const sRoot = getTopRootId(edge.source);
      const tRoot = getTopRootId(edge.target);
      if (!sRoot || !tRoot) return false;
      const si = rootToSlideIndex.get(sRoot);
      const ti = rootToSlideIndex.get(tRoot);
      return si !== undefined && ti !== undefined && si !== ti;
    });

    if (!hasCrossSlideEdge && slideRootOrder.length > 1) {
      const hasUnSlidedTopLevel = updatedNodes.some(
        (n) => !n.parentId && !seenRoots.has(n.id)
      );
      if (!hasUnSlidedTopLevel) {
        const pinnedRanges = updatedNodes
          .filter((n) => !n.parentId && n.pinned)
          .map((n) => ({
            left: n.position.x,
            right: n.position.x + n.width,
            top: n.position.y,
            bottom: n.position.y + n.height,
          }));
        let cursorX = 40;
        const SLIDE_GAP = 160;
        slideRootOrder.forEach((roots, groupIdx) => {
          if (groupIdx > 0) cursorX += SLIDE_GAP;
          roots.forEach((rootId, idx) => {
            const rootNode = byId.get(rootId);
            if (!rootNode) return;
            if (idx > 0) cursorX += NODE_GAP;
            if (!rootNode.pinned) {
              let x = Math.round(cursorX);
              const y = 40;
              // Shift past any pinned top-level node whose box would overlap this unpinned slide root.
              let shifted = true;
              while (shifted) {
                shifted = false;
                for (const pr of pinnedRanges) {
                  const overlapX = x < pr.right + NODE_GAP && x + rootNode.width > pr.left - NODE_GAP;
                  const overlapY = y < pr.bottom + NODE_GAP && y + rootNode.height > pr.top - NODE_GAP;
                  if (overlapX && overlapY) {
                    x = Math.round(pr.right + SLIDE_GAP);
                    shifted = true;
                  }
                }
              }
              rootNode.position = { x, y };
            }
            cursorX = Math.max(cursorX + rootNode.width, rootNode.position.x + rootNode.width);
          });
        });
      }
    }
  }

  return {
    ...doc,
    nodes: updatedNodes,
  };
}

async function layoutDiagramFile(filePath) {
  const doc = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const nextDoc = stampCredit(await computeDiagramLayout(doc));
  fs.writeFileSync(filePath, `${JSON.stringify(nextDoc, null, 2)}\n`, 'utf8');
  console.log(`laid out ${path.basename(filePath)} (${nextDoc.nodes.length} nodes)`);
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
    const names = allFiles.map((f) => f.replace('.json', '')).join(', ');
    console.error(`No diagram matches "${args.join(' ')}" in 030-diagrams/. Available: ${names || 'none'}`);
    process.exit(1);
  }

  for (const file of targets) {
    await layoutDiagramFile(path.join(DIAGRAMS_DIR, file));
  }
}

// Guard CLI execution so unit tests can import pure layout helpers cleanly.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
