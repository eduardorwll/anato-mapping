import { ChevronRight } from "lucide-react";
import { memo } from "react";
import type {
  AtlasDerivedIndexes,
  RegionRecord,
} from "../../packages/annotation-schema/index";
import type {
  DragSource,
  DropTarget,
} from "../../packages/atlas-hierarchy/index";
import type { InspectorSelection } from "../../packages/atlas-state/index";
import { SpecimenTreeBranch } from "./SpecimenTreeBranch";

interface RegionTreeBranchProps {
  region: RegionRecord;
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

export const RegionTreeBranch = memo(function RegionTreeBranch({
  region,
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
}: RegionTreeBranchProps) {
  const specs = indexes.specimensByRegionId.get(region.id) ?? [];
  const regOpen = !collapsedIds.has(region.id);
  const regSel =
    selection.kind === "region" && selection.regionId === region.id;
  const regTarget: DropTarget = { kind: "region", regionId: region.id };

  return (
    <div>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: HTML5 drag-and-drop row wrapper; interactive controls inside are native buttons */}
      <div
        draggable
        data-testid={`tree-region-${region.id}`}
        onDragStart={(e) => {
          e.stopPropagation();
          e.dataTransfer.effectAllowed = "move";
          onDragStartSource({ kind: "region", regionId: region.id });
        }}
        onDragEnd={onDragEnd}
        onDragOver={(e) => {
          e.preventDefault();
          onDragOverTarget(regTarget);
        }}
        onDragLeave={onDragLeaveTarget}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onDropTarget(regTarget);
        }}
        className={`flex items-center gap-1 rounded-lg py-1.5 pr-2 text-sm ${dropClassFor(regTarget)}`}
        style={{
          paddingLeft: `${18 + depth * 14}px`,
          backgroundColor: regSel
            ? "var(--color-interest-soft)"
            : "transparent",
          color: regSel ? "var(--color-interest)" : "var(--color-foreground)",
        }}
      >
        {specs.length > 0 ? (
          <button
            type="button"
            aria-label={
              regOpen ? `Recolher ${region.name}` : `Expandir ${region.name}`
            }
            onClick={() => onToggleCollapse(region.id)}
            className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded"
            style={{ color: "var(--color-muted-foreground)" }}
          >
            <ChevronRight
              data-open={regOpen ? "true" : "false"}
              className="chevron-rotate h-4 w-4"
            />
          </button>
        ) : (
          <span className="w-6 shrink-0" />
        )}
        <button
          type="button"
          onClick={() => onSelectNode({ kind: "region", regionId: region.id })}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
        >
          <span className="truncate font-medium">{region.name}</span>
        </button>
        <span
          className="font-mono text-xs"
          style={{ color: "var(--color-muted-foreground)" }}
        >
          {specs.length}
        </span>
      </div>

      {regOpen &&
        specs.map((spec) => (
          <SpecimenTreeBranch
            key={spec.id}
            specimen={spec}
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
  );
});
