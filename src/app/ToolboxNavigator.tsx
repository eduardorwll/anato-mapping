import {
  FolderPlus,
  ImagePlus,
  PackagePlus,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import type {
  AtlasDerivedIndexes,
  StagingEntry,
} from "../packages/annotation-schema/index";
import type { DragSource, DropTarget } from "../packages/atlas-hierarchy/index";
import type {
  DragMoveState,
  InspectorSelection,
} from "../packages/atlas-state/index";
import { UI_LIMITS, UI_STORAGE_KEYS } from "./config/ui-config";
import { usePointerResize } from "./hooks/usePointerResize";
import { HierarchyTree } from "./navigator/HierarchyTree";
import { StagingInbox } from "./navigator/StagingInbox";

const {
  default: DEFAULT_SPLIT,
  min: MIN_SPLIT_PERCENT,
  max: MAX_SPLIT_PERCENT,
} = UI_LIMITS.sidebarSplit;
const { min: MIN_SIDEBAR_WIDTH, max: MAX_SIDEBAR_WIDTH } =
  UI_LIMITS.sidebarWidth;

function readInitialSplitRatio(): number {
  try {
    const raw = window.localStorage.getItem(UI_STORAGE_KEYS.sidebarSplitRatio);
    if (!raw) return DEFAULT_SPLIT;
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) {
      return Math.min(MAX_SPLIT_PERCENT, Math.max(MIN_SPLIT_PERCENT, parsed));
    }
  } catch {
    // Ignore storage unavailability.
  }
  return DEFAULT_SPLIT;
}

interface ToolboxNavigatorProps {
  workspaceName: string;
  expanded: boolean;
  onToggleExpanded: () => void;
  widthPx: number;
  onWidthChange: (nextWidth: number) => void;
  indexes: AtlasDerivedIndexes;
  staging: StagingEntry[];
  selection: InspectorSelection;
  activeViewId: string | null;
  dragState: DragMoveState;
  onSelectNode: (sel: InspectorSelection, viewIdToActivate?: string) => void;
  onStartCreation: (kind: "region" | "specimen" | "view") => void;
  onIngestFolder: () => void;
  onIngestImages: () => void;
  onDragStartSource: (source: DragSource) => void;
  onDragOverTarget: (target: DropTarget) => void;
  onDragLeaveTarget: () => void;
  onDropTarget: (target: DropTarget) => void;
  onDragEnd: () => void;
  onPreviewStagingFile: (entry: StagingEntry) => void;
}

