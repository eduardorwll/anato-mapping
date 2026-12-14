import { useCallback } from "react";
import type { AtlasDocumentV2 } from "../../packages/annotation-schema/index";
import {
  moveRegion,
  moveSpecimen,
  moveView,
  removeRegion,
  removeSpecimen,
  removeView,
  renameRegion,
  renameSpecimen,
  updateViewType,
} from "../../packages/atlas-hierarchy/index";
import type {
  InspectorEvent,
  WorkspaceLifecycleEvent,
} from "../../packages/atlas-state/index";
import type { WorkspaceGateway } from "../../packages/workspace-gateway/index";
import {
  type HierarchyTxDeps,
  runHierarchyMoveTx,
  runHierarchyRemoveTx,
} from "./runHierarchyTx";
import type { ConfirmFn } from "./useConfirmDialog";

interface UseHierarchyMutationsArgs {
  gateway: WorkspaceGateway;
  workspaceRoot: string | null;
  atlas: AtlasDocumentV2 | null;
  activeViewId: string | null;
  dispatchWorkspace: (action: WorkspaceLifecycleEvent) => void;
  dispatchSelection: (action: InspectorEvent) => void;
  setActiveViewId: (viewId: string | null) => void;
  persistAtlasImmediate: (
    nextAtlas: AtlasDocumentV2,
    toastMsg?: string,
  ) => Promise<void>;
  cancelPendingSave: () => void;
  invalidateImagePrefix: (prefix: string) => void;
  confirm: ConfirmFn;
  showToast: (msg: string) => void;
}

