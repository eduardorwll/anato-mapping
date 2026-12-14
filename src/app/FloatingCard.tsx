import { memo } from "react";
import { resolveSystemColorToken } from "../packages/anatomy-vocabulary/index";
import type {
  AtlasDerivedIndexes,
  AtlasDocumentV2,
  UpdatePinInput,
} from "../packages/annotation-schema/index";
import type { CanvasMode } from "../packages/atlas-canvas/index";
import type { InspectorSelection } from "../packages/atlas-state/index";
import { PinAuthorInspector } from "./inspector/PinAuthorInspector";
import { PinVisualizeInspector } from "./inspector/PinVisualizeInspector";
import { RegionInspector } from "./inspector/RegionInspector";
import { SpecimenInspector } from "./inspector/SpecimenInspector";
import { SystemInspector } from "./inspector/SystemInspector";
import { ViewInspector } from "./inspector/ViewInspector";

interface FloatingCardProps {
  mode: CanvasMode;
  expanded: boolean;
  onToggleExpanded: () => void;
  widthPx: number;
  onWidthChange: (nextWidth: number) => void;
  selection: InspectorSelection;
  atlas: AtlasDocumentV2;
  indexes: AtlasDerivedIndexes;
  activeImageUrl: string | null;
  onSelect: (sel: InspectorSelection, viewIdToActivate?: string) => void;
  onClose: () => void;
  onStartCreation: (kind: "region" | "specimen" | "view") => void;
  onRenameRegion: (regionId: string, name: string) => void;
  onMoveRegion: (regionId: string, targetSystemId: string) => void;
  onDeleteRegion: (regionId: string) => void;
  onRenameSpecimen: (specimenId: string, name: string) => void;
  onMoveSpecimen: (specimenId: string, targetRegionId: string) => void;
  onDeleteSpecimen: (specimenId: string) => void;
  onUpdateViewType: (viewId: string, viewTypeId: string) => void;
  onMoveView: (viewId: string, targetSpecimenId: string) => void;
  onDeleteView: (viewId: string) => void;
  onUpdatePinDef: (pinId: string, patch: UpdatePinInput) => void;
  onUpdatePlacementCoords: (
    placementId: string,
    coords: { x: number; y: number },
  ) => void;
  onFocusPlacement: (placementId: string) => void;
  onRemovePlacementFromView: (placementId: string) => void;
  onDeletePinGlobally: (pinId: string) => void;
}

function resolveSelectionAccentToken(
  selection: InspectorSelection,
  indexes: AtlasDerivedIndexes,
): string {
  if (selection.kind === "system") {
    return resolveSystemColorToken(selection.systemId);
  }
  if (selection.kind === "region") {
    return resolveSystemColorToken(
      indexes.regionsById.get(selection.regionId)?.systemId,
    );
  }
  if (selection.kind === "specimen") {
    const s = indexes.specimensById.get(selection.specimenId);
    const r = s ? indexes.regionsById.get(s.regionId) : undefined;
    return resolveSystemColorToken(r?.systemId);
  }
  if (selection.kind === "view" || selection.kind === "pin") {
    const v = indexes.viewsById.get(selection.viewId);
    const s = v ? indexes.specimensById.get(v.specimenId) : undefined;
    const r = s ? indexes.regionsById.get(s.regionId) : undefined;
    return resolveSystemColorToken(r?.systemId);
  }
  return "--color-interest";
}

export const FloatingCard = memo(function FloatingCard(
  props: FloatingCardProps,
) {
  const { selection, indexes, mode } = props;
  if (selection.kind === "none") return null;

  const accentToken = resolveSelectionAccentToken(selection, indexes);
  const shellSizing = {
    expanded: props.expanded,
    onToggleExpanded: props.onToggleExpanded,
    widthPx: props.widthPx,
    onWidthChange: props.onWidthChange,
    onClose: props.onClose,
    accentToken,
  };

  if (selection.kind === "system") {
    return (
      <SystemInspector
        systemId={selection.systemId}
        mode={mode}
        {...shellSizing}
        indexes={indexes}
        onSelect={props.onSelect}
        onStartCreation={props.onStartCreation}
      />
    );
  }

  if (selection.kind === "region") {
    return (
      <RegionInspector
        key={selection.regionId}
        regionId={selection.regionId}
        mode={mode}
        {...shellSizing}
        indexes={indexes}
        onSelect={props.onSelect}
        onStartCreation={props.onStartCreation}
        onRenameRegion={props.onRenameRegion}
        onMoveRegion={props.onMoveRegion}
        onDeleteRegion={props.onDeleteRegion}
      />
    );
  }

  if (selection.kind === "specimen") {
    return (
      <SpecimenInspector
        key={selection.specimenId}
        specimenId={selection.specimenId}
        mode={mode}
        {...shellSizing}
        atlas={props.atlas}
        indexes={indexes}
        onSelect={props.onSelect}
        onStartCreation={props.onStartCreation}
        onRenameSpecimen={props.onRenameSpecimen}
        onMoveSpecimen={props.onMoveSpecimen}
        onDeleteSpecimen={props.onDeleteSpecimen}
      />
    );
  }

  if (selection.kind === "view") {
    return (
      <ViewInspector
        key={selection.viewId}
        viewId={selection.viewId}
        mode={mode}
        {...shellSizing}
        atlas={props.atlas}
        indexes={indexes}
        onSelect={props.onSelect}
        onUpdateViewType={props.onUpdateViewType}
        onMoveView={props.onMoveView}
        onDeleteView={props.onDeleteView}
      />
    );
  }

  const placement = indexes.placementsById.get(selection.placementId);
  const pin = indexes.pinsById.get(selection.pinId);
  const view = indexes.viewsById.get(selection.viewId);
  if (!placement || !pin || !view) return null;
  const sharedPlacements = indexes.placementsByPinId.get(pin.id) ?? [];

  if (mode === "visualize") {
    return (
      <PinVisualizeInspector
        pin={pin}
        placement={placement}
        view={view}
        sharedPlacements={sharedPlacements}
        activeImageUrl={props.activeImageUrl}
        {...shellSizing}
        indexes={indexes}
        onSelect={props.onSelect}
        onFocusPlacement={props.onFocusPlacement}
      />
    );
  }

  return (
    <PinAuthorInspector
      key={pin.id}
      pin={pin}
      placement={placement}
      sharedPlacements={sharedPlacements}
      {...shellSizing}
      indexes={indexes}
      onSelect={props.onSelect}
      onUpdatePinDef={props.onUpdatePinDef}
      onUpdatePlacementCoords={props.onUpdatePlacementCoords}
      onFocusPlacement={props.onFocusPlacement}
      onRemovePlacementFromView={props.onRemovePlacementFromView}
      onDeletePinGlobally={props.onDeletePinGlobally}
    />
  );
});
