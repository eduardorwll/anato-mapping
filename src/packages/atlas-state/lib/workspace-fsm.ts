import type {
  AtlasDocumentV2,
  StagingEntry,
} from "../../annotation-schema/index";

export type WorkspaceDirtyState = "clean" | "saving" | "error";

export type WorkspaceLifecycleState =
  | { kind: "empty" }
  | { kind: "loading"; targetLabel: string }
  | {
      kind: "ready";
      workspaceRoot: string;
      atlas: AtlasDocumentV2;
      staging: StagingEntry[];
      dirtyState: WorkspaceDirtyState;
      errorMessage?: string;
    };

export type WorkspaceLifecycleEvent =
  | { type: "START_LOADING"; targetLabel: string }
  | {
      type: "WORKSPACE_LOADED";
      workspaceRoot: string;
      atlas: AtlasDocumentV2;
      staging: StagingEntry[];
    }
  | { type: "LOAD_FAILED" }
  | { type: "UPDATE_ATLAS"; atlas: AtlasDocumentV2 }
  | { type: "UPDATE_STAGING"; staging: StagingEntry[] }
  | {
      type: "SYNC_WORKSPACE";
      atlas: AtlasDocumentV2;
      staging: StagingEntry[];
    }
  | { type: "BEGIN_SAVE" }
  | { type: "SAVE_SUCCEEDED" }
  | { type: "SAVE_FAILED"; errorMessage: string }
  | { type: "CLOSE_WORKSPACE" };

export function reduceWorkspaceLifecycle(
  state: WorkspaceLifecycleState,
  event: WorkspaceLifecycleEvent,
): WorkspaceLifecycleState {
  switch (event.type) {
    case "START_LOADING":
      return { kind: "loading", targetLabel: event.targetLabel };
    case "WORKSPACE_LOADED":
      return {
        kind: "ready",
        workspaceRoot: event.workspaceRoot,
        atlas: event.atlas,
        staging: event.staging,
        dirtyState: "clean",
      };
    case "LOAD_FAILED":
      return state.kind === "loading" ? { kind: "empty" } : state;
    case "UPDATE_ATLAS":
      if (state.kind !== "ready") return state;
      return {
        ...state,
        atlas: event.atlas,
        dirtyState: "clean",
        errorMessage: undefined,
      };
    case "UPDATE_STAGING":
      if (state.kind !== "ready") return state;
      return { ...state, staging: event.staging };
    case "SYNC_WORKSPACE":
      if (state.kind !== "ready") return state;
      return {
        ...state,
        atlas: event.atlas,
        staging: event.staging,
        dirtyState: "clean",
        errorMessage: undefined,
      };
    case "BEGIN_SAVE":
      if (state.kind !== "ready") return state;
      return { ...state, dirtyState: "saving", errorMessage: undefined };
    case "SAVE_SUCCEEDED":
      if (state.kind !== "ready") return state;
      return { ...state, dirtyState: "clean", errorMessage: undefined };
    case "SAVE_FAILED":
      if (state.kind !== "ready") return state;
      return {
        ...state,
        dirtyState: "error",
        errorMessage: event.errorMessage,
      };
    case "CLOSE_WORKSPACE":
      return { kind: "empty" };
  }
}
