/**
 * Closed JSON schema, handle-integrity, nesting, and bounds validator for diagrams.
 *
 * Mirrors every structural constraint declared in `030-diagrams/010-schema.json`
 * plus cross-reference invariants that pure JSON Schema cannot express (unique
 * IDs, handle matching, group cycles, group depth <= 2, raw JSON child bounds,
 * `textCard` items, `initialView`/`slides` target references, reveal `steps`,
 * `opensDiagram` links, and
 * `edgeWithNodeData` endpoint metadata prerequisites).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIAGRAMS_DIR = path.join(ROOT, '030-diagrams');
const SCHEMA_PATH = path.join(DIAGRAMS_DIR, '010-schema.json');

const schema = JSON.parse(fs.readFileSync(SCHEMA_PATH, 'utf8'));
const TONES = new Set(schema.$defs.tone.enum);
const STATUSES = new Set(schema.$defs.status.enum);
const SIDES = new Set(schema.$defs.side.enum);
const NODE_KINDS = new Set(schema.$defs.node.properties.kind.enum);
const HANDLE_KINDS = new Set(schema.$defs.handle.properties.kind.enum);
const HANDLE_TYPES = new Set(schema.$defs.handle.properties.type.enum);
const LABEL_POSITIONS = new Set(schema.$defs.node.properties.labelPosition.enum);
const EDGE_KINDS = new Set(schema.$defs.edge.properties.kind.enum);
const DIRECTIONS = new Set(schema.properties.direction.enum);
const INITIAL_VIEWS = new Set(schema.properties.initialView.enum);

const DOC_ALLOWED_KEYS = new Set(Object.keys(schema.properties));
const SLIDE_ALLOWED_KEYS = new Set(Object.keys(schema.$defs.slide.properties));
const STEP_ALLOWED_KEYS = new Set(Object.keys(schema.$defs.slideStep.properties));
const NODE_ALLOWED_KEYS = new Set(Object.keys(schema.$defs.node.properties));
const EDGE_ALLOWED_KEYS = new Set(Object.keys(schema.$defs.edge.properties));
const HANDLE_ALLOWED_KEYS = new Set(Object.keys(schema.$defs.handle.properties));
const FIELD_ALLOWED_KEYS = new Set(Object.keys(schema.$defs.schemaField.properties));
const APPENDIX_ALLOWED_KEYS = new Set(Object.keys(schema.$defs.appendix.properties));

const ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const DOC_ID_RE = /^[0-9]{3}-[a-z0-9]+(-[a-z0-9]+)*$/;

function getValidHandlesForNode(node) {
  const sourceHandles = new Set();
  const targetHandles = new Set();

  if (node.kind === 'databaseSchema') {
    for (const f of node.fields ?? []) {
      if (f.handle === 'source' || f.handle === 'both') sourceHandles.add(`${f.name}-out`);
      if (f.handle === 'target' || f.handle === 'both') targetHandles.add(`${f.name}-in`);
    }
  }

  if (node.handles && node.handles.length > 0) {
    for (const h of node.handles) {
      if (h.type === 'source') sourceHandles.add(h.id);
      if (h.type === 'target') targetHandles.add(h.id);
    }
  } else if (node.kind === 'baseCard' || node.kind === 'placeholder' || node.kind === 'textCard') {
    sourceHandles.add('out');
    targetHandles.add('in');
  }

  return { sourceHandles, targetHandles };
}

/**
 * Validates a slide's reveal steps against the slide's own targets.
 *
 * @param {object} slide Slide with a valid `targetIds` array.
 * @param {string} sctx Slide label used in error messages.
 * @param {Map<string, object>} nodeMap Diagram nodes by ID.
 * @param {object[]} edges Diagram edges that `showEdges` may name.
 * @param {string[]} errors List that receives each problem.
 */
