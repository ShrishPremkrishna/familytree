import * as dagre from '@dagrejs/dagre';
import type { Node, Edge } from '@xyflow/react';
type AnyNode = Node<Record<string, unknown>>;
import type { FamilyTree } from '../types';

const PERSON_W = 180;
const PERSON_H = 80;
const FAMILY_W = 20;
const FAMILY_H = 20;

function buildGraph(tree: FamilyTree, includeOrdering: boolean): dagre.graphlib.Graph {
  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir: 'TB', ranksep: 80, nodesep: 40, marginx: 20, marginy: 20 });
  g.setDefaultEdgeLabel(() => ({}));

  // Add person nodes
  for (const person of tree.persons) {
    g.setNode(person.id, { width: PERSON_W, height: PERSON_H });
  }
  const personIds = new Set(tree.persons.map((p) => p.id));

  // Add family connector nodes and edges
  for (const family of tree.families) {
    const famNodeId = `fam-${family.id}`;
    g.setNode(famNodeId, { width: FAMILY_W, height: FAMILY_H });

    if (family.partner1Id && personIds.has(family.partner1Id)) {
      g.setEdge(family.partner1Id, famNodeId);
    }
    if (family.partner2Id && personIds.has(family.partner2Id)) {
      g.setEdge(family.partner2Id, famNodeId);
    }
    for (const childId of family.childIds) {
      if (!personIds.has(childId)) continue;
      g.setEdge(famNodeId, childId);
    }
  }

  if (!includeOrdering) return g;

  // Ordering constraints: keep primary spouse adjacent and place additional spouses to one side
  const personFamilies = new Map<string, { familyId: string; spouseId?: string; childCount: number; index: number }[]>();
  tree.families.forEach((family, index) => {
    if (family.partner1Id && family.partner2Id) {
      const add = (personId: string, spouseId: string) => {
        const list = personFamilies.get(personId) ?? [];
        list.push({ familyId: family.id, spouseId, childCount: family.childIds.length, index });
        personFamilies.set(personId, list);
      };
      add(family.partner1Id, family.partner2Id);
      add(family.partner2Id, family.partner1Id);
    }
  });

  for (const [personId, families] of personFamilies.entries()) {
    const uniqueSpouses = Array.from(
      new Map(
        families
          .filter((f) => f.spouseId)
          .map((f) => [f.spouseId as string, f])
      ).values()
    );

    if (uniqueSpouses.length <= 1) continue;

    const primary = uniqueSpouses
      .slice()
      .sort((a, b) => (b.childCount - a.childCount) || (a.index - b.index))[0];
    const primarySpouseId = primary.spouseId;
    if (!primarySpouseId) continue;
    if (!personIds.has(personId) || !personIds.has(primarySpouseId)) continue;

    const otherSpouses = uniqueSpouses
      .filter((f) => f.spouseId && f.spouseId !== primarySpouseId && personIds.has(f.spouseId))
      .map((f) => f.spouseId as string);

    const order = [primarySpouseId, personId, ...otherSpouses];
    for (let i = 0; i < order.length - 1; i += 1) {
      const left = order[i];
      const right = order[i + 1];
      if (!left || !right) continue;
      if (left === right) continue;
      if (!personIds.has(left) || !personIds.has(right)) continue;
      g.setEdge(left, right, { weight: 5, minlen: 0, constraint: false });
    }
  }

  return g;
}

export function buildTreeLayout(tree: FamilyTree): { nodes: AnyNode[]; edges: Edge[] } {
  let g: dagre.graphlib.Graph;
  try {
    g = buildGraph(tree, true);
    dagre.layout(g);
  } catch {
    g = buildGraph(tree, false);
    dagre.layout(g);
  }

  const rfNodes: AnyNode[] = [];
  const rfEdges: Edge[] = [];

  // Person nodes
  for (const person of tree.persons) {
    const n = g.node(person.id);
    if (!n) continue;
    rfNodes.push({
      id: person.id,
      type: 'personNode',
      position: { x: n.x - PERSON_W / 2, y: n.y - PERSON_H / 2 },
      data: { person },
    });
  }

  // Family connector nodes
  for (const family of tree.families) {
    const famNodeId = `fam-${family.id}`;
    const n = g.node(famNodeId);
    if (!n) continue;
    rfNodes.push({
      id: famNodeId,
      type: 'familyConnectorNode',
      position: { x: n.x - FAMILY_W / 2, y: n.y - FAMILY_H / 2 },
      data: { family },
    });
  }

  // Edges — explicit per-family so sourceHandle/targetHandle are pinned correctly
  for (const family of tree.families) {
    const famNodeId = `fam-${family.id}`;
    for (const partnerId of [family.partner1Id, family.partner2Id]) {
      if (!partnerId) continue;
      rfEdges.push({
        id: `${partnerId}->${famNodeId}`,
        source: partnerId,
        target: famNodeId,
        sourceHandle: 'bottom',
        targetHandle: 'top',
        type: 'smoothstep',
      });
    }
    for (const childId of family.childIds) {
      rfEdges.push({
        id: `${famNodeId}->${childId}`,
        source: famNodeId,
        target: childId,
        sourceHandle: 'bottom',
        targetHandle: 'top',
        type: 'smoothstep',
      });
    }
  }

  return { nodes: rfNodes, edges: rfEdges };
}
