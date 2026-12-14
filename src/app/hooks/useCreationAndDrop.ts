import { type Dispatch, useCallback } from "react";
import {
  type AtlasDocumentV2,
  serializeAtlasDocument,
} from "../../packages/annotation-schema/index";
import {
  addRegion,
  addSpecimen,
  addView,
  canReparent,
  type DragSource,
  type DropTarget,
  moveRegion,
  moveSpecimen,
  moveView,
} from "../../packages/atlas-hierarchy/index";
import {
  type CreationFlowEvent,
  type CreationFlowState,
  type DragMoveEvent,
  type DragMoveState,
  type InspectorEvent,
  openViewCreationFromDrop,
  type WorkspaceLifecycleEvent,
} from "../../packages/atlas-state/index";
import type { WorkspaceGateway } from "../../packages/workspace-gateway/index";
import { runHierarchyEnsureDirTx, runHierarchyMoveTx } from "./runHierarchyTx";

function resolveStagingDropPath(source: DragSource): string | null {
  if (source.kind === "staging-file") return source.relativePath;
  if (source.kind === "staging-directory") return source.firstImagePath;
  return null;
}

function isStagingPromotion(
  source: DragSource,
  action: string | undefined,
): boolean {
  const fromStaging =
    source.kind === "staging-file" || source.kind === "staging-directory";
  return (
    fromStaging &&
    (action === "promote-staging" || action === "guide-create-from-staging")
  );
}

interface EnsureDirCreationArgs {
  creationFlow: Extract<CreationFlowState, { kind: "filling-details" }>;
  atlas: AtlasDocumentV2;
  txDeps: {
    gateway: WorkspaceGateway;
    workspaceRoot: string;
    cancelPendingSave: () => void;
    dispatchWorkspace: Dispatch<WorkspaceLifecycleEvent>;
  };
  dispatchSelection: Dispatch<InspectorEvent>;
  dispatchCreation: (ev: CreationFlowEvent) => void;
  showToast: (msg: string) => void;
}

async function createFolderEntityFromModal({
  creationFlow,
  atlas,
  txDeps,
  dispatchSelection,
  dispatchCreation,
  showToast,
}: EnsureDirCreationArgs): Promise<void> {
  if (creationFlow.targetKind === "region") {
    const sysId = creationFlow.context.systemId;
    if (!sysId) throw new Error("Sistema folha obrigatório.");
    const res = addRegion(atlas, {
      systemId: sysId,
      name: creationFlow.nameDraft,
    });
    await runHierarchyEnsureDirTx(txDeps, res.dirRelPath, res.doc);
    dispatchSelection({ type: "SELECT_REGION", regionId: res.region.id });
    dispatchCreation({ type: "CLOSE" });
    showToast(`Região criada: ${res.region.name}`);
    return;
  }

  const regId = creationFlow.context.regionId;
  if (!regId) throw new Error("Região obrigatória.");
  const res = addSpecimen(atlas, {
    regionId: regId,
    name: creationFlow.nameDraft,
  });
  await runHierarchyEnsureDirTx(txDeps, res.dirRelPath, res.doc);
  dispatchSelection({ type: "SELECT_SPECIMEN", specimenId: res.specimen.id });
  dispatchCreation({ type: "CLOSE" });
  showToast(`Peça criada: ${res.specimen.name}`);
}

interface UseCreationAndDropArgs {
  gateway: WorkspaceGateway;
  workspaceRoot: string | null;
  atlas: AtlasDocumentV2 | null;
  creationFlow: CreationFlowState;
  dragState: DragMoveState;
  setCreationFlow: (state: CreationFlowState) => void;
  dispatchCreation: (ev: CreationFlowEvent) => void;
  dispatchDrag: (action: DragMoveEvent) => void;
  dispatchWorkspace: (action: WorkspaceLifecycleEvent) => void;
  dispatchSelection: (action: InspectorEvent) => void;
  setActiveViewId: (viewId: string | null) => void;
  clearPreviewStaging: () => void;
  setRightPanelExpanded: (expanded: boolean) => void;
  cancelPendingSave: () => void;
  invalidateImagePrefix: (prefix: string) => void;
  showToast: (msg: string) => void;
}

