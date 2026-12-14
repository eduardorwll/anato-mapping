import {
  type AtlasDocumentV2,
  serializeAtlasDocument,
} from "../../packages/annotation-schema/index";
import type { FilesystemMovePlan } from "../../packages/atlas-hierarchy/index";
import type { WorkspaceLifecycleEvent } from "../../packages/atlas-state/index";
import type { WorkspaceGateway } from "../../packages/workspace-gateway/index";

export interface HierarchyTxDeps {
  gateway: WorkspaceGateway;
  workspaceRoot: string;
  cancelPendingSave: () => void;
  invalidateImagePrefix: (prefix: string) => void;
  dispatchWorkspace: (action: WorkspaceLifecycleEvent) => void;
  showToast: (msg: string) => void;
}

export async function runHierarchyMoveTx(
  deps: HierarchyTxDeps,
  plan: FilesystemMovePlan,
  nextDoc: AtlasDocumentV2,
  toastMsg: string,
): Promise<string> {
  deps.cancelPendingSave();
  deps.invalidateImagePrefix(plan.fromRelPath);
  const committed = await deps.gateway.moveHierarchyPath(
    deps.workspaceRoot,
    plan.fromRelPath,
    plan.toRelPath,
    serializeAtlasDocument(nextDoc),
  );
  deps.dispatchWorkspace({ type: "UPDATE_ATLAS", atlas: nextDoc });
  deps.showToast(toastMsg);
  return committed.finalRelPath;
}

export async function runHierarchyRemoveTx(
  deps: HierarchyTxDeps,
  removedRelPath: string,
  nextDoc: AtlasDocumentV2,
  toastMsg: string,
): Promise<void> {
  deps.cancelPendingSave();
  deps.invalidateImagePrefix(removedRelPath);
  await deps.gateway.removeWorkspacePath(
    deps.workspaceRoot,
    removedRelPath,
    serializeAtlasDocument(nextDoc),
  );
  deps.dispatchWorkspace({ type: "UPDATE_ATLAS", atlas: nextDoc });
  deps.showToast(toastMsg);
}

export async function runHierarchyEnsureDirTx(
  deps: Pick<
    HierarchyTxDeps,
    "gateway" | "workspaceRoot" | "cancelPendingSave" | "dispatchWorkspace"
  >,
  dirRelPath: string,
  nextDoc: AtlasDocumentV2,
): Promise<void> {
  deps.cancelPendingSave();
  await deps.gateway.ensureHierarchyDir(
    deps.workspaceRoot,
    dirRelPath,
    serializeAtlasDocument(nextDoc),
  );
  deps.dispatchWorkspace({ type: "UPDATE_ATLAS", atlas: nextDoc });
}