export function useHierarchyMutations({
  gateway,
  workspaceRoot,
  atlas,
  activeViewId,
  dispatchWorkspace,
  dispatchSelection,
  setActiveViewId,
  persistAtlasImmediate,
  cancelPendingSave,
  invalidateImagePrefix,
  confirm,
  showToast,
}: UseHierarchyMutationsArgs) {
  const buildTxDeps = useCallback((): HierarchyTxDeps | null => {
    if (!workspaceRoot) return null;
    return {
      gateway,
      workspaceRoot,
      cancelPendingSave,
      invalidateImagePrefix,
      dispatchWorkspace,
      showToast,
    };
  }, [
    cancelPendingSave,
    dispatchWorkspace,
    gateway,
    invalidateImagePrefix,
    showToast,
    workspaceRoot,
  ]);

  const handleRenameRegion = useCallback(
    async (regionId: string, name: string) => {
      const deps = buildTxDeps();
      if (!atlas || !deps) return;
      const res = renameRegion(atlas, regionId, name);
      if (res.movePlan) {
        await runHierarchyMoveTx(
          deps,
          res.movePlan,
          res.doc,
          "Região atualizada",
        );
      } else {
        await persistAtlasImmediate(res.doc, "Região atualizada");
      }
    },
    [atlas, buildTxDeps, persistAtlasImmediate],
  );

  const handleMoveRegion = useCallback(
    async (regionId: string, targetSystemId: string) => {
      const deps = buildTxDeps();
      if (!atlas || !deps) return;
      const res = moveRegion(atlas, regionId, targetSystemId);
      await runHierarchyMoveTx(deps, res.movePlan, res.doc, "Região movida");
    },
    [atlas, buildTxDeps],
  );

  const handleDeleteRegion = useCallback(
    async (regionId: string) => {
      const deps = buildTxDeps();
      if (!atlas || !deps) return;
      const region = atlas.regions.find((r) => r.id === regionId);
      const specCount = atlas.specimens.filter(
        (s) => s.regionId === regionId,
      ).length;
      if (specCount > 0 && region) {
        const ok = await confirm({
          title: "Excluir região?",
          message: `Excluir a região "${region.name}" e todas as suas ${specCount} peças?`,
          confirmLabel: "Excluir região",
          destructive: true,
        });
        if (!ok) return;
      }
      const res = removeRegion(atlas, regionId);
      await runHierarchyRemoveTx(
        deps,
        res.removedDirRelPath,
        res.doc,
        "Região excluída",
      );
      if (activeViewId && !res.doc.views.some((v) => v.id === activeViewId)) {
        setActiveViewId(res.doc.views[0]?.id ?? null);
      }
      dispatchSelection({ type: "CLEAR" });
    },
    [
      activeViewId,
      atlas,
      buildTxDeps,
      confirm,
      dispatchSelection,
      setActiveViewId,
    ],
  );

  const handleRenameSpecimen = useCallback(
    async (specimenId: string, name: string) => {
      const deps = buildTxDeps();
      if (!atlas || !deps) return;
      const res = renameSpecimen(atlas, specimenId, name);
      if (res.movePlan) {
        await runHierarchyMoveTx(
          deps,
          res.movePlan,
          res.doc,
          "Peça atualizada",
        );
      } else {
        await persistAtlasImmediate(res.doc, "Peça atualizada");
      }
    },
    [atlas, buildTxDeps, persistAtlasImmediate],
  );

  const handleMoveSpecimen = useCallback(
    async (specimenId: string, targetRegionId: string) => {
      const deps = buildTxDeps();
      if (!atlas || !deps) return;
      const res = moveSpecimen(atlas, specimenId, targetRegionId);
      await runHierarchyMoveTx(deps, res.movePlan, res.doc, "Peça movida");
    },
    [atlas, buildTxDeps],
  );

  const handleDeleteSpecimen = useCallback(
    async (specimenId: string) => {
      const deps = buildTxDeps();
      if (!atlas || !deps) return;
      const specimen = atlas.specimens.find((s) => s.id === specimenId);
      const viewCount = atlas.views.filter(
        (v) => v.specimenId === specimenId,
      ).length;
      if (viewCount > 0 && specimen) {
        const ok = await confirm({
          title: "Excluir peça?",
          message: `Excluir a peça "${specimen.name}" e suas ${viewCount} vistas?`,
          confirmLabel: "Excluir peça",
          destructive: true,
        });
        if (!ok) return;
      }
      const res = removeSpecimen(atlas, specimenId);
      await runHierarchyRemoveTx(
        deps,
        res.removedDirRelPath,
        res.doc,
        "Peça excluída",
      );
      if (activeViewId && !res.doc.views.some((v) => v.id === activeViewId)) {
        setActiveViewId(res.doc.views[0]?.id ?? null);
      }
      dispatchSelection({ type: "CLEAR" });
    },
    [
      activeViewId,
      atlas,
      buildTxDeps,
      confirm,
      dispatchSelection,
      setActiveViewId,
    ],
  );

  const handleUpdateViewType = useCallback(
    (viewId: string, viewTypeId: string) => {
      if (!atlas) return;
      const nextDoc = updateViewType(atlas, viewId, viewTypeId);
      void persistAtlasImmediate(nextDoc, "Tipo de vista atualizado");
    },
    [atlas, persistAtlasImmediate],
  );

  const handleMoveView = useCallback(
    async (viewId: string, targetSpecimenId: string) => {
      const deps = buildTxDeps();
      if (!atlas || !deps) return;
      const res = moveView(atlas, viewId, targetSpecimenId);
      await runHierarchyMoveTx(deps, res.movePlan, res.doc, "Vista movida");
    },
    [atlas, buildTxDeps],
  );

  const handleDeleteView = useCallback(
    async (viewId: string) => {
      const deps = buildTxDeps();
      if (!atlas || !deps) return;
      const placementCount = atlas.placements.filter(
        (pl) => pl.viewId === viewId,
      ).length;
      if (placementCount > 0) {
        const ok = await confirm({
          title: "Excluir vista?",
          message: `Excluir esta vista e suas ${placementCount} marcações?`,
          confirmLabel: "Excluir vista",
          destructive: true,
        });
        if (!ok) return;
      }
      const res = removeView(atlas, viewId);
      await runHierarchyRemoveTx(
        deps,
        res.removedFileRelPath,
        res.doc,
        "Vista excluída",
      );
      if (activeViewId === viewId) {
        setActiveViewId(res.doc.views[0]?.id ?? null);
      }
      dispatchSelection({ type: "CLEAR" });
    },
    [
      activeViewId,
      atlas,
      buildTxDeps,
      confirm,
      dispatchSelection,
      setActiveViewId,
    ],
  );

  return {
    handleRenameRegion,
    handleMoveRegion,
    handleDeleteRegion,
    handleRenameSpecimen,
    handleMoveSpecimen,
    handleDeleteSpecimen,
    handleUpdateViewType,
    handleMoveView,
    handleDeleteView,
  };
}