function selectDropTarget(
  target: DropTarget,
  dispatchSelection: (action: InspectorEvent) => void,
) {
  if (target.kind === "specimen") {
    dispatchSelection({
      type: "SELECT_SPECIMEN",
      specimenId: target.specimenId,
    });
  } else if (target.kind === "region") {
    dispatchSelection({ type: "SELECT_REGION", regionId: target.regionId });
  } else {
    dispatchSelection({ type: "SELECT_SYSTEM", systemId: target.systemId });
  }
}

export function useCreationAndDrop({
  gateway,
  workspaceRoot,
  atlas,
  creationFlow,
  dragState,
  setCreationFlow,
  dispatchCreation,
  dispatchDrag,
  dispatchWorkspace,
  dispatchSelection,
  setActiveViewId,
  clearPreviewStaging,
  setRightPanelExpanded,
  cancelPendingSave,
  invalidateImagePrefix,
  showToast,
}: UseCreationAndDropArgs) {
  const createRegionTx = useCallback(
    async (systemId: string, name: string): Promise<string | null> => {
      if (!atlas || !workspaceRoot) return null;
      const res = addRegion(atlas, { systemId, name });
      await runHierarchyEnsureDirTx(
        { gateway, workspaceRoot, cancelPendingSave, dispatchWorkspace },
        res.dirRelPath,
        res.doc,
      );
      return res.region.id;
    },
    [atlas, cancelPendingSave, dispatchWorkspace, gateway, workspaceRoot],
  );

  const createSpecimenTx = useCallback(
    async (regionId: string, name: string): Promise<string | null> => {
      if (!atlas || !workspaceRoot) return null;
      const res = addSpecimen(atlas, { regionId, name });
      await runHierarchyEnsureDirTx(
        { gateway, workspaceRoot, cancelPendingSave, dispatchWorkspace },
        res.dirRelPath,
        res.doc,
      );
      return res.specimen.id;
    },
    [atlas, cancelPendingSave, dispatchWorkspace, gateway, workspaceRoot],
  );

  const commitViewCreation = useCallback(
    async (
      currentAtlas: AtlasDocumentV2,
      root: string,
      specimenId: string,
      viewTypeId: string,
      stagingRel: string,
    ) => {
      const imageFileName = stagingRel.split("/").pop() ?? "imagem.png";
      const prelim = addView(currentAtlas, {
        specimenId,
        viewTypeId,
        imageFileName,
        mimeType: "image/png",
      });
      const moved = await gateway.commitStagingToView(
        root,
        stagingRel,
        prelim.targetRelPath,
        serializeAtlasDocument(prelim.doc),
      );
      const finalDoc: AtlasDocumentV2 =
        moved.finalRelPath !== prelim.targetRelPath
          ? {
              ...prelim.doc,
              views: prelim.doc.views.map((v) =>
                v.id === prelim.view.id
                  ? {
                      ...v,
                      relativePath: moved.finalRelPath,
                      imageFileName:
                        moved.finalRelPath.split("/").pop() ?? v.imageFileName,
                    }
                  : v,
              ),
            }
          : prelim.doc;

      if (moved.finalRelPath !== prelim.targetRelPath) {
        await gateway.saveManifest(root, serializeAtlasDocument(finalDoc));
      }

      invalidateImagePrefix(stagingRel);
      dispatchWorkspace({
        type: "SYNC_WORKSPACE",
        atlas: finalDoc,
        staging: moved.staging,
      });
      clearPreviewStaging();
      setActiveViewId(prelim.view.id);
      dispatchSelection({ type: "SELECT_VIEW", viewId: prelim.view.id });
      setRightPanelExpanded(true);
      dispatchCreation({ type: "CLOSE" });
      showToast("Vista adicionada e foto movida para a peça");
    },
    [
      clearPreviewStaging,
      dispatchCreation,
      dispatchSelection,
      dispatchWorkspace,
      gateway,
      invalidateImagePrefix,
      setActiveViewId,
      setRightPanelExpanded,
      showToast,
    ],
  );

  const handleConfirmCreation = useCallback(async () => {
    if (creationFlow.kind !== "filling-details" || !atlas || !workspaceRoot) {
      return;
    }
    cancelPendingSave();
    dispatchCreation({ type: "SUBMIT" });
    try {
      const txDeps = {
        gateway,
        workspaceRoot,
        cancelPendingSave,
        dispatchWorkspace,
      };
      if (creationFlow.targetKind !== "view") {
        await createFolderEntityFromModal({
          creationFlow,
          atlas,
          txDeps,
          dispatchSelection,
          dispatchCreation,
          showToast,
        });
        return;
      }

      const { specimenId } = creationFlow.context;
      const { viewTypeId, selectedStagingPath } = creationFlow;
      if (!specimenId || !viewTypeId || !selectedStagingPath) {
        throw new Error("Selecione peça, tipo de vista e foto.");
      }
      await commitViewCreation(
        atlas,
        workspaceRoot,
        specimenId,
        viewTypeId,
        selectedStagingPath,
      );
    } catch (err) {
      dispatchCreation({
        type: "COMMIT_FAILED",
        errorMessage:
          err instanceof Error ? err.message : "Falha ao concluir criação",
      });
    }
  }, [
    atlas,
    cancelPendingSave,
    commitViewCreation,
    creationFlow,
    dispatchCreation,
    dispatchSelection,
    dispatchWorkspace,
    gateway,
    showToast,
    workspaceRoot,
  ]);

  const executeHierarchyDrop = useCallback(
    async (source: DragSource, target: DropTarget) => {
      if (!atlas || !workspaceRoot) return;
      const txDeps = {
        gateway,
        workspaceRoot,
        cancelPendingSave,
        invalidateImagePrefix,
        dispatchWorkspace,
        showToast,
      };
      if (source.kind === "view" && target.kind === "specimen") {
        const res = moveView(atlas, source.viewId, target.specimenId);
        const finalRel = await runHierarchyMoveTx(
          txDeps,
          res.movePlan,
          res.doc,
          "Vista movida para outra peça",
        );
        if (finalRel !== res.movePlan.toRelPath) {
          const syncedDoc: AtlasDocumentV2 = {
            ...res.doc,
            views: res.doc.views.map((v) =>
              v.id === source.viewId
                ? {
                    ...v,
                    relativePath: finalRel,
                    imageFileName: finalRel.split("/").pop() ?? v.imageFileName,
                  }
                : v,
            ),
          };
          dispatchWorkspace({ type: "UPDATE_ATLAS", atlas: syncedDoc });
        }
      } else if (source.kind === "specimen" && target.kind === "region") {
        const res = moveSpecimen(atlas, source.specimenId, target.regionId);
        await runHierarchyMoveTx(
          txDeps,
          res.movePlan,
          res.doc,
          "Peça movida para outra região",
        );
      } else if (source.kind === "region" && target.kind === "system") {
        const res = moveRegion(atlas, source.regionId, target.systemId);
        await runHierarchyMoveTx(
          txDeps,
          res.movePlan,
          res.doc,
          "Região movida para outro sistema",
        );
      }
    },
    [
      atlas,
      cancelPendingSave,
      dispatchWorkspace,
      gateway,
      invalidateImagePrefix,
      showToast,
      workspaceRoot,
    ],
  );

  const handleDropOnTarget = useCallback(
    async (target: DropTarget) => {
      if (
        !atlas ||
        !workspaceRoot ||
        (dragState.kind !== "dragging" && dragState.kind !== "hovering-target")
      ) {
        dispatchDrag({ type: "CANCEL" });
        return;
      }

      const source = dragState.source;
      const check = canReparent(source, target, atlas);
      dispatchDrag({ type: "DROP", target, atlas });

      if (!check.valid) {
        showToast(check.reason);
        return;
      }

      try {
        if (isStagingPromotion(source, check.action)) {
          dispatchDrag({ type: "COMMIT_DONE" });
          const stagingPath = resolveStagingDropPath(source);
          selectDropTarget(target, dispatchSelection);
          setCreationFlow(openViewCreationFromDrop(target, atlas, stagingPath));
          return;
        }
        await executeHierarchyDrop(source, target);
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Erro ao mover item");
      } finally {
        dispatchDrag({ type: "COMMIT_DONE" });
      }
    },
    [
      atlas,
      dispatchDrag,
      dispatchSelection,
      dragState,
      executeHierarchyDrop,
      setCreationFlow,
      showToast,
      workspaceRoot,
    ],
  );

  return {
    createRegionTx,
    createSpecimenTx,
    handleConfirmCreation,
    handleDropOnTarget,
  };
}