function checkSteps(slide, sctx, nodeMap, edges, errors) {
  if (slide.steps === undefined) return;
  if (!Array.isArray(slide.steps) || slide.steps.length < 2) {
    errors.push(`${sctx}: steps needs at least 2 entries, because the slide opens on the first one`);
    return;
  }
  const isTargeted = (id) => {
    const seen = new Set();
    for (let cur = id; cur && !seen.has(cur); cur = nodeMap.get(cur)?.parentId) {
      if (slide.targetIds.includes(cur)) return true;
      seen.add(cur);
    }
    return false;
  };
  const stepOf = new Map();
  const edgeStepOf = new Map();
  slide.steps.forEach((step, index) => {
    const ctx = `${sctx} step ${index + 1}`;
    if (!step || typeof step !== 'object' || Array.isArray(step)) {
      errors.push(`${ctx}: step must be an object such as { "show": ["node-id"] }`);
      return;
    }
    for (const key of Object.keys(step)) {
      if (!STEP_ALLOWED_KEYS.has(key)) errors.push(`${ctx}: unexpected property "${key}"`);
    }
    if (step.caption !== undefined && (typeof step.caption !== 'string' || step.caption.trim().length === 0 || step.caption.length > 180)) {
      errors.push(`${ctx}: caption must be a non-empty string <= 180 chars`);
    }
    if (step.show === undefined && step.showEdges === undefined) {
      errors.push(`${ctx}: needs show (node IDs), showEdges (edge IDs), or both`);
    }
    for (const key of ['show', 'showEdges']) {
      if (step[key] !== undefined && (!Array.isArray(step[key]) || step[key].length === 0)) {
        errors.push(`${ctx}: ${key} must be a non-empty array of ${key === 'show' ? 'node' : 'edge'} IDs`);
      }
    }
    for (const id of Array.isArray(step.showEdges) ? step.showEdges : []) {
      const edge = edges.find((e) => e?.id === id);
      if (!edge) errors.push(`${ctx}: edge "${id}" does not exist in edges`);
      else if (!isTargeted(edge.source) || !isTargeted(edge.target)) errors.push(`${ctx}: edge "${id}" needs both of its nodes in this slide's targetIds`);
      else if (edgeStepOf.has(id)) errors.push(`${ctx}: edge "${id}" already appears in step ${edgeStepOf.get(id) + 1}; list each edge once`);
      else edgeStepOf.set(id, index);
    }
    for (const id of Array.isArray(step.show) ? step.show : []) {
      if (!nodeMap.has(id)) errors.push(`${ctx}: "${id}" does not exist in nodes`);
      else if (!isTargeted(id)) errors.push(`${ctx}: "${id}" is not in this slide's targetIds; add it there too`);
      else if (stepOf.has(id)) errors.push(`${ctx}: "${id}" already appears in step ${stepOf.get(id) + 1}; list each node once, because revealed nodes stay visible`);
      else stepOf.set(id, index);
    }
  });
  // Mirrors findRevealStep in 020-app/slideNavigation.ts: a card without its own step follows its group.
  const revealStepOf = (nodeId) => {
    const seen = new Set();
    for (let cur = nodeId; cur && !seen.has(cur); cur = nodeMap.get(cur)?.parentId) {
      if (stepOf.has(cur)) return stepOf.get(cur);
      seen.add(cur);
    }
    return 0;
  };
  for (const [id, step] of edgeStepOf) {
    const edge = edges.find((e) => e.id === id);
    for (const nodeId of [edge.source, edge.target]) {
      if (revealStepOf(nodeId) > step) {
        errors.push(`${sctx}: step ${step + 1} shows edge "${id}" before its node "${nodeId}" in step ${revealStepOf(nodeId) + 1}`);
      }
    }
  }
  for (const [id, step] of stepOf) {
    const seen = new Set([id]);
    for (let parent = nodeMap.get(id)?.parentId; parent && !seen.has(parent); parent = nodeMap.get(parent)?.parentId) {
      seen.add(parent);
      if (stepOf.get(parent) > step) {
        errors.push(`${sctx}: step ${step + 1} shows "${id}" before its group "${parent}" in step ${stepOf.get(parent) + 1}`);
      }
    }
  }
}

/**
 * Validates one parsed DrawMyDiagram document against schema and cross-reference rules.
 *
 * @param {object} doc Parsed diagram object.
 * @param {string} fileName Filename (e.g. `090-smoke-fixture.json`) used for stem matching and error context.
 * @param {Set<string>} [seenDocIds] Tracks document IDs across a multi-file validation run.
 * @returns {string[]} List of validation error messages (empty when valid).
 */
