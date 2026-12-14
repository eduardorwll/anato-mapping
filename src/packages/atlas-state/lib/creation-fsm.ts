import { isLeafSystem } from "../../anatomy-vocabulary/index";
import type { AtlasDocumentV2 } from "../../annotation-schema/index";
import type { DropTarget } from "../../atlas-hierarchy/index";
import type { InspectorSelection } from "./inspector-fsm";

export type CreationTargetKind = "region" | "specimen" | "view";

export interface CreationContextDraft {
  systemId: string | null;
  regionId: string | null;
  specimenId: string | null;
}

export type CreationFlowState =
  | { kind: "closed" }
  | {
      kind: "needs-parent-context";
      targetKind: CreationTargetKind;
      context: CreationContextDraft;
      preselectedStagingPath: string | null;
    }
  | {
      kind: "filling-details";
      targetKind: CreationTargetKind;
      context: CreationContextDraft;
      nameDraft: string;
      viewTypeId: string | null;
      selectedStagingPath: string | null;
    }
  | {
      kind: "committing";
      targetKind: CreationTargetKind;
      context: CreationContextDraft;
      nameDraft: string;
      viewTypeId: string | null;
      selectedStagingPath: string | null;
    }
  | {
      kind: "failed";
      targetKind: CreationTargetKind;
      context: CreationContextDraft;
      nameDraft: string;
      viewTypeId: string | null;
      selectedStagingPath: string | null;
      errorMessage: string;
    };

export type CreationFlowEvent =
  | { type: "CLOSE" }
  | { type: "SET_SYSTEM"; systemId: string | null }
  | { type: "SET_REGION"; regionId: string | null }
  | { type: "SET_SPECIMEN"; specimenId: string | null }
  | { type: "CONTINUE_TO_DETAILS" }
  | { type: "SET_NAME"; name: string }
  | { type: "SET_VIEW_TYPE"; viewTypeId: string | null }
  | { type: "SET_STAGING_PATH"; path: string | null }
  | { type: "SUBMIT" }
  | { type: "COMMIT_FAILED"; errorMessage: string };

function resolveFromSpecimenId(
  specimenId: string | undefined,
  atlas: AtlasDocumentV2,
): CreationContextDraft {
  const spec = specimenId
    ? atlas.specimens.find((s) => s.id === specimenId)
    : undefined;
  const region = spec
    ? atlas.regions.find((r) => r.id === spec.regionId)
    : undefined;
  return {
    systemId: region?.systemId ?? null,
    regionId: region?.id ?? null,
    specimenId: spec?.id ?? null,
  };
}

export function resolveContextFromSelection(
  selection: InspectorSelection,
  atlas: AtlasDocumentV2,
): CreationContextDraft {
  switch (selection.kind) {
    case "system":
      return {
        systemId: isLeafSystem(selection.systemId) ? selection.systemId : null,
        regionId: null,
        specimenId: null,
      };
    case "region": {
      const region = atlas.regions.find((r) => r.id === selection.regionId);
      return {
        systemId: region?.systemId ?? null,
        regionId: region?.id ?? null,
        specimenId: null,
      };
    }
    case "specimen":
      return resolveFromSpecimenId(selection.specimenId, atlas);
    case "view":
    case "pin": {
      const view = atlas.views.find((v) => v.id === selection.viewId);
      return resolveFromSpecimenId(view?.specimenId, atlas);
    }
    default:
      return { systemId: null, regionId: null, specimenId: null };
  }
}

export function isParentContextReady(
  targetKind: CreationTargetKind,
  ctx: CreationContextDraft,
): boolean {
  if (targetKind === "region") {
    return Boolean(ctx.systemId && isLeafSystem(ctx.systemId));
  }
  if (targetKind === "specimen") {
    return Boolean(ctx.systemId && ctx.regionId);
  }
  return Boolean(ctx.systemId && ctx.regionId && ctx.specimenId);
}

export function openCreationFlow(
  targetKind: CreationTargetKind,
  selection: InspectorSelection,
  atlas: AtlasDocumentV2,
  preselectedStagingPath: string | null = null,
): CreationFlowState {
  const context = resolveContextFromSelection(selection, atlas);
  if (isParentContextReady(targetKind, context)) {
    return {
      kind: "filling-details",
      targetKind,
      context,
      nameDraft: "",
      viewTypeId: null,
      selectedStagingPath: preselectedStagingPath,
    };
  }
  return {
    kind: "needs-parent-context",
    targetKind,
    context,
    preselectedStagingPath,
  };
}

