import { Eye, MapPin } from "lucide-react";
import { memo } from "react";
import { getViewTypeById } from "../../packages/anatomy-vocabulary/index";
import type { ViewRecord } from "../../packages/annotation-schema/index";
import type { DragSource } from "../../packages/atlas-hierarchy/index";
import type { InspectorSelection } from "../../packages/atlas-state/index";

interface ViewTreeRowProps {
  view: ViewRecord;
  placementCount: number;
  depth: number;
  isActiveView: boolean;
  isSelected: boolean;
  onSelectNode: (sel: InspectorSelection, viewIdToActivate?: string) => void;
  onDragStartSource: (source: DragSource) => void;
  onDragEnd: () => void;
}

export const ViewTreeRow = memo(function ViewTreeRow({
  view,
  placementCount,
  depth,
  isActiveView,
  isSelected,
  onSelectNode,
  onDragStartSource,
  onDragEnd,
}: ViewTreeRowProps) {
  const viewVocab = getViewTypeById(view.viewTypeId);
  const viewLabel = viewVocab?.label ?? view.viewTypeId;
  const highlighted = isSelected || isActiveView;

  return (
    <button
      type="button"
      draggable
      data-testid={`tree-view-${view.id}`}
      onDragStart={(e) => {
        e.stopPropagation();
        e.dataTransfer.effectAllowed = "move";
        onDragStartSource({ kind: "view", viewId: view.id });
      }}
      onDragEnd={onDragEnd}
      onClick={() => onSelectNode({ kind: "view", viewId: view.id }, view.id)}
      className="btn-tactile flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg py-1.5 pr-2 text-left text-sm"
      style={{
        paddingLeft: `${48 + depth * 14}px`,
        backgroundColor: highlighted
          ? "var(--color-interest-soft)"
          : "transparent",
        color: highlighted
          ? "var(--color-interest)"
          : "var(--color-foreground)",
      }}
    >
      <span className="flex min-w-0 items-center gap-2">
        <Eye className="h-4 w-4 shrink-0" />
        <span className="truncate">{viewLabel}</span>
      </span>
      <span
        className="inline-flex shrink-0 items-center gap-1 font-mono text-xs"
        style={{ color: "var(--color-muted-foreground)" }}
      >
        <MapPin className="h-3.5 w-3.5" />
        {placementCount}
      </span>
    </button>
  );
});