export function validateDiagramObject(doc, fileName, seenDocIds = new Set()) {
  const errors = [];
  const stem = fileName.slice(0, -5);

  const checkAllowedKeys = (obj, allowed, ctx) => {
    for (const key of Object.keys(obj)) {
      if (!allowed.has(key)) errors.push(`${ctx}: unexpected property "${key}"`);
    }
  };

  const checkDetails = (details, ctx) => {
    if (details === undefined) return;
    if (typeof details === 'string') {
      if (details.trim().length === 0) errors.push(`${ctx}: details string must not be empty`);
      return;
    }
    if (Array.isArray(details) && details.length > 0 && details.every((x) => typeof x === 'string' && x.trim().length > 0)) {
      return;
    }
    errors.push(`${ctx}: details must be a non-empty string or non-empty string array`);
  };

  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
    return [`${fileName}: document root must be an object`];
  }
  checkAllowedKeys(doc, DOC_ALLOWED_KEYS, fileName);

  for (const req of schema.required) {
    if (!(req in doc)) errors.push(`${fileName}: missing required field "${req}"`);
  }
  if (typeof doc.id !== 'string' || !DOC_ID_RE.test(doc.id)) {
    errors.push(`${fileName}: invalid doc id "${doc.id}"`);
  } else {
    if (doc.id !== stem) errors.push(`${fileName}: doc id "${doc.id}" must match filename stem "${stem}"`);
    if (seenDocIds.has(doc.id)) errors.push(`${fileName}: duplicate doc id "${doc.id}"`);
    seenDocIds.add(doc.id);
  }
  if (typeof doc.title !== 'string' || doc.title.length < 2 || doc.title.length > 64) {
    errors.push(`${fileName}: title must be 2-64 chars`);
  }
  if (doc.subtitle !== undefined && (typeof doc.subtitle !== 'string' || doc.subtitle.length > 120)) {
    errors.push(`${fileName}: subtitle must be string <= 120 chars`);
  }
  if (doc.madeWith !== undefined && !isDeepStrictEqual(doc.madeWith, schema.properties.madeWith.const)) {
    errors.push(`${fileName}: madeWith must match the tool credit in 010-schema.json; run "npm run layout -- ${stem}" to rewrite it`);
  }
  if (!DIRECTIONS.has(doc.direction)) {
    errors.push(`${fileName}: invalid direction "${doc.direction}"`);
  }
  if (doc.initialView !== undefined && !INITIAL_VIEWS.has(doc.initialView)) {
    errors.push(`${fileName}: invalid initialView "${doc.initialView}"`);
  }
  if (!Array.isArray(doc.nodes) || doc.nodes.length === 0) {
    errors.push(`${fileName}: nodes must be a non-empty array`);
    return errors;
  }
  if (!Array.isArray(doc.edges)) {
    errors.push(`${fileName}: edges must be an array`);
    return errors;
  }

  const nodeMap = new Map();
  for (const node of doc.nodes) {
    const ctx = `${fileName} node "${node?.id}"`;
    if (!node || typeof node !== 'object') {
      errors.push(`${fileName}: node entry must be an object`);
      continue;
    }
    checkAllowedKeys(node, NODE_ALLOWED_KEYS, ctx);
    if (typeof node.id !== 'string' || !ID_RE.test(node.id)) {
      errors.push(`${ctx}: invalid node id`);
    } else if (nodeMap.has(node.id)) {
      errors.push(`${ctx}: duplicate node id`);
    } else {
      nodeMap.set(node.id, node);
    }

    if (!NODE_KINDS.has(node.kind)) errors.push(`${ctx}: invalid kind "${node.kind}"`);
    if (typeof node.title !== 'string' || node.title.trim().length === 0 || node.title.length > 64) {
      errors.push(`${ctx}: title must be 1-64 chars`);
    } else if (node.kind !== 'labeledGroup' && node.title.trim().split(/\s+/).length > 8) {
      errors.push(`${ctx}: title exceeds 8 words`);
    }
    if (node.subtitle !== undefined && (typeof node.subtitle !== 'string' || node.subtitle.length > 80)) {
      errors.push(`${ctx}: subtitle must be <= 80 chars`);
    }
    if (node.tag !== undefined && (typeof node.tag !== 'string' || node.tag.length > 16)) {
      errors.push(`${ctx}: tag must be <= 16 chars`);
    }
    if (node.tone !== undefined && !TONES.has(node.tone)) errors.push(`${ctx}: invalid tone "${node.tone}"`);
    if (node.status !== undefined && !STATUSES.has(node.status)) errors.push(`${ctx}: invalid status "${node.status}"`);
    if (node.labelPosition !== undefined && !LABEL_POSITIONS.has(node.labelPosition)) {
      errors.push(`${ctx}: invalid labelPosition "${node.labelPosition}"`);
    }
    if (node.tooltip !== undefined && (typeof node.tooltip !== 'string' || node.tooltip.length > 160)) {
      errors.push(`${ctx}: tooltip must be <= 160 chars`);
    }
    if (node.metric !== undefined && (typeof node.metric !== 'string' || node.metric.length > 24)) {
      errors.push(`${ctx}: metric must be <= 24 chars`);
    }
    checkDetails(node.details, ctx);
    if (node.opensDiagram !== undefined) {
      if (typeof node.opensDiagram !== 'string' || !DOC_ID_RE.test(node.opensDiagram)) {
        errors.push(`${ctx}: opensDiagram must be a diagram ID such as "030-ticket-management"`);
      } else if (node.opensDiagram === doc.id) {
        errors.push(`${ctx}: opensDiagram must name another diagram, not its own`);
      }
    }

    if (node.appendix !== undefined) {
      if (!node.appendix || typeof node.appendix !== 'object') {
        errors.push(`${ctx}: appendix must be an object`);
      } else {
        checkAllowedKeys(node.appendix, APPENDIX_ALLOWED_KEYS, `${ctx}.appendix`);
        if (!SIDES.has(node.appendix.position)) errors.push(`${ctx}.appendix: invalid position "${node.appendix.position}"`);
        if (typeof node.appendix.text !== 'string' || node.appendix.text.length === 0 || node.appendix.text.length > 40) {
          errors.push(`${ctx}.appendix: text must be 1-40 chars`);
        }
      }
    }

    if (node.items !== undefined) {
      if (!Array.isArray(node.items) || node.items.length === 0 || node.items.length > 6) {
        errors.push(`${ctx}: items must be an array of 1-6 strings`);
      } else {
        for (const item of node.items) {
          if (typeof item !== 'string' || item.trim().length === 0 || item.length > 120) {
            errors.push(`${ctx}: each item must be a non-empty string <= 120 chars`);
          }
        }
      }
    }

    if (node.kind === 'textCard') {
      if (!Array.isArray(node.items) || node.items.length === 0) {
        errors.push(`${ctx}: textCard requires non-empty items array`);
      }
    }

    if (node.kind === 'databaseSchema') {
      if (!Array.isArray(node.fields) || node.fields.length === 0) {
        errors.push(`${ctx}: databaseSchema requires non-empty fields array`);
      } else {
        const fieldNames = new Set();
        for (const f of node.fields) {
          checkAllowedKeys(f, FIELD_ALLOWED_KEYS, `${ctx}.fields`);
          if (typeof f.name !== 'string' || f.name.length === 0 || f.name.length > 32) {
            errors.push(`${ctx}.fields: invalid field name "${f.name}"`);
          } else if (fieldNames.has(f.name)) {
            errors.push(`${ctx}.fields: duplicate field name "${f.name}"`);
          } else {
            fieldNames.add(f.name);
          }
          if (typeof f.type !== 'string' || f.type.length === 0 || f.type.length > 24) {
            errors.push(`${ctx}.fields: invalid field type "${f.type}"`);
          }
          if (f.handle !== undefined && !['source', 'target', 'both'].includes(f.handle)) {
            errors.push(`${ctx}.fields: invalid handle "${f.handle}"`);
          }
        }
      }
    }

    if (node.handles !== undefined) {
      if (!Array.isArray(node.handles)) {
        errors.push(`${ctx}: handles must be an array`);
      } else {
        const handleIds = new Set();
        for (const h of node.handles) {
          checkAllowedKeys(h, HANDLE_ALLOWED_KEYS, `${ctx}.handles`);
          if (typeof h.id !== 'string' || h.id.length === 0 || h.id.length > 40) {
            errors.push(`${ctx}.handles: invalid handle id "${h.id}"`);
          } else if (handleIds.has(h.id)) {
            errors.push(`${ctx}.handles: duplicate handle id "${h.id}"`);
          } else {
            handleIds.add(h.id);
          }
          if (!HANDLE_TYPES.has(h.type)) errors.push(`${ctx}.handles "${h.id}": invalid type "${h.type}"`);
          if (!SIDES.has(h.position)) errors.push(`${ctx}.handles "${h.id}": invalid position "${h.position}"`);
          if (h.kind !== undefined && !HANDLE_KINDS.has(h.kind)) {
            errors.push(`${ctx}.handles "${h.id}": invalid kind "${h.kind}"`);
          }
          if (h.label !== undefined && (typeof h.label !== 'string' || h.label.length > 18)) {
            errors.push(`${ctx}.handles "${h.id}": label must be <= 18 chars`);
          }
          if (h.actionNote !== undefined && (typeof h.actionNote !== 'string' || h.actionNote.length > 400)) {
            errors.push(`${ctx}.handles "${h.id}": actionNote must be <= 400 chars`);
          }
          if (h.kind === 'labeled' && !h.label) {
            errors.push(`${ctx}.handles "${h.id}": labeled handle requires label`);
          }
          if (h.kind === 'button' && !h.actionNote) {
            errors.push(`${ctx}.handles "${h.id}": button handle requires actionNote`);
          }
        }
      }
    }

    for (const key of Object.keys(node.position ?? {})) {
      if (key !== 'x' && key !== 'y') errors.push(`${ctx}: unexpected position property "${key}"`);
    }
    if (node.pinned !== undefined && typeof node.pinned !== 'boolean') errors.push(`${ctx}: pinned must be true or false`);
    if (!node.position || typeof node.position.x !== 'number' || typeof node.position.y !== 'number' || node.position.x < 0 || node.position.y < 0) {
      errors.push(`${ctx}: missing valid non-negative position (run npm run layout)`);
    }
    if (typeof node.width !== 'number' || node.width < 80) {
      errors.push(`${ctx}: missing valid width >= 80 (run npm run layout)`);
    }
    if (typeof node.height !== 'number' || node.height < 48) {
      errors.push(`${ctx}: missing valid height >= 48 (run npm run layout)`);
    }
  }

  for (const node of doc.nodes) {
    if (!node.parentId) continue;
    const ctx = `${fileName} node "${node.id}"`;
    if (node.parentId === node.id) {
      errors.push(`${ctx}: cannot parent itself`);
      continue;
    }
    const parent = nodeMap.get(node.parentId);
    if (!parent) {
      errors.push(`${ctx}: parentId "${node.parentId}" does not exist`);
      continue;
    }
    if (parent.kind !== 'labeledGroup') {
      errors.push(`${ctx}: parentId "${node.parentId}" must reference a labeledGroup`);
      continue;
    }

    // Include the node itself when it is a labeledGroup so empty 3-level group chains fail immediately.
    const visited = new Set([node.id]);
    let cursor = parent;
    let groupDepth = node.kind === 'labeledGroup' ? 2 : 1;
    let cycleFound = false;
    while (cursor?.parentId) {
      if (visited.has(cursor.id)) {
        cycleFound = true;
        break;
      }
      visited.add(cursor.id);
      const next = nodeMap.get(cursor.parentId);
      if (!next) break;
      if (next.kind === 'labeledGroup') groupDepth += 1;
      cursor = next;
    }
    if (cycleFound) {
      errors.push(`${ctx}: parentId cycle detected`);
    } else if (groupDepth > 2) {
      errors.push(`${ctx}: labeledGroup nesting depth ${groupDepth} exceeds maximum of 2 (allow outerGroup -> innerGroup -> leaf)`);
    }

    // Check raw JSON child bounds because React Flow extent: 'parent' clamps escapes silently at runtime.
    if (
      node.position &&
      typeof node.width === 'number' &&
      typeof node.height === 'number' &&
      typeof parent.width === 'number' &&
      typeof parent.height === 'number'
    ) {
      if (
        node.position.x < 0 ||
        node.position.y < 0 ||
        node.position.x + node.width > parent.width + 1 ||
        node.position.y + node.height > parent.height + 1
      ) {
        errors.push(
          `${ctx}: child bounds (${node.position.x},${node.position.y} ${node.width}x${node.height}) exceed parent "${parent.id}" (${parent.width}x${parent.height})`
        );
      }
    }
  }

  const edgeIds = new Set();
  const edgeByRoute = new Map();
  for (const edge of doc.edges) {
    const ctx = `${fileName} edge "${edge?.id}"`;
    if (!edge || typeof edge !== 'object') {
      errors.push(`${fileName}: edge entry must be an object`);
      continue;
    }
    checkAllowedKeys(edge, EDGE_ALLOWED_KEYS, ctx);
    if (typeof edge.id !== 'string' || !ID_RE.test(edge.id)) {
      errors.push(`${ctx}: invalid edge id`);
    } else if (edgeIds.has(edge.id)) {
      errors.push(`${ctx}: duplicate edge id`);
    } else {
      edgeIds.add(edge.id);
    }

    const src = nodeMap.get(edge.source);
    const tgt = nodeMap.get(edge.target);
    if (!src) errors.push(`${ctx}: source "${edge.source}" does not exist`);
    if (!tgt) errors.push(`${ctx}: target "${edge.target}" does not exist`);
    if (src?.kind === 'labeledGroup') errors.push(`${ctx}: source "${edge.source}" cannot be a labeledGroup`);
    if (tgt?.kind === 'labeledGroup') errors.push(`${ctx}: target "${edge.target}" cannot be a labeledGroup`);

    if (edge.kind !== undefined && !EDGE_KINDS.has(edge.kind)) {
      errors.push(`${ctx}: invalid edge kind "${edge.kind}"`);
    }
    if (edge.tone !== undefined && !TONES.has(edge.tone)) errors.push(`${ctx}: invalid tone "${edge.tone}"`);
    if (edge.label !== undefined && (typeof edge.label !== 'string' || edge.label.length > 28)) {
      errors.push(`${ctx}: label must be <= 28 chars`);
    }
    if (edge.buttonLabel !== undefined && (typeof edge.buttonLabel !== 'string' || edge.buttonLabel.length > 24)) {
      errors.push(`${ctx}: buttonLabel must be <= 24 chars`);
    }
    if (edge.durationSec !== undefined && (typeof edge.durationSec !== 'number' || edge.durationSec < 0.6 || edge.durationSec > 10)) {
      errors.push(`${ctx}: durationSec must be between 0.6 and 10`);
    }
    if (edge.kind === 'edgeWithButton' && !edge.buttonLabel && !edge.label) {
      errors.push(`${ctx}: edgeWithButton requires buttonLabel or label`);
    }
    if (edge.kind === 'edgeWithButton' && !edge.details) {
      errors.push(`${ctx}: edgeWithButton requires details`);
    }
    if (edge.kind === 'edgeWithNodeData' && src && tgt) {
      const srcHasData = Boolean(src.metric || (src.status && src.status !== 'none'));
      const tgtHasData = Boolean(tgt.metric || (tgt.status && tgt.status !== 'none'));
      if (!srcHasData || !tgtHasData) {
        errors.push(`${ctx}: edgeWithNodeData requires both source "${src.id}" and target "${tgt.id}" to define metric or non-none status`);
      }
    }
    checkDetails(edge.details, ctx);
    if (edge.dashed !== undefined && typeof edge.dashed !== 'boolean') errors.push(`${ctx}: dashed must be true or false`);

    if (src && tgt) {
      // Two edges between the same ports draw on top of each other, so readers see only one.
      const [firstSource] = getValidHandlesForNode(src).sourceHandles;
      const [firstTarget] = getValidHandlesForNode(tgt).targetHandles;
      const route = [edge.source, edge.sourceHandle ?? firstSource, edge.target, edge.targetHandle ?? firstTarget].join(' ');
      if (edgeByRoute.has(route)) {
        errors.push(`${ctx}: hides edge "${edgeByRoute.get(route)}", which joins the same ports; merge them or give one its own handles`);
      } else {
        edgeByRoute.set(route, edge.id);
      }
    }
    if (src && edge.sourceHandle !== undefined) {
      const { sourceHandles } = getValidHandlesForNode(src);
      if (!sourceHandles.has(edge.sourceHandle)) {
        errors.push(`${ctx}: sourceHandle "${edge.sourceHandle}" not declared on node "${src.id}" (valid: ${[...sourceHandles].join(', ') || 'none'})`);
      }
    }
    if (tgt && edge.targetHandle !== undefined) {
      const { targetHandles } = getValidHandlesForNode(tgt);
      if (!targetHandles.has(edge.targetHandle)) {
        errors.push(`${ctx}: targetHandle "${edge.targetHandle}" not declared on node "${tgt.id}" (valid: ${[...targetHandles].join(', ') || 'none'})`);
      }
    }
  }

  if (doc.initialView === 'slides' && (!Array.isArray(doc.slides) || doc.slides.length === 0)) {
    errors.push(`${fileName}: initialView "slides" requires a non-empty slides array`);
  }
  if (doc.slides !== undefined) {
    if (!Array.isArray(doc.slides) || doc.slides.length === 0) {
      errors.push(`${fileName}: slides must be a non-empty array`);
    } else {
      const slideIds = new Set();
      for (const slide of doc.slides) {
        const sctx = `${fileName} slide "${slide?.id}"`;
        if (!slide || typeof slide !== 'object' || Array.isArray(slide)) {
          errors.push(`${fileName}: slide entry must be an object`);
          continue;
        }
        checkAllowedKeys(slide, SLIDE_ALLOWED_KEYS, sctx);
        if (typeof slide.id !== 'string' || !ID_RE.test(slide.id)) {
          errors.push(`${sctx}: invalid slide id`);
        } else if (slideIds.has(slide.id)) {
          errors.push(`${sctx}: duplicate slide id`);
        } else {
          slideIds.add(slide.id);
        }
        if (typeof slide.title !== 'string' || slide.title.trim().length === 0 || slide.title.length > 64) {
          errors.push(`${sctx}: title must be 1-64 chars`);
        }
        if (slide.caption !== undefined && (typeof slide.caption !== 'string' || slide.caption.trim().length === 0 || slide.caption.length > 180)) {
          errors.push(`${sctx}: caption must be a non-empty string <= 180 chars`);
        }
        if (!Array.isArray(slide.targetIds) || slide.targetIds.length === 0) {
          errors.push(`${sctx}: targetIds must be a non-empty array`);
        } else {
          const seenTargets = new Set();
          for (const targetId of slide.targetIds) {
            if (typeof targetId !== 'string' || !ID_RE.test(targetId)) {
              errors.push(`${sctx}: invalid targetId "${targetId}"`);
            } else if (seenTargets.has(targetId)) {
              errors.push(`${sctx}: duplicate targetId "${targetId}"`);
            } else if (!nodeMap.has(targetId)) {
              errors.push(`${sctx}: targetId "${targetId}" does not exist in nodes`);
            } else {
              seenTargets.add(targetId);
            }
          }
          checkSteps(slide, sctx, nodeMap, Array.isArray(doc.edges) ? doc.edges : [], errors);
        }
      }
    }
  }

  return errors;
}

