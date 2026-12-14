import { memo, useCallback, useMemo, useState } from "react";
import {
  getChildSystems,
  getRootSystems,
  matchesIndexedQuery,
  normalizeSearchText,
} from "../../packages/anatomy-vocabulary/index";
import type { AtlasDerivedIndexes } from "../../packages/annotation-schema/index";
import type {
  DragSource,
  DropTarget,
} from "../../packages/atlas-hierarchy/index";
import type {
  DragMoveState,
  InspectorSelection,
} from "../../packages/atlas-state/index";
import { SystemTreeBranch } from "./SystemTreeBranch";

interface HierarchyTreeProps {
  indexes: AtlasDerivedIndexes;
  selection: InspectorSelection;
  activeViewId: string | null;
  dragState: DragMoveState;
  onSelectNode: (sel: InspectorSelection, viewIdToActivate?: string) => void;
  onDragStartSource: (source: DragSource) => void;
  onDragOverTarget: (target: DropTarget) => void;
  onDragLeaveTarget: () => void;
  onDropTarget: (target: DropTarget) => void;
  onDragEnd: () => void;
}

function sameDropTarget(a: DropTarget, b: DropTarget): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === "system" && b.kind === "system") {
    return a.systemId === b.systemId;
  }
  if (a.kind === "region" && b.kind === "region") {
    return a.regionId === b.regionId;
  }
  if (a.kind === "specimen" && b.kind === "specimen") {
    return a.specimenId === b.specimenId;
  }
  return false;
}

function systemMatchesQuery(
  sysId: string,
  childIds: readonly string[],
  indexes: AtlasDerivedIndexes,
  normQ: string,
): boolean {
  const leafIds = childIds.length === 0 ? [sysId] : childIds;
  for (const leafId of leafIds) {
    const regs = indexes.regionsBySystemId.get(leafId) ?? [];
    for (const reg of regs) {
      if (normalizeSearchText(reg.name).includes(normQ)) return true;
      const specs = indexes.specimensByRegionId.get(reg.id) ?? [];
      if (
        specs.some((spec) => normalizeSearchText(spec.name).includes(normQ))
      ) {
        return true;
      }
    }
  }
  return false;
}

export const HierarchyTree = memo(function HierarchyTree({
  indexes,
  selection,
  activeViewId,
  dragState,
  onSelectNode,
  onDragStartSource,
  onDragOverTarget,
  onDragLeaveTarget,
  onDropTarget,
  onDragEnd,
}: HierarchyTreeProps) {
  const [treeQuery, setTreeQuery] = useState("");
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(
    () => new Set(),
  );

  const toggleCollapse = useCallback((id: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const rootSystems = useMemo(() => {
    const q = treeQuery.trim();
    const roots = getRootSystems();
    if (!q) return roots;
    const normQ = normalizeSearchText(q);
    return roots.filter((sys) => {
      if (matchesIndexedQuery(sys, q)) return true;
      const children = getChildSystems(sys.id);
      if (children.some((c) => matchesIndexedQuery(c, q))) return true;
      return systemMatchesQuery(
        sys.id,
        sys.isLeaf ? [] : children.map((c) => c.id),
        indexes,
        normQ,
      );
    });
  }, [indexes, treeQuery]);

  const dropClassFor = useCallback(
    (target: DropTarget): string => {
      if (dragState.kind !== "hovering-target") return "";
      if (!sameDropTarget(dragState.target, target)) return "";
      return dragState.check.valid
        ? "drop-target-valid"
        : "drop-target-invalid";
    },
    [dragState],
  );

  return (
    <section
      aria-label="Hierarquia do Atlas"
      data-testid="quadrant-hierarchy"
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="px-2.5 pt-2.5">
        <input
          type="text"
          aria-label="Filtrar hierarquia"
          value={treeQuery}
          onChange={(e) => setTreeQuery(e.target.value)}
          placeholder="Filtrar sistema, região, peça..."
          className="w-full rounded-lg px-2.5 py-1.5 text-sm focus:outline-none"
          style={{
            backgroundColor: "var(--color-muted)",
            color: "var(--color-foreground)",
            border: "1px solid var(--color-border)",
          }}
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
        {rootSystems.map((sys) => (
          <SystemTreeBranch
            key={sys.id}
            systemId={sys.id}
            depth={0}
            indexes={indexes}
            selection={selection}
            activeViewId={activeViewId}
            collapsedIds={collapsedIds}
            dropClassFor={dropClassFor}
            onToggleCollapse={toggleCollapse}
            onSelectNode={onSelectNode}
            onDragStartSource={onDragStartSource}
            onDragOverTarget={onDragOverTarget}
            onDragLeaveTarget={onDragLeaveTarget}
            onDropTarget={onDropTarget}
            onDragEnd={onDragEnd}
          />
        ))}
      </div>
    </section>
  );
});
