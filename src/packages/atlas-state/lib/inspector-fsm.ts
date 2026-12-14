import { getSystemById } from "../../anatomy-vocabulary/index";
import type { AtlasDocumentV2 } from "../../annotation-schema/index";

export type InspectorSelection =
  | { kind: "none" }
  | { kind: "system"; systemId: string }
  | { kind: "region"; regionId: string }
  | { kind: "specimen"; specimenId: string }
  | { kind: "view"; viewId: string }
  | { kind: "pin"; viewId: string; placementId: string; pinId: string };

export type InspectorEvent =
  | { type: "CLEAR" }
  | { type: "SELECT_SYSTEM"; systemId: string }
  | { type: "SELECT_REGION"; regionId: string }
  | { type: "SELECT_SPECIMEN"; specimenId: string }
  | { type: "SELECT_VIEW"; viewId: string }
  | { type: "SELECT_PIN"; viewId: string; placementId: string; pinId: string };

export function reduceInspectorSelection(
  _state: InspectorSelection,
  event: InspectorEvent,
): InspectorSelection {
  switch (event.type) {
    case "CLEAR":
      return { kind: "none" };
    case "SELECT_SYSTEM":
      return { kind: "system", systemId: event.systemId };
    case "SELECT_REGION":
      return { kind: "region", regionId: event.regionId };
    case "SELECT_SPECIMEN":
      return { kind: "specimen", specimenId: event.specimenId };
    case "SELECT_VIEW":
      return { kind: "view", viewId: event.viewId };
    case "SELECT_PIN":
      return {
        kind: "pin",
        viewId: event.viewId,
        placementId: event.placementId,
        pinId: event.pinId,
      };
  }
}

/**
 * Ensures the active selection always points to an existing entity in `atlas`,
 * gracefully falling back to parent entities after deletions.
 */
export function reconcileInspectorSelection(
  selection: InspectorSelection,
  atlas: AtlasDocumentV2,
): InspectorSelection {
  switch (selection.kind) {
    case "none":
      return selection;
    case "system":
      return getSystemById(selection.systemId) ? selection : { kind: "none" };
    case "region":
      return atlas.regions.some((r) => r.id === selection.regionId)
        ? selection
        : { kind: "none" };
    case "specimen":
      return atlas.specimens.some((s) => s.id === selection.specimenId)
        ? selection
        : { kind: "none" };
    case "view":
      return atlas.views.some((v) => v.id === selection.viewId)
        ? selection
        : { kind: "none" };
    case "pin": {
      const pl = atlas.placements.find(
        (item) =>
          item.id === selection.placementId &&
          item.viewId === selection.viewId &&
          item.pinId === selection.pinId,
      );
      if (pl) return selection;
      if (atlas.views.some((v) => v.id === selection.viewId)) {
        return { kind: "view", viewId: selection.viewId };
      }
      return { kind: "none" };
    }
  }
}