/**
 * Checks that every node link names a diagram that ships in the same viewer.
 *
 * @param {object[]} docs All parsed diagrams.
 * @returns {string[]} One message per broken link.
 */
export function validateDiagramLinks(docs) {
  const ids = new Set(docs.map((doc) => doc.id));
  return docs.flatMap((doc) =>
    (Array.isArray(doc.nodes) ? doc.nodes : [])
      .filter((node) => node?.opensDiagram !== undefined && !ids.has(node.opensDiagram))
      .map(
        (node) =>
          `${doc.id}.json node "${node.id}": opensDiagram "${node.opensDiagram}" has no file in 030-diagrams/; create it or remove the link`
      )
  );
}

function main() {
  const files = fs
    .readdirSync(DIAGRAMS_DIR)
    .filter((f) => f.endsWith('.json') && f !== '010-schema.json')
    .sort();

  const errors = [];
  if (files.length === 0) {
    errors.push('No diagram JSON files found in 030-diagrams/.');
  }

  const seenDocIds = new Set();
  const docs = [];
  for (const file of files) {
    let doc;
    try {
      doc = JSON.parse(fs.readFileSync(path.join(DIAGRAMS_DIR, file), 'utf8'));
    } catch (err) {
      errors.push(`${file}: invalid JSON (${err.message})`);
      continue;
    }
    errors.push(...validateDiagramObject(doc, file, seenDocIds));
    docs.push(doc);
  }
  errors.push(...validateDiagramLinks(docs));

  if (errors.length > 0) {
    console.error('Schema check failed:');
    for (const err of errors) console.error(`  - ${err}`);
    process.exit(1);
  }
  console.log(`Schema check passed (${files.length} diagram(s)).`);
}

// Guard CLI execution so unit tests can import validateDiagramObject directly.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
