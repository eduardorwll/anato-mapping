import { ChevronRight } from "lucide-react";
import { memo } from "react";
import {
  getChildSystems,
  getSystemById,
} from "../../packages/anatomy-vocabulary/index";
import type { AtlasDerivedIndexes } from "../../packages/annotation-schema/index";
import type {
  DragSource,
  DropTarget,
} from "../../packages/atlas-hierarchy/index";
import type { InspectorSelection } from "../../packages/atlas-state/index";
import { cssVarForToken } from "../../packages/design-tokens/index";
import { RegionTreeBranch } from "./RegionTreeBranch";

interface SystemTreeBranchProps {
  systemId: string;
  depth: number;
  indexes: AtlasDerivedIndexes;
  selection: InspectorSelection;
  activeViewId: string | null;
  collapsedIds: ReadonlySet<string>;
  dropClassFor: (target: DropTarget) => string;
  onToggleCollapse: (id: string) => void;
  onSelectNode: (sel: InspectorSelection, viewIdToActivate?: string) => void;
  onDragStartSource: (source: DragSource) => void;
  onDragOverTarget: (target: DropTarget) => void;
  onDragLeaveTarget: () => void;
  onDropTarget: (target: DropTarget) => void;
  onDragEnd: () => void;
}

export const SystemTreeBranch = memo(function SystemTreeBranch({
  systemId,
  depth,
  indexes,
  selection,
  activeViewId,
  collapsedIds,
  dropClassFor,
  onToggleCollapse,
  onSelectNode,
  onDragStartSource,
  onDragOverTarget,
  onDragLeaveTarget,
  onDropTarget,
  onDragEnd,
}: SystemTreeBranchProps) {
  const sys = getSystemById(systemId);
  if (!sys) return null;

  const childSystems = sys.isLeaf ? [] : getChildSystems(sys.id);
  const regions = sys.isLeaf
    ? (indexes.regionsBySystemId.get(sys.id) ?? [])
    : [];
  const hasChildren = childSystems.length > 0 || regions.length > 0;
  const isOpen = !collapsedIds.has(sys.id);
  const isSelected =
    selection.kind === "system" && selection.systemId === sys.id;
  const target: DropTarget = { kind: "system", systemId: sys.id };

  return (
    <div>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: HTML5 drop target row; selection button is nested inside */}
      <div
        data-testid={`tree-system-${sys.id}`}
        onDragOver={(e) => {
          if (!sys.isLeaf) return;
          e.preventDefault();
          onDragOverTarget(target);
        }}
        onDragLeave={onDragLeaveTarget}
        onDrop={(e) => {
          if (!sys.isLeaf) return;
          e.preventDefault();
          e.stopPropagation();
          onDropTarget(target);
        }}
        className={`flex items-center gap-1 rounded-lg py-1.5 pr-2 text-sm ${dropClassFor(target)}`}
        style={{
          paddingLeft: `${4 + depth * 14}px`,
          backgroundColor: isSelected
            ? "var(--color-interest-soft)"
            : "transparent",
          color: isSelected
            ? "var(--color-interest)"
            : "var(--color-foreground)",
        }}
      >
        {hasChildren ? (
          <button
            type="button"
            aria-label={
              isOpen ? `Recolher ${sys.label}` : `Expandir ${sys.label}`
            }
            onClick={() => onToggleCollapse(sys.id)}
            className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded"
            style={{ color: "var(--color-muted-foreground)" }}
          >
            <ChevronRight
              data-open={isOpen ? "true" : "false"}
              className="chevron-rotate h-4 w-4"
            />
          </button>
        ) : (
          <span className="w-6 shrink-0" />
        )}

        <button
          type="button"
          onClick={() => onSelectNode({ kind: "system", systemId: sys.id })}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
        >
          <span
            className="h-3 w-3 shrink-0 rounded-full"
            style={{
              backgroundColor: cssVarForToken(sys.colorToken),
              border: "1.5px solid var(--pin-ring-color)",
            }}
          />
          <span className="truncate font-medium">{sys.label}</span>
        </button>

        {sys.isLeaf && regions.length > 0 && (
          <span
            className="font-mono text-xs"
            style={{ color: "var(--color-muted-foreground)" }}
          >
            {regions.length}
          </span>
        )}
      </div>

      {isOpen && (
        <div>
          {childSystems.map((child) => (
            <SystemTreeBranch
              key={child.id}
              systemId={child.id}
              depth={depth + 1}
              indexes={indexes}
              selection={selection}
              activeViewId={activeViewId}
              collapsedIds={collapsedIds}
              dropClassFor={dropClassFor}
              onToggleCollapse={onToggleCollapse}
              onSelectNode={onSelectNode}
              onDragStartSource={onDragStartSource}
              onDragOverTarget={onDragOverTarget}
              onDragLeaveTarget={onDragLeaveTarget}
              onDropTarget={onDropTarget}
              onDragEnd={onDragEnd}
            />
          ))}
          {regions.map((region) => (
            <RegionTreeBranch
              key={region.id}
              region={region}
              depth={depth}
              indexes={indexes}
              selection={selection}
              activeViewId={activeViewId}
              collapsedIds={collapsedIds}
              dropClassFor={dropClassFor}
              onToggleCollapse={onToggleCollapse}
              onSelectNode={onSelectNode}
              onDragStartSource={onDragStartSource}
              onDragOverTarget={onDragOverTarget}
              onDragLeaveTarget={onDragLeaveTarget}
              onDropTarget={onDropTarget}
              onDragEnd={onDragEnd}
            />
          ))}
        </div>
      )}
    </div>
  );
});
