import { ChevronRight } from "lucide-react";
import { memo } from "react";
import {
  type AtlasDerivedIndexes,
  MAX_VIEWS_PER_SPECIMEN,
  type SpecimenRecord,
} from "../../packages/annotation-schema/index";
import type {
  DragSource,
  DropTarget,
} from "../../packages/atlas-hierarchy/index";
import type { InspectorSelection } from "../../packages/atlas-state/index";
import { ViewTreeRow } from "./ViewTreeRow";

interface SpecimenTreeBranchProps {
  specimen: SpecimenRecord;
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

export const SpecimenTreeBranch = memo(function SpecimenTreeBranch({
  specimen,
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
}: SpecimenTreeBranchProps) {
  const views = indexes.viewsBySpecimenId.get(specimen.id) ?? [];
  const specOpen = !collapsedIds.has(specimen.id);
  const specSel =
    selection.kind === "specimen" && selection.specimenId === specimen.id;
  const specTarget: DropTarget = {
    kind: "specimen",
    specimenId: specimen.id,
  };

  return (
    <div>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: HTML5 drag-and-drop row wrapper; interactive controls inside are native buttons */}
      <div
        draggable
        data-testid={`tree-specimen-${specimen.id}`}
        onDragStart={(e) => {
          e.stopPropagation();
          e.dataTransfer.effectAllowed = "move";
          onDragStartSource({ kind: "specimen", specimenId: specimen.id });
        }}
        onDragEnd={onDragEnd}
        onDragOver={(e) => {
          e.preventDefault();
          onDragOverTarget(specTarget);
        }}
        onDragLeave={onDragLeaveTarget}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onDropTarget(specTarget);
        }}
        className={`flex items-center gap-1 rounded-lg py-1.5 pr-2 text-sm ${dropClassFor(specTarget)}`}
        style={{
          paddingLeft: `${32 + depth * 14}px`,
          backgroundColor: specSel
            ? "var(--color-interest-soft)"
            : "transparent",
          color: specSel ? "var(--color-interest)" : "var(--color-foreground)",
        }}
      >
        {views.length > 0 ? (
          <button
            type="button"
            aria-label={
              specOpen
                ? `Recolher ${specimen.name}`
                : `Expandir ${specimen.name}`
            }
            onClick={() => onToggleCollapse(specimen.id)}
            className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded"
            style={{ color: "var(--color-muted-foreground)" }}
          >
            <ChevronRight
              data-open={specOpen ? "true" : "false"}
              className="chevron-rotate h-4 w-4"
            />
          </button>
        ) : (
          <span className="w-6 shrink-0" />
        )}
        <button
          type="button"
          onClick={() =>
            onSelectNode({ kind: "specimen", specimenId: specimen.id })
          }
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
        >
          <span className="truncate font-medium">{specimen.name}</span>
        </button>
        <span
          className="font-mono text-xs"
          style={{
            color:
              views.length === 0
                ? "var(--color-destructive)"
                : "var(--color-muted-foreground)",
          }}
          title={`Vistas (${views.length}/${MAX_VIEWS_PER_SPECIMEN})`}
        >
          {views.length}/{MAX_VIEWS_PER_SPECIMEN}
        </span>
      </div>

      {specOpen &&
        views.map((view) => (
          <ViewTreeRow
            key={view.id}
            view={view}
            placementCount={
              (indexes.placementsByViewId.get(view.id) ?? []).length
            }
            depth={depth}
            isActiveView={view.id === activeViewId}
            isSelected={
              selection.kind === "view" && selection.viewId === view.id
            }
            onSelectNode={onSelectNode}
            onDragStartSource={onDragStartSource}
            onDragEnd={onDragEnd}
          />
        ))}
    </div>
  );
});
