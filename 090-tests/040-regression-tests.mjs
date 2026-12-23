/**
 * Unit and contract regression tests covering layout sizing, nesting, and schema rules.
 *
 * Uses Node's built-in `node:test` runner with zero extra dependencies to lock in
 * fixes discovered during cold audits and smaller-model authoring trials: symmetric
 * handle padding, `databaseSchema` header width, group corner-label minimum width,
 * 2-level nested groups, pinned-node preservation, TB direction, `textCard`
 * sizing, disconnected slide-row layout, and negative schema boundaries.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  computeDiagramLayout,
  estimateNodeSize,
} from '../040-scripts/010-layout.mjs';
import { MADE_WITH, TOOL_LICENSE, stampCredit } from '../040-scripts/040-credits.mjs';
import { runStructureCheck } from './010-structure-check.mjs';
import { validateDiagramLinks, validateDiagramObject } from './020-schema-check.mjs';

function makeValidDoc(overrides = {}) {
  return {
    id: '099-sample',
    title: 'Sample Diagram',
    direction: 'LR',
    nodes: [
      {
        id: 'n-one',
        kind: 'baseCard',
        title: 'Start Node',
        tone: 'blue',
        status: 'active',
        metric: '10 rps',
        position: { x: 40, y: 40 },
        width: 240,
        height: 100,
      },
      {
        id: 'n-two',
        kind: 'baseCard',
        title: 'End Node',
        tone: 'emerald',
        status: 'success',
        metric: '20 rps',
        position: { x: 500, y: 40 },
        width: 240,
        height: 100,
      },
    ],
    edges: [
      {
        id: 'e-one-two',
        source: 'n-one',
        target: 'n-two',
        kind: 'standard',
      },
    ],
    ...overrides,
  };
}

describe('offline layout sizing and invariants (040-scripts/010-layout.mjs)', () => {
  it('adds symmetric width padding for left and right labeled/button handles on baseCard', () => {
    const plain = estimateNodeSize({ id: 'a', kind: 'baseCard', title: 'Worker' });
    const leftOnly = estimateNodeSize({
      id: 'b',
      kind: 'baseCard',
      title: 'Worker',
      handles: [{ id: 'in', type: 'target', position: 'left', kind: 'labeled', label: 'in' }],
    });
    const rightOnly = estimateNodeSize({
      id: 'c',
      kind: 'baseCard',
      title: 'Worker',
      handles: [{ id: 'out', type: 'source', position: 'right', kind: 'labeled', label: 'out' }],
    });
    const both = estimateNodeSize({
      id: 'd',
      kind: 'baseCard',
      title: 'Worker',
      handles: [
        { id: 'in', type: 'target', position: 'left', kind: 'labeled', label: 'in' },
        { id: 'out', type: 'source', position: 'right', kind: 'button', label: 'go', actionNote: 'Trigger.' },
      ],
    });

    assert.equal(leftOnly.width, plain.width + 56);
    assert.equal(rightOnly.width, plain.width + 56);
    assert.equal(both.width, plain.width + 112);
  });

  it('adds height padding for top or bottom labeled handles and respects custom placeholder handles', () => {
    const plainPlaceholder = estimateNodeSize({ id: 'p1', kind: 'placeholder', title: 'Future' });
    const withHandles = estimateNodeSize({
      id: 'p2',
      kind: 'placeholder',
      title: 'Future',
      handles: [
        { id: 'h1', type: 'source', position: 'right', kind: 'labeled', label: 'next' },
        { id: 'h2', type: 'source', position: 'right', kind: 'base' },
        { id: 'h3', type: 'source', position: 'right', kind: 'base' },
        { id: 'h4', type: 'source', position: 'bottom', kind: 'button', label: 'info', actionNote: 'Note.' },
      ],
    });

    assert.ok(withHandles.width > plainPlaceholder.width);
    assert.ok(withHandles.height > plainPlaceholder.height);
  });

  it('expands databaseSchema width when header tag and status are wide', () => {
    const bare = estimateNodeSize({
      id: 't1',
      kind: 'databaseSchema',
      title: 'orders_primary',
      fields: [{ name: 'id', type: 'uuid' }],
    });
    const tagged = estimateNodeSize({
      id: 't2',
      kind: 'databaseSchema',
      title: 'orders_primary',
      tag: 'PRIMARY DB',
      status: 'success',
      fields: [{ name: 'id', type: 'uuid' }],
    });

    assert.ok(
      tagged.width > bare.width,
      `expected tagged width (${tagged.width}) > bare width (${bare.width})`
    );
  });

  it('widens unpinned single-node labeledGroup containers for long corner labels', async () => {
    const groupNode = {
      id: 'team-l3',
      kind: 'labeledGroup',
      title: 'L3 SRE & On-Call',
      subtitle: 'Production outages & P1 response',
      tag: 'TEAM L3',
      tone: 'rose',
    };
    const doc = {
      id: '099-group-label',
      title: 'Group Label Test',
      direction: 'LR',
      nodes: [
        groupNode,
        { id: 'sre', kind: 'baseCard', title: 'On-Call', parentId: 'team-l3' },
      ],
      edges: [],
    };
    const laidOut = await computeDiagramLayout(doc);
    const outGroup = laidOut.nodes.find((n) => n.id === 'team-l3');
    // Independent numeric threshold avoids tautologically calling the helper under test.
    // Child card (240px) + 80px side padding is only 320px; header label needs >= 470px.
    assert.ok(
      outGroup.width >= 470,
      `expected widened group width (${outGroup.width}) >= 470`
    );
  });

  it('expands outer group to contain an inner group widened for a long corner label', async () => {
    const doc = {
      id: '099-nested-label',
      title: 'Nested Group Label Widening',
      direction: 'TB',
      nodes: [
        { id: 'outer-group', kind: 'labeledGroup', title: 'Outer', tag: 'CLOUD' },
        {
          id: 'inner-group',
          kind: 'labeledGroup',
          title: 'Very Long Inner Group Title That Needs Extra Width',
          subtitle: 'Subdomain scope',
          tag: 'INNER ZONE',
          parentId: 'outer-group',
        },
        { id: 'leaf-a', kind: 'baseCard', title: 'Service A', parentId: 'inner-group' },
      ],
      edges: [],
    };

    const laidOut = await computeDiagramLayout(doc);
    const errs = validateDiagramObject(laidOut, '099-nested-label.json');
    assert.deepEqual(errs, []);
    const outer = laidOut.nodes.find((n) => n.id === 'outer-group');
    const inner = laidOut.nodes.find((n) => n.id === 'inner-group');
    assert.ok(
      inner.position.x + inner.width + 40 <= outer.width,
      `expected outer.width (${outer.width}) to keep right padding beyond inner (${inner.position.x + inner.width})`
    );
  });

  it('does not cap databaseSchema width at 400px when header title, tag, and status are long', () => {
    const size = estimateNodeSize({
      id: 'long-schema',
      kind: 'databaseSchema',
      title: 'distributed_event_ledger_partition_records',
      tag: 'PRIMARY-SCHEMA',
      status: 'success',
      fields: [{ name: 'id', type: 'uuid' }],
    });

    assert.ok(
      size.width > 450,
      `expected long-header databaseSchema width (${size.width}) > 450`
    );
  });

  it('scales baseCard side padding dynamically for long left and right handle labels', () => {
    const shortLabels = estimateNodeSize({
      id: 'short',
      kind: 'baseCard',
      title: 'Dual Port Gateway',
      handles: [
        { id: 'in', type: 'target', position: 'left', kind: 'labeled', label: 'in' },
        { id: 'out', type: 'source', position: 'right', kind: 'labeled', label: 'ok' },
      ],
    });
    const longLabels = estimateNodeSize({
      id: 'long',
      kind: 'baseCard',
      title: 'Dual Port Gateway',
      handles: [
        { id: 'in', type: 'target', position: 'left', kind: 'labeled', label: 'ingress-webhook' },
        { id: 'out', type: 'source', position: 'right', kind: 'labeled', label: 'egress-replicate' },
      ],
    });

    assert.ok(
      longLabels.width > shortLabels.width + 100,
      `expected long-label width (${longLabels.width}) > short-label width (${shortLabels.width}) + 100`
    );
  });

  it('preserves pinned node positions and never mutates pinned group dimensions', async () => {
    const doc = {
      id: '099-pinned',
      title: 'Pinned Preservation',
      direction: 'LR',
      nodes: [
        {
          id: 'g1',
          kind: 'labeledGroup',
          title: 'Pinned Group With Very Long Title For Checking',
          subtitle: 'Should remain exact',
          tag: 'PINNED',
          pinned: true,
          position: { x: 100, y: 80 },
          width: 380,
          height: 240,
        },
        {
          id: 'c1',
          kind: 'baseCard',
          title: 'Child',
          parentId: 'g1',
          pinned: true,
          position: { x: 25, y: 70 },
          width: 240,
          height: 100,
        },
      ],
      edges: [],
    };

    const laidOut = await computeDiagramLayout(doc);
    const g1 = laidOut.nodes.find((n) => n.id === 'g1');
    const c1 = laidOut.nodes.find((n) => n.id === 'c1');
    assert.deepEqual(g1.position, { x: 100, y: 80 });
    assert.equal(g1.width, 380);
    assert.equal(g1.height, 240);
    assert.deepEqual(c1.position, { x: 25, y: 70 });
  });

  it('keeps file order from left to right when a reply forms a loop', async () => {
    const card = (id, handles) => ({ id, kind: 'baseCard', title: id, handles });
    const doc = {
      id: '099-reply',
      title: 'Reply',
      direction: 'LR',
      nodes: [
        card('shop', [
          { id: 'out', type: 'source', position: 'right' },
          { id: 'reply-in', type: 'target', position: 'bottom' },
        ]),
        card('bank', [
          { id: 'in', type: 'target', position: 'left' },
          { id: 'reply-out', type: 'source', position: 'bottom' },
        ]),
      ],
      edges: [
        { id: 'ask', source: 'shop', sourceHandle: 'out', target: 'bank', targetHandle: 'in' },
        { id: 'reply', source: 'bank', sourceHandle: 'reply-out', target: 'shop', targetHandle: 'reply-in' },
      ],
    };
    const [shop, bank] = (await computeDiagramLayout(doc)).nodes;
    assert.ok(shop.position.x + shop.width < bank.position.x);
  });

  it('grows a pinned group around a re-sized unpinned child without moving the group', async () => {
    const doc = makeValidDoc({
      nodes: [
        { id: 'g1', kind: 'labeledGroup', title: 'Tier', pinned: true, position: { x: 100, y: 80 }, width: 200, height: 120 },
        {
          id: 'c1',
          kind: 'baseCard',
          title: 'Wide Child Card',
          parentId: 'g1',
          handles: [{ id: 'ok', type: 'source', position: 'right', kind: 'labeled', label: 'long side label' }],
        },
      ],
      edges: [],
    });
    const once = await computeDiagramLayout(doc);
    const group = once.nodes.find((n) => n.id === 'g1');
    assert.deepEqual(group.position, { x: 100, y: 80 });
    assert.ok(group.width > 200 && group.height > 120);
    assert.deepEqual(validateDiagramObject(once, '099-sample.json'), []);
    assert.deepEqual(await computeDiagramLayout(once), once);
  });

  it('keeps every diagram file valid and unchanged when layout runs again', async () => {
    const dir = new URL('../030-diagrams/', import.meta.url);
    for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.json') && f !== '010-schema.json')) {
      const doc = JSON.parse(fs.readFileSync(new URL(file, dir), 'utf8'));
      const next = await computeDiagramLayout(doc);
      assert.deepEqual(validateDiagramObject(next, file), [], `${file} fails after layout`);
      assert.deepEqual(next, doc, `${file} is stale; run npm run layout`);
    }
  });

  it('lays out 2-level nested groups (outer -> inner -> leaf) and validates cleanly', async () => {
    const doc = {
      id: '099-nested',
      title: 'Two-Level Nested Groups',
      direction: 'LR',
      nodes: [
        { id: 'outer-cloud', kind: 'labeledGroup', title: 'AWS Cloud', tag: 'CLOUD', tone: 'blue' },
        { id: 'inner-vpc', kind: 'labeledGroup', title: 'Prod VPC', tag: 'VPC', tone: 'emerald', parentId: 'outer-cloud' },
        { id: 'svc-a', kind: 'baseCard', title: 'Ingress API', status: 'active', metric: '5ms', parentId: 'inner-vpc' },
        { id: 'svc-b', kind: 'baseCard', title: 'Worker Pool', status: 'success', metric: '12 pods', parentId: 'inner-vpc' },
      ],
      edges: [
        { id: 'e-a-b', source: 'svc-a', target: 'svc-b', kind: 'animatedSvg' },
      ],
    };

    const laidOut = await computeDiagramLayout(doc);
    const errors = validateDiagramObject(laidOut, '099-nested.json');
    assert.deepEqual(errors, []);

    const outer = laidOut.nodes.find((n) => n.id === 'outer-cloud');
    const inner = laidOut.nodes.find((n) => n.id === 'inner-vpc');
    assert.ok(inner.position.x + inner.width <= outer.width);
    assert.ok(inner.position.y + inner.height <= outer.height);
    assert.ok(inner.position.y >= 64, 'inner group should clear outer corner label');
  });

  it('lays out TB direction without overlapping sibling nodes', async () => {
    const doc = {
      id: '099-tb',
      title: 'Top Bottom Flow',
      direction: 'TB',
      nodes: [
        { id: 'top-node', kind: 'baseCard', title: 'Top Step' },
        { id: 'mid-left', kind: 'baseCard', title: 'Left Branch' },
        { id: 'mid-right', kind: 'baseCard', title: 'Right Branch' },
      ],
      edges: [
        { id: 'e1', source: 'top-node', target: 'mid-left', kind: 'standard' },
        { id: 'e2', source: 'top-node', target: 'mid-right', kind: 'standard' },
      ],
    };

    const laidOut = await computeDiagramLayout(doc);
    assert.deepEqual(validateDiagramObject(laidOut, '099-tb.json'), []);
    const top = laidOut.nodes.find((n) => n.id === 'top-node');
    const left = laidOut.nodes.find((n) => n.id === 'mid-left');
    const right = laidOut.nodes.find((n) => n.id === 'mid-right');
    assert.ok(top.position.y < left.position.y);
    assert.ok(top.position.y < right.position.y);
    const horizontalOverlap =
      left.position.x < right.position.x + right.width &&
      left.position.x + left.width > right.position.x;
    assert.equal(horizontalOverlap, false);
  });
});

describe('schema and cross-reference validation (090-tests/020-schema-check.mjs)', () => {
  it('accepts a valid diagram document', () => {
    assert.deepEqual(validateDiagramObject(makeValidDoc(), '099-sample.json'), []);
  });

  it('rejects invalid enums, >8-word titles, and unexpected properties', () => {
    const doc = makeValidDoc({ extra: true });
    doc.nodes[0].tone = 'neon';
    doc.nodes[0].title = 'One Two Three Four Five Six Seven Eight Nine';
    const errs = validateDiagramObject(doc, '099-sample.json');
    assert.ok(errs.some((e) => e.includes('unexpected property "extra"')));
    assert.ok(errs.some((e) => e.includes('invalid tone "neon"')));
    assert.ok(errs.some((e) => e.includes('title exceeds 8 words')));
  });

  it('rejects missing conditional requirements on handles, schemas, and edges', () => {
    const doc = makeValidDoc();
    doc.nodes[0].handles = [
      { id: 'h-lbl', type: 'source', position: 'right', kind: 'labeled' },
      { id: 'h-btn', type: 'source', position: 'bottom', kind: 'button' },
    ];
    doc.nodes.push({
      id: 'empty-db',
      kind: 'databaseSchema',
      title: 'Missing Fields',
      position: { x: 40, y: 240 },
      width: 260,
      height: 80,
    });
    doc.edges[0].kind = 'edgeWithButton';

    const errs = validateDiagramObject(doc, '099-sample.json');
    assert.ok(errs.some((e) => e.includes('labeled handle requires label')));
    assert.ok(errs.some((e) => e.includes('button handle requires actionNote')));
    assert.ok(errs.some((e) => e.includes('databaseSchema requires non-empty fields')));
    assert.ok(errs.some((e) => e.includes('edgeWithButton requires buttonLabel or label')));
    assert.ok(errs.some((e) => e.includes('edgeWithButton requires details')));
  });

  it('rejects undeclared handles, edgeWithNodeData without endpoint data, and edges on groups', () => {
    const doc = makeValidDoc();
    delete doc.nodes[1].metric;
    delete doc.nodes[1].status;
    doc.nodes.push({
      id: 'grp',
      kind: 'labeledGroup',
      title: 'Group',
      position: { x: 10, y: 240 },
      width: 200,
      height: 120,
    });
    doc.edges[0].kind = 'edgeWithNodeData';
    doc.edges[0].sourceHandle = 'missing-handle';
    doc.edges.push({ id: 'e-grp', source: 'grp', target: 'n-two' });

    const errs = validateDiagramObject(doc, '099-sample.json');
    assert.ok(errs.some((e) => e.includes('sourceHandle "missing-handle" not declared')));
    assert.ok(errs.some((e) => e.includes('edgeWithNodeData requires both source')));
    assert.ok(errs.some((e) => e.includes('cannot be a labeledGroup')));
  });

  it('rejects parent cycles, 3-level nested groups (even empty), and escaped child bounds', () => {
    const cycleDoc = makeValidDoc({
      nodes: [
        { id: 'g1', kind: 'labeledGroup', title: 'G1', parentId: 'g2', position: { x: 0, y: 0 }, width: 200, height: 120 },
        { id: 'g2', kind: 'labeledGroup', title: 'G2', parentId: 'g1', position: { x: 0, y: 0 }, width: 200, height: 120 },
      ],
      edges: [],
    });
    assert.ok(validateDiagramObject(cycleDoc, '099-sample.json').some((e) => e.includes('cycle')));

    const tooDeepDoc = makeValidDoc({
      nodes: [
        { id: 'g1', kind: 'labeledGroup', title: 'G1', position: { x: 0, y: 0 }, width: 400, height: 300 },
        { id: 'g2', kind: 'labeledGroup', title: 'G2', parentId: 'g1', position: { x: 20, y: 60 }, width: 320, height: 200 },
        { id: 'g3', kind: 'labeledGroup', title: 'G3', parentId: 'g2', position: { x: 20, y: 60 }, width: 240, height: 120 },
      ],
      edges: [],
    });
    assert.ok(validateDiagramObject(tooDeepDoc, '099-sample.json').some((e) => e.includes('exceeds maximum of 2')));

    const escapeDoc = makeValidDoc({
      nodes: [
        { id: 'g1', kind: 'labeledGroup', title: 'G1', position: { x: 0, y: 0 }, width: 300, height: 200 },
        { id: 'leaf', kind: 'baseCard', title: 'Escaped', parentId: 'g1', position: { x: 200, y: 60 }, width: 240, height: 100 },
      ],
      edges: [],
    });
    assert.ok(validateDiagramObject(escapeDoc, '099-sample.json').some((e) => e.includes('child bounds')));
  });
});

describe('structure checker invariants (090-tests/010-structure-check.mjs)', () => {
  it('flags unindexed diagram JSON files, broken anchors, and forbidden banners', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dmd-struct-test-'));
    try {
      fs.mkdirSync(path.join(tmp, '030-diagrams'), { recursive: true });
      fs.writeFileSync(path.join(tmp, 'README.md'), '# Root\nSee [bad](#missing-anchor).\n');
      fs.writeFileSync(path.join(tmp, 'AGENTS.md'), '# Agents\n');
      fs.writeFileSync(
        path.join(tmp, '030-diagrams', 'README.md'),
        '# Diagrams\nLast verified: 2026-01-01\n'
      );
      fs.writeFileSync(path.join(tmp, '030-diagrams', 'AGENTS.md'), '# Rules\n');
      fs.writeFileSync(path.join(tmp, '030-diagrams', '020-orphan.json'), '{}');

      const errs = runStructureCheck(tmp);
      assert.ok(errs.some((e) => e.includes('Broken heading anchor')));
      assert.ok(errs.some((e) => e.includes('Forbidden living-doc banner')));
      assert.ok(errs.some((e) => e.includes('020-orphan.json')));
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});

describe('slide-camera overlay and textCard invariants', () => {
  it('sizes textCard wider for long items and taller for wrapped bullet lines', () => {
    const shortCard = estimateNodeSize({
      id: 's1',
      kind: 'textCard',
      title: 'Summary',
      items: ['Short item one.', 'Short item two.'],
    });
    const longCard = estimateNodeSize({
      id: 's2',
      kind: 'textCard',
      title: 'Summary',
      subtitle: 'Details below',
      items: [
        'A long bullet item explaining connection pool exhaustion and aggressive retry loops across checkout worker pods.',
        'Second bullet.',
        'Third bullet.',
      ],
    });

    assert.equal(shortCard.width, 380);
    assert.equal(longCard.width, 420);
    assert.ok(longCard.height > shortCard.height);
  });

  it('places disconnected top-level slide roots left-to-right while preserving pinned nodes', async () => {
    const doc = {
      id: '099-slides',
      title: 'Slide Deck',
      direction: 'LR',
      initialView: 'slides',
      slides: [
        { id: 's-one', title: 'One', targetIds: ['card-a'] },
        { id: 's-two', title: 'Two', targetIds: ['card-b'] },
        { id: 's-three', title: 'Three', targetIds: ['card-c'] },
      ],
      nodes: [
        { id: 'card-a', kind: 'textCard', title: 'Slide A', items: ['Point A'] },
        { id: 'card-b', kind: 'textCard', title: 'Slide B', items: ['Point B'], pinned: true, position: { x: 640, y: 120 } },
        { id: 'card-c', kind: 'textCard', title: 'Slide C', items: ['Point C'] },
      ],
      edges: [],
    };

    const laidOut = await computeDiagramLayout(doc);
    const byId = new Map(laidOut.nodes.map((n) => [n.id, n]));
    assert.equal(byId.get('card-a').position.x, 40);
    assert.deepEqual(byId.get('card-b').position, { x: 640, y: 120 });
    assert.ok(byId.get('card-c').position.x > byId.get('card-b').position.x + byId.get('card-b').width);
  });

  it('validates textCard items, initialView, and slide target references', () => {
    const valid = makeValidDoc({
      initialView: 'slides',
      slides: [
        { id: 'slide-one', title: 'First', targetIds: ['n-one'], caption: 'Opening note.' },
      ],
      nodes: [
        {
          id: 'n-one',
          kind: 'textCard',
          title: 'Intro',
          items: ['First takeaway.'],
          position: { x: 40, y: 40 },
          width: 380,
          height: 160,
        },
        {
          id: 'n-two',
          kind: 'baseCard',
          title: 'Next',
          position: { x: 520, y: 40 },
          width: 240,
          height: 100,
        },
      ],
      edges: [],
    });
    assert.deepEqual(validateDiagramObject(valid, '099-sample.json'), []);

    const missingItems = makeValidDoc({
      nodes: [
        {
          id: 'n-one',
          kind: 'textCard',
          title: 'Broken',
          position: { x: 40, y: 40 },
          width: 380,
          height: 160,
        },
      ],
      edges: [],
    });
    assert.ok(
      validateDiagramObject(missingItems, '099-sample.json').some((e) =>
        e.includes('textCard requires non-empty items array')
      )
    );

    const badSlides = makeValidDoc({
      initialView: 'slides',
      edges: [],
    });
    assert.ok(
      validateDiagramObject(badSlides, '099-sample.json').some((e) =>
        e.includes('initialView "slides" requires a non-empty slides array')
      )
    );

    const badTarget = makeValidDoc({
      initialView: 'slides',
      slides: [{ id: 's-bad', title: 'Bad', targetIds: ['does-not-exist'] }],
      edges: [],
    });
    assert.ok(
      validateDiagramObject(badTarget, '099-sample.json').some((e) =>
        e.includes('does not exist in nodes')
      )
    );
  });
});

describe('reveal steps', () => {
  const group = { id: 'tier', kind: 'labeledGroup', title: 'Tier', position: { x: 40, y: 40 }, width: 400, height: 260 };
  const child = { id: 'inner', kind: 'baseCard', title: 'Inner', parentId: 'tier', position: { x: 40, y: 64 }, width: 240, height: 100 };
  const outside = { id: 'other', kind: 'baseCard', title: 'Other', position: { x: 800, y: 40 }, width: 240, height: 100 };
  const check = (steps, targetIds = ['tier']) =>
    validateDiagramObject(
      makeValidDoc({
        nodes: [group, child, outside],
        edges: [],
        slides: [{ id: 's-one', title: 'One', targetIds, steps }],
      }),
      '099-sample.json'
    );

  it('accepts a group followed by its own card, with a caption', () => {
    assert.deepEqual(check([{ show: ['tier'] }, { show: ['inner'], caption: 'Look inside.' }]), []);
  });

  const invalid = {
    'a single step': [[{ show: ['tier'] }], 'at least 2 entries'],
    'an empty step': [[{ show: ['tier'] }, { show: [] }], 'non-empty array'],
    'a step that adds nothing': [[{ show: ['tier'] }, { caption: 'Nothing new.' }], 'needs show'],
    'an unknown node': [[{ show: ['tier'] }, { show: ['ghost'] }], 'does not exist'],
    'a node outside the slide': [[{ show: ['tier'] }, { show: ['other'] }], "not in this slide's targetIds"],
    'a repeated node': [[{ show: ['tier'] }, { show: ['tier'] }], 'already appears in step 1'],
    'a card before its group': [[{ show: ['inner'] }, { show: ['tier'] }], 'before its group'],
    'an unknown property': [[{ show: ['tier'] }, { show: ['inner'], hide: [] }], 'unexpected property "hide"'],
    'a bare list of IDs': [[['tier'], ['inner']], 'step must be an object'],
  };
  for (const [name, [steps, message]] of Object.entries(invalid)) {
    it(`rejects ${name}`, () => {
      const errors = check(steps);
      assert.ok(errors.some((e) => e.includes(message)), `got: ${errors.join(' | ')}`);
    });
  }
});

describe('edges that wait for a reveal step', () => {
  const card = (id, x) => ({ id, kind: 'baseCard', title: id, position: { x, y: 40 }, width: 240, height: 100 });
  const check = (steps, targetIds = ['shop', 'bank']) =>
    validateDiagramObject(
      makeValidDoc({
        nodes: [card('shop', 40), card('bank', 440), card('other', 840)],
        edges: [
          { id: 'ask', source: 'shop', target: 'bank' },
          { id: 'reply', source: 'bank', target: 'shop' },
        ],
        slides: [{ id: 's-one', title: 'One', targetIds, steps }],
      }),
      '099-sample.json'
    );

  it('accepts a step that adds only a reply', () => {
    assert.deepEqual(check([{ show: ['shop'] }, { show: ['bank'] }, { showEdges: ['reply'], caption: 'The bank answers.' }]), []);
  });

  const invalid = {
    'an unknown edge': [[{ show: ['shop'] }, { showEdges: ['ghost'] }], 'edge "ghost" does not exist'],
    'a repeated edge': [[{ show: ['shop'] }, { showEdges: ['reply'] }, { showEdges: ['reply'] }], 'already appears in step 2'],
    'an empty edge list': [[{ show: ['shop'] }, { showEdges: [] }], 'showEdges must be a non-empty array'],
    'an edge before its card': [[{ show: ['shop'], showEdges: ['reply'] }, { show: ['bank'] }], 'before its node "bank" in step 2'],
    'an edge that leaves the slide': [[{ show: ['shop'] }, { showEdges: ['reply'] }], 'needs both of its nodes', ['shop']],
  };
  for (const [name, [steps, message, targetIds]] of Object.entries(invalid)) {
    it(`rejects ${name}`, () => {
      const errors = check(steps, targetIds);
      assert.ok(errors.some((e) => e.includes(message)), `got: ${errors.join(' | ')}`);
    });
  }
});

describe('edges and field types', () => {
  const two = (edges, nodeExtra = {}) => {
    const base = { kind: 'baseCard', width: 240, height: 100 };
    return validateDiagramObject(
      makeValidDoc({
        nodes: [
          { ...base, id: 'a', title: 'A', position: { x: 40, y: 40 }, ...nodeExtra },
          { ...base, id: 'b', title: 'B', position: { x: 440, y: 40 } },
        ],
        edges,
      }),
      '099-sample.json'
    );
  };
  const edge = (id, extra = {}) => ({ id, source: 'a', target: 'b', ...extra });

  it('rejects an edge that hides another one, even when only one names its handles', () => {
    assert.deepEqual(two([edge('one')]), []);
    const errors = two([edge('one'), edge('two', { sourceHandle: 'out', targetHandle: 'in' })]);
    assert.ok(errors.some((e) => e.includes('hides edge "one"')), errors.join(' | '));
  });

  it('accepts a reply in the opposite direction', () => {
    assert.deepEqual(two([edge('ask'), { id: 'reply', source: 'b', target: 'a' }]), []);
  });

  it('rejects empty handle names, wrong types, and extra position keys', () => {
    assert.ok(two([edge('one', { sourceHandle: '' })]).some((e) => e.includes('sourceHandle ""')));
    assert.ok(two([edge('one', { targetHandle: '' })]).some((e) => e.includes('targetHandle ""')));
    assert.ok(two([edge('one', { dashed: 'yes' })]).some((e) => e.includes('dashed must be')));
    assert.ok(two([], { pinned: 'yes' }).some((e) => e.includes('pinned must be')));
    assert.ok(two([], { position: { x: 40, y: 40, z: 1 } }).some((e) => e.includes('position property "z"')));
  });
});

describe('links between diagrams', () => {
  const linked = (opensDiagram, id = '099-sample') => {
    const doc = makeValidDoc({ id });
    doc.nodes[0].opensDiagram = opensDiagram;
    return doc;
  };

  it('accepts links in both directions between bundled diagrams', () => {
    const docs = [linked('098-detail'), linked('099-sample', '098-detail')];
    for (const doc of docs) assert.deepEqual(validateDiagramObject(doc, `${doc.id}.json`), []);
    assert.deepEqual(validateDiagramLinks(docs), []);
  });

  it('rejects a missing target, a self link, and a title used as an ID', () => {
    assert.match(validateDiagramLinks([linked('098-detail')])[0], /has no file in 030-diagrams/);
    assert.ok(validateDiagramObject(linked('099-sample'), '099-sample.json').some((e) => e.includes('not its own')));
    assert.ok(validateDiagramObject(linked('Ticket Management'), '099-sample.json').some((e) => e.includes('must be a diagram ID')));
  });
});

describe('creator credit and license', () => {
  const root = new URL('../', import.meta.url);
  const read = (file) => fs.readFileSync(new URL(file, root), 'utf8');

  it('keeps the credit identical in package.json, the schema, and LICENSE', () => {
    const schema = JSON.parse(read('030-diagrams/010-schema.json'));
    assert.deepEqual(schema.properties.madeWith.const, { ...MADE_WITH });
    for (const value of [MADE_WITH.creator, MADE_WITH.website, MADE_WITH.repository]) {
      assert.ok(schema.$comment.includes(value), `schema $comment misses ${value}`);
    }
    assert.equal(TOOL_LICENSE, 'MIT');
    assert.match(read('LICENSE'), new RegExp(`MIT License[\\s\\S]*Copyright \\(c\\) \\d{4} ${MADE_WITH.creator}`));
  });

  it('stamps the credit once, repairs an edited credit, and keeps other fields', () => {
    const doc = makeValidDoc({ madeWith: { tool: 'Other' } });
    const stamped = stampCredit(doc);
    assert.deepEqual(stamped.madeWith, { ...MADE_WITH });
    assert.deepEqual(stampCredit(stamped), stamped);
    assert.deepEqual({ ...stamped, madeWith: doc.madeWith }, doc);
    assert.deepEqual(validateDiagramObject(stamped, '099-sample.json'), []);
  });

  it('accepts diagrams without a credit and rejects an altered one', () => {
    assert.deepEqual(validateDiagramObject(makeValidDoc(), '099-sample.json'), []);
    const altered = makeValidDoc({ madeWith: { ...MADE_WITH, creator: 'Someone Else' } });
    assert.ok(
      validateDiagramObject(altered, '099-sample.json').some((e) => e.includes('madeWith must match'))
    );
  });
});