export const ToolboxNavigator = memo(function ToolboxNavigator({
  workspaceName,
  expanded,
  onToggleExpanded,
  widthPx,
  onWidthChange,
  indexes,
  staging,
  selection,
  activeViewId,
  dragState,
  onSelectNode,
  onStartCreation,
  onIngestFolder,
  onIngestImages,
  onDragStartSource,
  onDragOverTarget,
  onDragLeaveTarget,
  onDropTarget,
  onDragEnd,
  onPreviewStagingFile,
}: ToolboxNavigatorProps) {
  const splitContainerRef = useRef<HTMLDivElement | null>(null);
  const [splitRatio, setSplitRatio] = useState<number>(readInitialSplitRatio);

  const persistSplitRatio = useCallback((next: number) => {
    try {
      window.localStorage.setItem(
        UI_STORAGE_KEYS.sidebarSplitRatio,
        String(Math.round(next)),
      );
    } catch {
      // Ignore storage unavailability.
    }
  }, []);

  useEffect(() => {
    persistSplitRatio(splitRatio);
  }, [persistSplitRatio, splitRatio]);

  const resizeVertical = usePointerResize({
    axis: "y",
    min: MIN_SPLIT_PERCENT,
    max: MAX_SPLIT_PERCENT,
  });

  const resizeHorizontal = usePointerResize({
    axis: "x",
    min: MIN_SIDEBAR_WIDTH,
    max: MAX_SIDEBAR_WIDTH,
  });

  const startVerticalResize = useCallback(
    (startY: number) => {
      const rectHeight =
        splitContainerRef.current?.getBoundingClientRect().height ?? 0;
      const scalePx = (rectHeight > 120 ? rectHeight : 500) / 100;
      resizeVertical(startY, splitRatio, scalePx, setSplitRatio);
    },
    [resizeVertical, splitRatio],
  );

  const startHorizontalResize = useCallback(
    (startX: number) => {
      resizeHorizontal(startX, widthPx, 1, (next) =>
        onWidthChange(Math.round(next)),
      );
    },
    [onWidthChange, resizeHorizontal, widthPx],
  );

  return (
    <>
      <div
        data-testid="left-panel-toggle-wrap"
        className={`pointer-events-auto absolute left-6 top-5 z-40 rounded-xl transition-all duration-200 ${
          expanded ? "" : "p-1 hud-surface"
        }`}
      >
        <button
          type="button"
          data-testid="left-sidebar-toggle"
          aria-expanded={expanded}
          aria-label={
            expanded ? "Recolher barra lateral" : "Abrir barra lateral"
          }
          title={
            expanded ? "Recolher barra lateral ([)" : "Abrir barra lateral ([)"
          }
          onClick={onToggleExpanded}
          className="btn-tactile flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors hover:opacity-85"
          style={{
            color: expanded
              ? "var(--color-foreground)"
              : "var(--color-muted-foreground)",
          }}
        >
          {expanded ? (
            <PanelLeftClose className="h-5 w-5" />
          ) : (
            <PanelLeftOpen className="h-5 w-5" />
          )}
        </button>
      </div>

      <aside
        aria-label="Navegador do Atlas"
        aria-hidden={!expanded}
        inert={!expanded}
        data-testid="toolbox-navigator"
        data-expanded={expanded ? "true" : "false"}
        className="left-floating-panel pointer-events-auto absolute bottom-4 left-4 top-3 z-30 flex flex-col overflow-hidden rounded-2xl text-sm hud-surface"
        style={{ width: `${widthPx}px` }}
      >
        {/* Header right next to the floating collapse button, directly above the hierarchy search */}
        <div
          className="flex shrink-0 items-center border-b py-3.5 pl-13 pr-4"
          style={{ borderColor: "var(--color-border)" }}
        >
          <h2
            data-testid="sidebar-workspace-name"
            className="truncate text-base font-semibold leading-tight"
          >
            {workspaceName}
          </h2>
        </div>

        <div ref={splitContainerRef} className="flex min-h-0 flex-1 flex-col">
          {/* QUADRANTE SUPERIOR: Hierarquia do Atlas */}
          <div
            className="flex min-h-0 flex-col overflow-hidden"
            style={{ flex: `${splitRatio} 1 0%`, minHeight: 0 }}
          >
            <HierarchyTree
              indexes={indexes}
              selection={selection}
              activeViewId={activeViewId}
              dragState={dragState}
              onSelectNode={onSelectNode}
              onDragStartSource={onDragStartSource}
              onDragOverTarget={onDragOverTarget}
              onDragLeaveTarget={onDragLeaveTarget}
              onDropTarget={onDropTarget}
              onDragEnd={onDragEnd}
            />
          </div>

          {/* DIVISOR REDIMENSIONÁVEL + BOTÕES DE CRIAÇÃO ENTRE OS QUADRANTES */}
          <div className="shrink-0">
            <div
              className="resize-handle-y relative flex h-3 items-center justify-center border-y"
              style={{
                borderColor: "var(--color-border)",
                backgroundColor: "var(--color-background)",
              }}
            >
              <hr
                tabIndex={0}
                aria-orientation="horizontal"
                aria-label="Redimensionar quadrantes da barra lateral"
                aria-valuemin={MIN_SPLIT_PERCENT}
                aria-valuemax={MAX_SPLIT_PERCENT}
                aria-valuenow={Math.round(splitRatio)}
                data-testid="sidebar-vertical-splitter"
                onPointerDown={(e) => {
                  e.preventDefault();
                  startVerticalResize(e.clientY);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setSplitRatio((r) => Math.max(MIN_SPLIT_PERCENT, r - 4));
                  } else if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setSplitRatio((r) => Math.min(MAX_SPLIT_PERCENT, r + 4));
                  }
                }}
                className="m-0 h-1 w-10 cursor-row-resize rounded-full border-0 focus:outline-none"
                style={{ backgroundColor: "var(--color-border-strong)" }}
              />
            </div>

            <div
              data-testid="sidebar-creation-actions"
              className="flex flex-wrap gap-1.5 border-b p-2.5"
              style={{ borderColor: "var(--color-border)" }}
            >
              <button
                type="button"
                onClick={() => onStartCreation("region")}
                className="btn-tactile inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium"
                style={{
                  backgroundColor: "var(--color-interest-soft)",
                  color: "var(--color-interest)",
                  border: "1px solid var(--color-interest-border)",
                }}
              >
                <FolderPlus className="h-4 w-4 shrink-0" />
                <span>Adicionar região</span>
              </button>
              <button
                type="button"
                onClick={() => onStartCreation("specimen")}
                className="btn-tactile inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium"
                style={{
                  backgroundColor: "var(--color-interest-soft)",
                  color: "var(--color-interest)",
                  border: "1px solid var(--color-interest-border)",
                }}
              >
                <PackagePlus className="h-4 w-4 shrink-0" />
                <span>Adicionar peça</span>
              </button>
              <button
                type="button"
                onClick={() => onStartCreation("view")}
                className="btn-tactile inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium"
                style={{
                  backgroundColor: "var(--color-interest)",
                  color: "var(--color-interest-foreground)",
                }}
              >
                <ImagePlus className="h-4 w-4 shrink-0" />
                <span>Adicionar vista</span>
              </button>
            </div>
          </div>

          {/* QUADRANTE INFERIOR: Pasta de origem */}
          <div
            className="flex min-h-0 flex-col overflow-hidden"
            style={{ flex: `${100 - splitRatio} 1 0%`, minHeight: 0 }}
          >
            <StagingInbox
              staging={staging}
              onIngestFolder={onIngestFolder}
              onIngestImages={onIngestImages}
              onDragStartSource={onDragStartSource}
              onDragEnd={onDragEnd}
              onPreviewStagingFile={onPreviewStagingFile}
            />
          </div>
        </div>

        {/* ALÇA HORIZONTAL NA BORDA DIREITA */}
        <hr
          tabIndex={0}
          aria-orientation="vertical"
          aria-label="Redimensionar largura da barra lateral"
          aria-valuemin={MIN_SIDEBAR_WIDTH}
          aria-valuemax={MAX_SIDEBAR_WIDTH}
          aria-valuenow={widthPx}
          data-testid="sidebar-horizontal-resizer"
          onPointerDown={(e) => {
            e.preventDefault();
            startHorizontalResize(e.clientX);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") {
              e.preventDefault();
              onWidthChange(Math.max(MIN_SIDEBAR_WIDTH, widthPx - 16));
            } else if (e.key === "ArrowRight") {
              e.preventDefault();
              onWidthChange(Math.min(MAX_SIDEBAR_WIDTH, widthPx + 16));
            }
          }}
          className="resize-handle-x absolute bottom-0 right-0 top-0 z-20 m-0 h-auto w-2 cursor-col-resize border-0 focus:outline-none"
        />
      </aside>
    </>
  );
});
