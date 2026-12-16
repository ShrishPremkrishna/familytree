import { useState, useEffect, useCallback, useRef } from 'react';
import { treeService } from '../db/treeService';
import { TreeCanvas } from '../components/TreeCanvas';
import { PersonPanel } from '../components/PersonPanel';
import { ExportMenu } from '../components/ExportMenu';
import { ErrorBoundary } from '../components/ErrorBoundary';
import type { FamilyTree } from '../types';
import type { Connection } from '@xyflow/react';

interface EditorScreenProps {
  treeId: string;
  onBack: () => void;
}

export function EditorScreen({ treeId, onBack }: EditorScreenProps) {
  const [tree, setTree] = useState<FamilyTree | null>(null);
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const [childFamilyParentId, setChildFamilyParentId] = useState<string | null>(null);
  const [childFamilySelectionId, setChildFamilySelectionId] = useState<string>('');
  const canvasRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const selectedPerson = tree?.persons.find((p) => p.id === selectedPersonId) ?? null;

  const loadTree = useCallback(async () => {
    const t = await treeService.getTree(treeId);
    setTree(t ?? null);
  }, [treeId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadTree();
  }, [loadTree]);

  const handleTreeChange = useCallback(() => {
    loadTree();
  }, [loadTree]);

  const handleAddParents = useCallback(async (personId: string) => {
    if (!tree) return;
    // Guard: skip if already a child in some family
    if (tree.families.some((f) => f.childIds.includes(personId))) return;
    const p1 = await treeService.addPerson(treeId, { firstName: '', lastName: '', gender: 'U', isUnknown: true });
    const p2 = await treeService.addPerson(treeId, { firstName: '', lastName: '', gender: 'U', isUnknown: true });
    await treeService.addFamily(treeId, { partner1Id: p1.id, partner2Id: p2.id, childIds: [personId] });
    await loadTree();
  }, [treeId, tree, loadTree]);

  const handleAddSpouse = useCallback(async (personId: string) => {
    if (!tree) return;
    if (!tree.persons.some((p) => p.id === personId)) return;
    const spouse = await treeService.addPerson(treeId, { firstName: 'New', lastName: '', gender: 'U' });
    await treeService.addFamily(treeId, { partner1Id: personId, partner2Id: spouse.id, childIds: [] });
    await loadTree();
  }, [treeId, tree, loadTree]);

  function getFamilyLabel(familyId: string, t: FamilyTree): string {
    const family = t.families.find((f) => f.id === familyId);
    if (!family) return 'Unnamed family';
    const p1 = family.partner1Id ? t.persons.find((p) => p.id === family.partner1Id) : null;
    const p2 = family.partner2Id ? t.persons.find((p) => p.id === family.partner2Id) : null;
    return [p1, p2]
      .filter(Boolean)
      .map((p) => `${p!.firstName} ${p!.lastName}`.trim())
      .join(' & ') || 'Unnamed family';
  }

  const handleAddChild = useCallback(async (personId: string) => {
    if (!tree) return;
    const partnerFamilies = tree.families.filter((f) => f.partner1Id === personId || f.partner2Id === personId);

    if (partnerFamilies.length > 1) {
      setChildFamilyParentId(personId);
      setChildFamilySelectionId(partnerFamilies[0]?.id ?? '');
      return;
    }

    const child = await treeService.addPerson(treeId, { firstName: 'New', lastName: '', gender: 'U' });
    const targetFamily = partnerFamilies[0];
    if (targetFamily) {
      await treeService.updateFamily(treeId, targetFamily.id, {
        childIds: [...targetFamily.childIds, child.id],
      });
    } else {
      const ghost = await treeService.addPerson(treeId, { firstName: '', lastName: '', gender: 'U', isUnknown: true });
      await treeService.addFamily(treeId, { partner1Id: personId, partner2Id: ghost.id, childIds: [child.id] });
    }
    await loadTree();
  }, [treeId, tree, loadTree]);

  const handleConfirmAddChild = useCallback(async () => {
    if (!tree || !childFamilyParentId || !childFamilySelectionId) return;
    const child = await treeService.addPerson(treeId, { firstName: 'New', lastName: '', gender: 'U' });
    await treeService.updateFamily(treeId, childFamilySelectionId, {
      childIds: [
        ...(tree.families.find((f) => f.id === childFamilySelectionId)?.childIds ?? []),
        child.id,
      ],
    });
    setChildFamilyParentId(null);
    setChildFamilySelectionId('');
    await loadTree();
  }, [treeId, tree, childFamilyParentId, childFamilySelectionId, loadTree]);

  const handleCancelAddChild = useCallback(() => {
    setChildFamilyParentId(null);
    setChildFamilySelectionId('');
  }, []);

  useEffect(() => {
    if (!childFamilyParentId) return;

    const dialog = dialogRef.current;
    if (!dialog) return;

    const focusable = Array.from(
      dialog.querySelectorAll<HTMLElement>(
        'button, [href], select, textarea, input, [tabindex]:not([tabindex="-1"])'
      )
    ).filter((el) => !el.hasAttribute('disabled') && !el.getAttribute('aria-hidden'));

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    first?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleCancelAddChild();
        return;
      }
      if (e.key !== 'Tab' || focusable.length === 0) return;
      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        }
      } else if (document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    }

    document.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [childFamilyParentId, handleCancelAddChild]);

  const handleConnect = useCallback(async (connection: Connection) => {
    if (!tree) return;
    const { source, target, sourceHandle, targetHandle } = connection;
    if (!source || !target || source.startsWith('fam-') || target.startsWith('fam-')) return;

    const isParentChild = sourceHandle === 'bottom' && targetHandle === 'top';
    const isSpouse =
      ['left', 'right'].includes(sourceHandle ?? '') &&
      ['left', 'right'].includes(targetHandle ?? '');

    if (isParentChild) {
      const existingFamilyWithChild = tree.families.find((f) => f.childIds.includes(target));
      if (existingFamilyWithChild) {
        const alreadyLinkedToSource =
          existingFamilyWithChild.partner1Id === source || existingFamilyWithChild.partner2Id === source;
        if (alreadyLinkedToSource) return;
        return; // prevent child from being linked to multiple families
      }
      const parentFamily = tree.families.find((f) => f.partner1Id === source || f.partner2Id === source);
      if (parentFamily) {
        await treeService.updateFamily(treeId, parentFamily.id, { childIds: [...parentFamily.childIds, target] });
      } else {
        const ghost = await treeService.addPerson(treeId, { firstName: '', lastName: '', gender: 'U', isUnknown: true });
        await treeService.addFamily(treeId, { partner1Id: source, partner2Id: ghost.id, childIds: [target] });
      }
      await loadTree();
    } else if (isSpouse) {
      const alreadyPaired = tree.families.some(
        (f) =>
          (f.partner1Id === source && f.partner2Id === target) ||
          (f.partner1Id === target && f.partner2Id === source)
      );
      if (alreadyPaired) return;
      await treeService.addFamily(treeId, { partner1Id: source, partner2Id: target, childIds: [] });
      await loadTree();
    }
  }, [treeId, tree, loadTree]);

  const handleDeletePerson = useCallback(async (personId: string) => {
    if (!tree) return;
    const person = tree.persons.find((p) => p.id === personId);
    if (!person) return;
    const label = `${person.firstName} ${person.lastName}`.trim() || 'this person';
    if (!confirm(`Delete ${label}? This cannot be undone.`)) return;
    await treeService.deletePerson(treeId, personId);
    setSelectedPersonId(null);
    await loadTree();
  }, [treeId, tree, loadTree]);

  async function handleAddPerson() {
    if (!tree) return;
    const person = await treeService.addPerson(treeId, {
      firstName: 'New',
      lastName: 'Person',
      gender: 'U',
    });
    await loadTree();
    setSelectedPersonId(person.id);
  }

  if (!tree) {
    return (
      <div className="flex items-center justify-center h-screen text-gray-400">Loading…</div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-gray-100">
      {/* Toolbar */}
      <header className="flex items-center gap-3 px-4 py-2 bg-white border-b border-gray-200 shadow-sm">
        <button onClick={onBack} className="text-gray-500 hover:text-gray-800 text-sm">
          ← Back
        </button>
        <h1 className="font-semibold text-gray-800 flex-1 truncate">{tree.name}</h1>
        <button
          onClick={handleAddPerson}
          className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm rounded"
        >
          + Add Person
        </button>
        <ExportMenu tree={tree} canvasRef={canvasRef} />
      </header>

      {/* Main area */}
      <div className="flex flex-1 overflow-hidden">
        <div className="flex-1 overflow-hidden">
          <ErrorBoundary
            key={tree.updatedAt}
            fallback={
              <div className="h-full w-full flex items-center justify-center text-sm text-gray-500">
                Something went wrong rendering the tree.
              </div>
            }
          >
            <TreeCanvas
              tree={tree}
              canvasRef={canvasRef}
              onPersonSelect={(person) => setSelectedPersonId(person?.id ?? null)}
              onAddParents={handleAddParents}
              onAddSpouse={handleAddSpouse}
              onAddChild={handleAddChild}
              onConnect={handleConnect}
              onDeletePerson={handleDeletePerson}
              selectedPersonId={selectedPersonId}
            />
          </ErrorBoundary>
        </div>
        {selectedPerson && (
          <PersonPanel
            person={selectedPerson}
            tree={tree}
            onClose={() => setSelectedPersonId(null)}
            onTreeChange={handleTreeChange}
          />
        )}
      </div>

      {childFamilyParentId && (
        <div
          className="fixed inset-0 bg-black/40 flex items-center justify-center z-50"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) handleCancelAddChild();
          }}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="choose-family-title"
            aria-describedby="choose-family-desc"
            className="bg-white rounded-lg shadow-lg w-full max-w-md p-4 outline-none"
          >
            <h2 id="choose-family-title" className="font-semibold text-gray-800 mb-2">Choose Family</h2>
            <p id="choose-family-desc" className="text-sm text-gray-500 mb-3">
              This person has multiple families. Pick where the new child should be added.
            </p>
            <select
              className="w-full border border-gray-200 rounded px-2 py-1.5 text-sm mb-4"
              value={childFamilySelectionId}
              onChange={(e) => setChildFamilySelectionId(e.target.value)}
            >
              {tree.families
                .filter((f) => f.partner1Id === childFamilyParentId || f.partner2Id === childFamilyParentId)
                .map((f) => (
                  <option key={f.id} value={f.id}>
                    {getFamilyLabel(f.id, tree)}
                  </option>
                ))}
            </select>
            <div className="flex gap-2 justify-end">
              <button
                onClick={handleCancelAddChild}
                className="px-3 py-1.5 text-sm rounded border border-gray-200 text-gray-600 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmAddChild}
                disabled={!childFamilySelectionId}
                className="px-3 py-1.5 text-sm rounded bg-blue-600 text-white disabled:opacity-50"
              >
                Add Child
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
