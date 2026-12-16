import { useState } from 'react';
import { Handle, Position } from '@xyflow/react';
import type { Node, NodeProps } from '@xyflow/react';
import type { Person } from '../types';

export type PersonNodeData = {
  person: Person;
  onAddParents: (id: string) => void;
  onAddSpouse: (id: string) => void;
  onAddChild: (id: string) => void;
};
export type PersonNodeType = Node<PersonNodeData, 'personNode'>;

export function PersonNode({ data, selected }: NodeProps<PersonNodeType>) {
  const { person, onAddParents, onAddSpouse, onAddChild } = data;
  const [hovered, setHovered] = useState(false);

  const isGhost = person.isUnknown === true;
  const name = isGhost
    ? '(Unknown)'
    : [person.firstName, person.lastName].filter(Boolean).join(' ') || 'Unnamed';
  const years = [person.birthDate, person.deathDate].filter(Boolean).join(' – ');
  const genderColor =
    person.gender === 'M' ? '#60a5fa' : person.gender === 'F' ? '#f472b6' : '#9ca3af';

  return (
    // Outer wrapper: relative + overflow visible so handles and hover-buttons aren't clipped
    <div
      className="relative"
      style={{ width: 180, overflow: 'visible' }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* ── Handles (outside the card div so overflow-hidden doesn't clip them) ── */}
      <Handle type="target" id="top"    position={Position.Top}    className="!bg-gray-400 !w-3 !h-3" />
      <Handle type="source" id="left"   position={Position.Left}   className="!bg-gray-400 !w-3 !h-3" />
      <Handle type="source" id="right"  position={Position.Right}  className="!bg-gray-400 !w-3 !h-3" />
      <Handle type="source" id="bottom" position={Position.Bottom} className="!bg-gray-400 !w-3 !h-3" />

      {/* ── Hover quick-add buttons ── */}
      {hovered && (
        <>
          {/* Top (blue) → add parents */}
          <button
            className="absolute z-50 w-5 h-5 rounded-full bg-blue-500 text-white text-xs
                       flex items-center justify-center shadow-md hover:bg-blue-600"
            style={{ top: -12, left: '50%', transform: 'translateX(-50%)' }}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); onAddParents?.(person.id); }}
            title="Add parents"
          >+</button>

          {/* Right (green) → add spouse */}
          <button
            className="absolute z-50 w-5 h-5 rounded-full bg-green-500 text-white text-xs
                       flex items-center justify-center shadow-md hover:bg-green-600"
            style={{ right: -12, top: '50%', transform: 'translateY(-50%)' }}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); onAddSpouse?.(person.id); }}
            title="Add spouse"
          >+</button>

          {/* Bottom (purple) → add child */}
          <button
            className="absolute z-50 w-5 h-5 rounded-full bg-purple-500 text-white text-xs
                       flex items-center justify-center shadow-md hover:bg-purple-600"
            style={{ bottom: -12, left: '50%', transform: 'translateX(-50%)' }}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); onAddChild?.(person.id); }}
            title="Add child"
          >+</button>
        </>
      )}

      {/* ── Card ── */}
      <div
        className={`bg-white rounded-lg shadow cursor-pointer select-none border-2
          ${selected ? 'border-blue-500' : isGhost ? 'border-gray-300' : 'border-gray-200'}
        `}
        style={{
          borderTopWidth: 4,
          borderTopColor: genderColor,
          borderTopStyle: 'solid',
          borderLeftStyle: isGhost ? 'dashed' : 'solid',
          borderRightStyle: isGhost ? 'dashed' : 'solid',
          borderBottomStyle: isGhost ? 'dashed' : 'solid',
        }}
      >
        <div className="flex items-center gap-2 p-2">
          {person.photoUrl ? (
            <img
              src={person.photoUrl}
              alt={name}
              className="w-10 h-10 rounded-full object-cover flex-shrink-0"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center flex-shrink-0 text-gray-400 text-lg font-medium">
              {isGhost ? '?' : (name[0]?.toUpperCase() ?? '?')}
            </div>
          )}
          <div className="min-w-0">
            <div className={`font-medium text-sm truncate ${isGhost ? 'italic text-gray-400' : 'text-gray-800'}`}>
              {name}
            </div>
            {years && <div className="text-xs text-gray-400 truncate">{years}</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
