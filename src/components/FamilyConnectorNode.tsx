import { Handle, Position } from '@xyflow/react';
import type { Node } from '@xyflow/react';
import type { Family } from '../types';

export type FamilyConnectorNodeType = Node<{ family: Family }, 'familyConnectorNode'>;

export function FamilyConnectorNode() {
  // Invisible anchor node — keeps the Dagre layout footprint so edges route correctly,
  // but renders nothing visible. Lines converge here from both parents and diverge to children.
  return (
    <div style={{ width: 20, height: 20, pointerEvents: 'none' }}>
      <Handle type="target" id="top"    position={Position.Top}    isConnectable={false} style={{ opacity: 0, pointerEvents: 'none' }} />
      <Handle type="source" id="bottom" position={Position.Bottom} isConnectable={false} style={{ opacity: 0, pointerEvents: 'none' }} />
    </div>
  );
}
