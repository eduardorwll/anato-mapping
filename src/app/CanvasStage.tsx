import { Image as ImageIcon } from "lucide-react";
import type {
  AtlasDerivedIndexes,
  StagingEntry,
  ViewRecord,
} from "../packages/annotation-schema/index";
import {
  AtlasCanvas,
  type CanvasFocusRequest,
  type CanvasMode,
  type CanvasPinItem,
  type ReusablePinCandidate,
} from "../packages/atlas-canvas/index";
import type {
  InspectorEvent,
  InspectorSelection,
} from "../packages/atlas-state/index";
import type { Point2D, Size2D } from "../packages/viewport-math/index";

interface CanvasStageProps {
  workspaceName: string;
  activeImageUrl: string | null;
  activeView: ViewRecord | undefined;
  previewStagingEntry: StagingEntry | null;
  canvasPins: ReadonlyArray<CanvasPinItem>;
  visiblePlacementIds: ReadonlySet<string>;
  reusableCandidates: ReadonlyArray<ReusablePinCandidate>;
  mode: CanvasMode;
  selection: InspectorSelection;
  indexes: AtlasDerivedIndexes;
  focusRequest: CanvasFocusRequest | null;
  leftInsetPx: number;
  rightInsetPx: number;
  onImageNaturalSize: (size: Size2D) => void;
  onDispatchSelection: (action: InspectorEvent) => void;
  onExpandRightPanel: () => void;
  onCreateNewPin: (percent: Point2D, name: string) => void;
  onReuseExistingPin: (pinId: string, percent: Point2D) => void;
  onMovePlacement: (placementId: string, percent: Point2D) => void;
}

export function CanvasStage({
  workspaceName,
  activeImageUrl,
  activeView,
  previewStagingEntry,
  canvasPins,
  visiblePlacementIds,
  reusableCandidates,
  mode,
  selection,
  indexes,
  focusRequest,
  leftInsetPx,
  rightInsetPx,
  onImageNaturalSize,
  onDispatchSelection,
  onExpandRightPanel,
  onCreateNewPin,
  onReuseExistingPin,
  onMovePlacement,
}: CanvasStageProps) {
  if (activeImageUrl && activeView) {
    return (
      <AtlasCanvas
        imageUrl={activeImageUrl}
        imageAlt={activeView.imageFileName}
        pins={canvasPins}
        visiblePlacementIds={visiblePlacementIds}
        reusableCandidates={reusableCandidates}
        currentSpecimenId={activeView.specimenId}
        mode={mode}
        selectedPlacementId={
          selection.kind === "pin" ? selection.placementId : null
        }
        focusRequest={focusRequest}
        leftInsetPx={leftInsetPx}
        rightInsetPx={rightInsetPx}
        onImageNaturalSize={onImageNaturalSize}
        onSelectPlacement={(placementId) => {
          if (!placementId) {
            onDispatchSelection({
              type: "SELECT_VIEW",
              viewId: activeView.id,
            });
            return;
          }
          const pl = indexes.placementsById.get(placementId);
          if (!pl) return;
          onDispatchSelection({
            type: "SELECT_PIN",
            viewId: activeView.id,
            placementId: pl.id,
            pinId: pl.pinId,
          });
          onExpandRightPanel();
        }}
        onCreateNewPin={onCreateNewPin}
        onReuseExistingPin={onReuseExistingPin}
        onMovePlacement={onMovePlacement}
      />
    );
  }

  if (activeImageUrl && previewStagingEntry) {
    return (
      <div
        className="flex h-full w-full flex-col items-center justify-center gap-3 p-6"
        style={{ backgroundColor: "var(--color-canvas)" }}
      >
        <div
          className="rounded-full px-3.5 py-1.5 text-sm font-medium hud-surface"
          style={{ color: "var(--color-interest)" }}
        >
          Pré-visualização da Pasta de origem: {previewStagingEntry.name} —
          arraste para Sistema, Região ou Peça
        </div>
        <img
          src={activeImageUrl}
          alt={previewStagingEntry.name}
          className="max-h-[75vh] max-w-full rounded-xl object-contain"
        />
      </div>
    );
  }

  return (
    <div
      className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center"
      style={{ backgroundColor: "var(--color-canvas)" }}
    >
      <ImageIcon
        className="h-12 w-12"
        style={{ color: "var(--color-muted-foreground)" }}
      />
      <p
        className="max-w-md text-sm"
        style={{ color: "var(--color-muted-foreground)" }}
      >
        Workspace <strong>{workspaceName}</strong> pronto. Use os botões na
        barra lateral para criar uma Região, Peça e Vista a partir da Pasta de
        origem.
      </p>
    </div>
  );
}
