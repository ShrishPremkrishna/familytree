import { useCallback, useEffect, useRef } from 'react';
import type { Ref } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  ConnectionMode,
  Panel,
  useNodesState,
  useEdgesState,
  useReactFlow,
  ReactFlowProvider,
} from '@xyflow/react';
import type { Node, NodeMouseHandler, NodeTypes, Connection, Edge } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { PersonNode } from './PersonNode';
import { FamilyConnectorNode } from './FamilyConnectorNode';
import { buildTreeLayout } from '../utils/treeLayout';
import type { FamilyTree, Person } from '../types';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyNode = Node<Record<string, any>>;

// Must be declared outside component so React Flow doesn't re-register on every render
const nodeTypes: NodeTypes = {
  personNode: PersonNode as NodeTypes[string],
  familyConnectorNode: FamilyConnectorNode as NodeTypes[string],
};

interface TreeCanvasProps {
  tree: FamilyTree;
  onPersonSelect: (person: Person | null) => void;
  onAddParents: (id: string) => void;
  onAddSpouse: (id: string) => void;
  onAddChild: (id: string) => void;
  onConnect: (connection: Connection) => void;
  onDeletePerson: (id: string) => void;
  selectedPersonId: string | null;
  canvasRef?: Ref<HTMLDivElement>;
}

// Inner component that can use useReactFlow (must be inside ReactFlowProvider)
function TreeCanvasInner({
  tree,
  onPersonSelect,
  onAddParents,
  onAddSpouse,
  onAddChild,
  onConnect,
  onDeletePerson,
  selectedPersonId,
  canvasRef,
}: TreeCanvasProps) {
  const { fitView } = useReactFlow();
  const [nodes, setNodes, onNodesChange] = useNodesState<AnyNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  // Track person count so we can auto-fit only when nodes are added/removed
  const prevPersonCount = useRef(tree.persons.length);

  // Re-sync whenever tree data or callbacks change
  useEffect(() => {
    const { nodes: n, edges: e } = buildTreeLayout(tree);
    const enriched = n.map((node) =>
      node.type === 'personNode'
        ? { ...node, data: { ...node.data, onAddParents, onAddSpouse, onAddChild } }
        : node
    );
    setNodes(enriched);
    setEdges(e);

    // Auto-fit the view when the number of persons changes (node added or removed)
    if (tree.persons.length !== prevPersonCount.current) {
      prevPersonCount.current = tree.persons.length;
      // Delay slightly so React Flow has time to measure the new nodes
      const timer = setTimeout(() => fitView({ duration: 350, padding: 0.15 }), 80);
      return () => clearTimeout(timer);
    }
  }, [tree, onAddParents, onAddSpouse, onAddChild, fitView, setNodes, setEdges]);

  const resetLayout = useCallback(() => {
    const { nodes: n, edges: e } = buildTreeLayout(tree);
    const enriched = n.map((node) =>
      node.type === 'personNode'
        ? { ...node, data: { ...node.data, onAddParents, onAddSpouse, onAddChild } }
        : node
    );
    setNodes(enriched);
    setEdges(e);
    fitView({ duration: 350, padding: 0.15 });
  }, [tree, onAddParents, onAddSpouse, onAddChild, setNodes, setEdges, fitView]);

  const onNodeClick: NodeMouseHandler = useCallback(
    (_event, node) => {
      if (node.type === 'personNode') {
        const person = (node.data as { person: Person }).person;
        onPersonSelect(person);
      }
    },
    [onPersonSelect]
  );

  const onPaneClick = useCallback(() => {
    onPersonSelect(null);
  }, [onPersonSelect]);

  useEffect(() => {
    if (!selectedPersonId) return;

    function shouldIgnoreTarget(target: EventTarget | null) {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
      if (target.isContentEditable) return true;
      return false;
    }

    function onKeyDown(e: KeyboardEvent) {
      if (shouldIgnoreTarget(e.target)) return;
      if (e.key !== 'Backspace' && e.key !== 'Delete') return;
      e.preventDefault();
      if (!selectedPersonId) return;
      onDeletePerson(selectedPersonId);
    }

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [selectedPersonId, onDeletePerson]);

  return (
    <div className="w-full h-full" ref={canvasRef}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        nodeTypes={nodeTypes}
        onNodeClick={onNodeClick}
        onPaneClick={onPaneClick}
        onConnect={onConnect}
        connectionMode={ConnectionMode.Loose}
        deleteKeyCode={null}
        elementsSelectable={false}
        fitView
        proOptions={{ hideAttribution: true }}
      >
        <Background />
        <Controls />
        <MiniMap />
        <Panel position="top-right">
          <button
            onClick={resetLayout}
            className="px-2.5 py-1 bg-white border border-gray-200 rounded shadow-sm text-xs text-gray-600 hover:bg-gray-50 hover:border-gray-300"
          >
            Reset View
          </button>
        </Panel>
      </ReactFlow>
    </div>
  );
}

// Wrap in ReactFlowProvider so useReactFlow() works inside TreeCanvasInner
export function TreeCanvas(props: TreeCanvasProps) {
  return (
    <ReactFlowProvider>
      <TreeCanvasInner {...props} />
    </ReactFlowProvider>
  );
}
