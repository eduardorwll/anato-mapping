import { resolveSystemColorToken } from "../packages/anatomy-vocabulary/index";
import type {
  AtlasDerivedIndexes,
  AtlasDocumentV2,
  StagingEntry,
  ViewRecord,
} from "../packages/annotation-schema/index";
import type {
  CanvasPinItem,
  ReusablePinCandidate,
} from "../packages/atlas-canvas/index";
import type {
  InspectorEvent,
  InspectorSelection,
} from "../packages/atlas-state/index";

export function buildCanvasPins(
  activeView: ViewRecord | undefined,
  indexes: AtlasDerivedIndexes | null,
): CanvasPinItem[] {
  if (!activeView || !indexes) return [];
  const spec = indexes.specimensById.get(activeView.specimenId);
  const reg = spec ? indexes.regionsById.get(spec.regionId) : undefined;
  const colorToken = resolveSystemColorToken(reg?.systemId);

  return (indexes.placementsByViewId.get(activeView.id) ?? []).flatMap((pl) => {
    const def = indexes.pinsById.get(pl.pinId);
    if (!def) return [];
    return [
      {
        placementId: pl.id,
        pinId: def.id,
        name: def.name,
        synonyms: def.synonyms,
        x: pl.x,
        y: pl.y,
        colorToken,
        viewCount: (indexes.viewsByPinId.get(def.id) ?? []).length,
      },
    ];
  });
}

export function buildReusableCandidates(
  atlas: AtlasDocumentV2 | null,
  indexes: AtlasDerivedIndexes | null,
  activeView: ViewRecord | undefined,
): ReusablePinCandidate[] {
  if (!atlas || !indexes || !activeView) return [];
  const currentViewPinIds = new Set(
    (indexes.placementsByViewId.get(activeView.id) ?? []).map((pl) => pl.pinId),
  );
  return atlas.pins.map((pin) => {
    const views = indexes.viewsByPinId.get(pin.id) ?? [];
    return {
      pinId: pin.id,
      name: pin.name,
      synonyms: pin.synonyms,
      specimenIds: Array.from(new Set(views.map((v) => v.specimenId))),
      viewCount: views.length,
      alreadyInCurrentView: currentViewPinIds.has(pin.id),
    };
  });
}

export function deriveActiveMediaTarget(
  activeViewId: string | null,
  indexes: AtlasDerivedIndexes | null,
  previewStagingEntry: StagingEntry | null,
): {
  activeView: ViewRecord | undefined;
  activeTargetRelPath: string | null;
  activeTargetMime: string;
} {
  const activeView =
    activeViewId && indexes ? indexes.viewsById.get(activeViewId) : undefined;
  if (activeView) {
    return {
      activeView,
      activeTargetRelPath: activeView.relativePath,
      activeTargetMime: activeView.mimeType,
    };
  }
  return {
    activeView: undefined,
    activeTargetRelPath: previewStagingEntry?.relativePath ?? null,
    activeTargetMime: previewStagingEntry?.mimeType ?? "image/png",
  };
}

export function selectionToEvent(sel: InspectorSelection): InspectorEvent {
  switch (sel.kind) {
    case "none":
      return { type: "CLEAR" };
    case "system":
      return { type: "SELECT_SYSTEM", systemId: sel.systemId };
    case "region":
      return { type: "SELECT_REGION", regionId: sel.regionId };
    case "specimen":
      return { type: "SELECT_SPECIMEN", specimenId: sel.specimenId };
    case "view":
      return { type: "SELECT_VIEW", viewId: sel.viewId };
    case "pin":
      return {
        type: "SELECT_PIN",
        viewId: sel.viewId,
        placementId: sel.placementId,
        pinId: sel.pinId,
      };
  }
}