export function openViewCreationForSpecimen(
  specimenId: string,
  atlas: AtlasDocumentV2,
  stagingPath: string | null = null,
): CreationFlowState {
  const context = resolveContextFromSelection(
    { kind: "specimen", specimenId },
    atlas,
  );
  if (!isParentContextReady("view", context)) {
    return {
      kind: "needs-parent-context",
      targetKind: "view",
      context,
      preselectedStagingPath: stagingPath,
    };
  }
  return {
    kind: "filling-details",
    targetKind: "view",
    context,
    nameDraft: "",
    viewTypeId: null,
    selectedStagingPath: stagingPath,
  };
}

/**
 * Opens guided view creation when a staging photo or subdirectory is dropped
 * onto a Leaf System, Region, or Specimen — pre-filling available parent context.
 */
export function openViewCreationFromDrop(
  target: DropTarget,
  atlas: AtlasDocumentV2,
  stagingPath: string | null = null,
): CreationFlowState {
  if (target.kind === "specimen") {
    return openViewCreationForSpecimen(target.specimenId, atlas, stagingPath);
  }
  if (target.kind === "region") {
    const context = resolveContextFromSelection(
      { kind: "region", regionId: target.regionId },
      atlas,
    );
    return {
      kind: "needs-parent-context",
      targetKind: "view",
      context,
      preselectedStagingPath: stagingPath,
    };
  }
  const context = resolveContextFromSelection(
    { kind: "system", systemId: target.systemId },
    atlas,
  );
  return {
    kind: "needs-parent-context",
    targetKind: "view",
    context,
    preselectedStagingPath: stagingPath,
  };
}

function withContextUpdate(
  state: Exclude<CreationFlowState, { kind: "closed" }>,
  nextContext: CreationContextDraft,
): CreationFlowState {
  if (state.kind === "needs-parent-context") {
    return { ...state, context: nextContext };
  }
  return {
    kind: "needs-parent-context",
    targetKind: state.targetKind,
    context: nextContext,
    preselectedStagingPath: state.selectedStagingPath,
  };
}

function reduceDetailsState(
  state: Extract<CreationFlowState, { kind: "filling-details" | "failed" }>,
  event: CreationFlowEvent,
): CreationFlowState {
  switch (event.type) {
    case "SET_NAME":
      return { ...state, kind: "filling-details", nameDraft: event.name };
    case "SET_VIEW_TYPE":
      return {
        ...state,
        kind: "filling-details",
        viewTypeId: event.viewTypeId,
      };
    case "SET_STAGING_PATH":
      return {
        ...state,
        kind: "filling-details",
        selectedStagingPath: event.path,
      };
    case "SUBMIT":
      return {
        kind: "committing",
        targetKind: state.targetKind,
        context: state.context,
        nameDraft: state.nameDraft,
        viewTypeId: state.viewTypeId,
        selectedStagingPath: state.selectedStagingPath,
      };
    default:
      return state;
  }
}

export function reduceCreationFlow(
  state: CreationFlowState,
  event: CreationFlowEvent,
): CreationFlowState {
  if (event.type === "CLOSE") return { kind: "closed" };
  if (state.kind === "closed") return state;

  if (event.type === "SET_SYSTEM") {
    return withContextUpdate(state, {
      systemId: event.systemId,
      regionId: null,
      specimenId: null,
    });
  }
  if (event.type === "SET_REGION") {
    return withContextUpdate(state, {
      ...state.context,
      regionId: event.regionId,
      specimenId: null,
    });
  }
  if (event.type === "SET_SPECIMEN") {
    return withContextUpdate(state, {
      ...state.context,
      specimenId: event.specimenId,
    });
  }
  if (event.type === "CONTINUE_TO_DETAILS") {
    if (
      state.kind !== "needs-parent-context" ||
      !isParentContextReady(state.targetKind, state.context)
    ) {
      return state;
    }
    return {
      kind: "filling-details",
      targetKind: state.targetKind,
      context: state.context,
      nameDraft: "",
      viewTypeId: null,
      selectedStagingPath: state.preselectedStagingPath,
    };
  }
  if (event.type === "COMMIT_FAILED") {
    if (state.kind !== "committing") return state;
    return {
      kind: "failed",
      targetKind: state.targetKind,
      context: state.context,
      nameDraft: state.nameDraft,
      viewTypeId: state.viewTypeId,
      selectedStagingPath: state.selectedStagingPath,
      errorMessage: event.errorMessage,
    };
  }
  if (state.kind === "filling-details" || state.kind === "failed") {
    return reduceDetailsState(state, event);
  }
  return state;
}
