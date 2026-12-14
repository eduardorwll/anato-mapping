import { useCallback } from "react";
import {
  type AtlasDocumentV2,
  addPlacementToView,
  createPinWithPlacement,
  deletePinGlobally,
  movePlacement,
  removePlacementFromView,
  type UpdatePinInput,
  updatePinDefinition,
} from "../../packages/annotation-schema/index";
import {
  type InspectorEvent,
  type InspectorSelection,
  reconcileInspectorSelection,
} from "../../packages/atlas-state/index";
import type { Point2D } from "../../packages/viewport-math/index";
import type { ConfirmFn } from "./useConfirmDialog";

interface UsePinMutationsArgs {
  atlas: AtlasDocumentV2 | null;
  selection: InspectorSelection;
  activeViewId: string | null;
  dispatchSelection: (action: InspectorEvent) => void;
  setRightPanelExpanded: (expanded: boolean) => void;
  persistAtlasImmediate: (
    nextAtlas: AtlasDocumentV2,
    toastMsg?: string,
  ) => Promise<void>;
  persistAtlasDebounced: (nextAtlas: AtlasDocumentV2) => void;
  confirm: ConfirmFn;
  showToast: (msg: string) => void;
}

export function usePinMutations({
  atlas,
  selection,
  activeViewId,
  dispatchSelection,
  setRightPanelExpanded,
  persistAtlasImmediate,
  persistAtlasDebounced,
  confirm,
  showToast,
}: UsePinMutationsArgs) {
  const applyReconciledSelection = useCallback(
    (nextDoc: AtlasDocumentV2) => {
      const nextSel = reconcileInspectorSelection(selection, nextDoc);
      if (nextSel.kind === "view") {
        dispatchSelection({ type: "SELECT_VIEW", viewId: nextSel.viewId });
      } else {
        dispatchSelection({ type: "CLEAR" });
      }
    },
    [dispatchSelection, selection],
  );

  const handleCreateNewPin = useCallback(
    (percent: Point2D, name: string) => {
      if (!atlas || !activeViewId) return;
      const res = createPinWithPlacement(atlas, {
        viewId: activeViewId,
        x: percent.x,
        y: percent.y,
        name,
      });
      void persistAtlasImmediate(res.document);
      dispatchSelection({
        type: "SELECT_PIN",
        viewId: activeViewId,
        placementId: res.placement.id,
        pinId: res.pin.id,
      });
      setRightPanelExpanded(true);
    },
    [
      activeViewId,
      atlas,
      dispatchSelection,
      persistAtlasImmediate,
      setRightPanelExpanded,
    ],
  );

  const handleReuseExistingPin = useCallback(
    (pinId: string, percent: Point2D) => {
      if (!atlas || !activeViewId) return;
      try {
        const res = addPlacementToView(atlas, {
          viewId: activeViewId,
          pinId,
          x: percent.x,
          y: percent.y,
        });
        void persistAtlasImmediate(res.document, "Pin reutilizado nesta vista");
        dispatchSelection({
          type: "SELECT_PIN",
          viewId: activeViewId,
          placementId: res.placement.id,
          pinId,
        });
        setRightPanelExpanded(true);
      } catch (err) {
        showToast(
          err instanceof Error
            ? err.message
            : "Não foi possível reutilizar pin",
        );
      }
    },
    [
      activeViewId,
      atlas,
      dispatchSelection,
      persistAtlasImmediate,
      setRightPanelExpanded,
      showToast,
    ],
  );

  const handleMovePlacement = useCallback(
    (placementId: string, percent: Point2D) => {
      if (!atlas) return;
      persistAtlasDebounced(movePlacement(atlas, placementId, percent));
    },
    [atlas, persistAtlasDebounced],
  );

  const handleUpdatePinDef = useCallback(
    (pinId: string, patch: UpdatePinInput) => {
      if (!atlas) return;
      persistAtlasDebounced(updatePinDefinition(atlas, pinId, patch));
    },
    [atlas, persistAtlasDebounced],
  );

  const handleRemovePlacementFromView = useCallback(
    async (placementId: string) => {
      if (!atlas) return;
      const result = removePlacementFromView(atlas, placementId);
      let nextDoc = result.document;
      if (result.remainingOccurrences === 0) {
        const pin = atlas.pins.find((p) => p.id === result.removedPinId);
        const shouldDeleteDef =
          !pin ||
          (await confirm({
            title: "Remover definição do pin?",
            message: `Esta era a última ocorrência de "${pin.name}". Excluir também sua definição do Atlas?`,
            confirmLabel: "Excluir definição",
            destructive: true,
          }));
        if (shouldDeleteDef) {
          nextDoc = deletePinGlobally(nextDoc, result.removedPinId);
        }
      }
      applyReconciledSelection(nextDoc);
      void persistAtlasImmediate(nextDoc, "Marcação removida desta vista");
    },
    [applyReconciledSelection, atlas, confirm, persistAtlasImmediate],
  );

  const handleDeletePinGlobally = useCallback(
    async (pinId: string) => {
      if (!atlas) return;
      const occurrenceCount = atlas.placements.filter(
        (pl) => pl.pinId === pinId,
      ).length;
      const pin = atlas.pins.find((p) => p.id === pinId);
      if (occurrenceCount > 1 && pin) {
        const ok = await confirm({
          title: "Excluir pin de todas as vistas?",
          message: `Excluir "${pin.name}" de todas as ${occurrenceCount} vistas do Atlas?`,
          confirmLabel: "Excluir de todas",
          destructive: true,
        });
        if (!ok) return;
      }
      const nextDoc = deletePinGlobally(atlas, pinId);
      applyReconciledSelection(nextDoc);
      void persistAtlasImmediate(nextDoc, "Pin excluído de todas as vistas");
    },
    [applyReconciledSelection, atlas, confirm, persistAtlasImmediate],
  );

  return {
    handleCreateNewPin,
    handleReuseExistingPin,
    handleMovePlacement,
    handleUpdatePinDef,
    handleRemovePlacementFromView,
    handleDeletePinGlobally,
  };
}
