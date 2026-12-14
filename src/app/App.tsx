import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import {
  type AtlasDocumentV2,
  deriveAtlasIndexes,
  type StagingEntry,
  serializeAtlasDocument,
} from "../packages/annotation-schema/index";
import type {
  CanvasFocusRequest,
  CanvasMode,
} from "../packages/atlas-canvas/index";
import {
  type DragSource,
  type DropTarget,
  updateViewImageSize,
} from "../packages/atlas-hierarchy/index";
import {
  type CreationFlowEvent,
  type CreationFlowState,
  openCreationFlow,
  reduceCreationFlow,
  reduceDragMove,
  reduceInspectorSelection,
  reduceWorkspaceLifecycle,
} from "../packages/atlas-state/index";
import {
  applyTheme,
  getInitialTheme,
  type ThemeId,
  toggleTheme,
} from "../packages/design-tokens/index";
import type { Size2D } from "../packages/viewport-math/index";
import {
  createWorkspaceGateway,
  type WorkspaceGateway,
} from "../packages/workspace-gateway/index";
import {
  buildCanvasPins,
  buildReusableCandidates,
  deriveActiveMediaTarget,
  selectionToEvent,
} from "./atlas-selectors";
import { CanvasStage } from "./CanvasStage";
import { ConfirmDialog } from "./ConfirmDialog";
import { UI_LIMITS } from "./config/ui-config";
import { EmptyState } from "./EmptyState";
import { FloatingCard } from "./FloatingCard";
import { useCachedImageUrl } from "./hooks/useCachedImageUrl";
import { useConfirmDialog } from "./hooks/useConfirmDialog";
import { useCreationAndDrop } from "./hooks/useCreationAndDrop";
import { useDebouncedManifestSave } from "./hooks/useDebouncedManifestSave";
import { useHierarchyMutations } from "./hooks/useHierarchyMutations";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";
import { usePanelLayoutPrefs } from "./hooks/usePanelLayoutPrefs";
import { usePinMutations } from "./hooks/usePinMutations";
import { useWorkspaceSession } from "./hooks/useWorkspaceSession";
import { ToolboxNavigator } from "./ToolboxNavigator";
import { type GlobalSearchResult, TopBar } from "./TopBar";

const LazyCreationModal = lazy(() =>
  import("./CreationModal").then((mod) => ({ default: mod.CreationModal })),
);

interface AppProps {
  gateway?: WorkspaceGateway;
}

export function App({ gateway: injectedGateway }: AppProps) {
  const gateway = useMemo(
    () => injectedGateway ?? createWorkspaceGateway(),
    [injectedGateway],
  );

  const [theme, setTheme] = useState<ThemeId>(() => getInitialTheme());
  const [mode, setMode] = useState<CanvasMode>("author");
  const [navigatorOpen, setNavigatorOpen] = useState(true);
  const [rightPanelExpanded, setRightPanelExpanded] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState<CanvasFocusRequest | null>(
    null,
  );
  const [activeViewId, setActiveViewId] = useState<string | null>(null);
  const [previewStagingEntry, setPreviewStagingEntry] =
    useState<StagingEntry | null>(null);

  const {
    sidebarWidth,
    inspectorWidth,
    handleSidebarWidthChange,
    handleInspectorWidthChange,
  } = usePanelLayoutPrefs();
  const { dialogState, confirm, handleConfirm, handleCancel } =
    useConfirmDialog();

  const [workspaceState, dispatchWorkspace] = useReducer(
    reduceWorkspaceLifecycle,
    { kind: "empty" },
  );
  const [selection, dispatchSelection] = useReducer(reduceInspectorSelection, {
    kind: "none",
  });
  const [creationFlow, setCreationFlow] = useState<CreationFlowState>({
    kind: "closed",
  });
  const [dragState, dispatchDrag] = useReducer(reduceDragMove, {
    kind: "idle",
  });

  const dispatchCreation = useCallback((ev: CreationFlowEvent) => {
    setCreationFlow((cur) => reduceCreationFlow(cur, ev));
  }, []);
  const clearPreviewStaging = useCallback(
    () => setPreviewStagingEntry(null),
    [],
  );
  const resetCreationFlow = useCallback(
    () => setCreationFlow({ kind: "closed" }),
    [],
  );
  const showToast = useCallback((msg: string) => setToast(msg), []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  const themeMountedRef = useRef(false);
  useEffect(() => {
    applyTheme(theme, { animate: themeMountedRef.current });
    themeMountedRef.current = true;
  }, [theme]);

  const atlas = workspaceState.kind === "ready" ? workspaceState.atlas : null;
  const staging = workspaceState.kind === "ready" ? workspaceState.staging : [];
  const workspaceRoot =
    workspaceState.kind === "ready" ? workspaceState.workspaceRoot : null;

  const indexes = useMemo(
    () => (atlas ? deriveAtlasIndexes(atlas) : null),
    [atlas],
  );

  const { activeTargetRelPath, activeTargetMime, activeView } = useMemo(
    () => deriveActiveMediaTarget(activeViewId, indexes, previewStagingEntry),
    [activeViewId, indexes, previewStagingEntry],
  );

  const onImageLoadError = useCallback(
    () => showToast("Falha ao carregar imagem do workspace"),
    [showToast],
  );

  const { activeImageUrl, invalidatePrefix, clearAll } = useCachedImageUrl(
    gateway,
    workspaceRoot,
    activeTargetRelPath,
    activeTargetMime,
    onImageLoadError,
  );

  const { scheduleSave, flushNow, cancelPending } = useDebouncedManifestSave(
    gateway,
    UI_LIMITS.manifestSaveDebounceMs,
  );

  const persistAtlasImmediate = useCallback(
    async (nextAtlas: AtlasDocumentV2, toastMsg?: string) => {
      if (!workspaceRoot) return;
      cancelPending();
      dispatchWorkspace({ type: "UPDATE_ATLAS", atlas: nextAtlas });
      dispatchWorkspace({ type: "BEGIN_SAVE" });
      try {
        await gateway.saveManifest(
          workspaceRoot,
          serializeAtlasDocument(nextAtlas),
        );
        dispatchWorkspace({ type: "SAVE_SUCCEEDED" });
        if (toastMsg) showToast(toastMsg);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Erro ao salvar";
        dispatchWorkspace({ type: "SAVE_FAILED", errorMessage: msg });
        showToast("Erro ao gravar atlas.json");
      }
    },
    [cancelPending, gateway, showToast, workspaceRoot],
  );

  const persistAtlasDebounced = useCallback(
    (nextAtlas: AtlasDocumentV2) => {
      if (!workspaceRoot) return;
      dispatchWorkspace({ type: "UPDATE_ATLAS", atlas: nextAtlas });
      scheduleSave(workspaceRoot, nextAtlas);
    },
    [scheduleSave, workspaceRoot],
  );

  const session = useWorkspaceSession({
    gateway,
    workspaceRoot,
    atlas,
    activeViewId,
    dispatchWorkspace,
    dispatchSelection,
    setActiveViewId,
    clearPreviewStaging,
    resetCreationFlow,
    clearImageCache: clearAll,
    flushSave: flushNow,
    cancelPendingSave: cancelPending,
    showToast,
  });

  const hierarchyMutations = useHierarchyMutations({
    gateway,
    workspaceRoot,
    atlas,
    activeViewId,
    dispatchWorkspace,
    dispatchSelection,
    setActiveViewId,
    persistAtlasImmediate,
    cancelPendingSave: cancelPending,
    invalidateImagePrefix: invalidatePrefix,
    confirm,
    showToast,
  });

  const pinMutations = usePinMutations({
    atlas,
    selection,
    activeViewId,
    dispatchSelection,
    setRightPanelExpanded,
    persistAtlasImmediate,
    persistAtlasDebounced,
    confirm,
    showToast,
  });

  const creationAndDrop = useCreationAndDrop({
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
    cancelPendingSave: cancelPending,
    invalidateImagePrefix: invalidatePrefix,
    showToast,
  });

  const handleSaveExplicit = useCallback(async () => {
    if (!atlas || !workspaceRoot) return;
    await persistAtlasImmediate(atlas, "atlas.json salvo");
  }, [atlas, persistAtlasImmediate, workspaceRoot]);

  useKeyboardShortcuts({
    hasAtlas: Boolean(atlas),
    mode,
    selection,
    activeViewId,
    isModalOpen: creationFlow.kind !== "closed",
    onSaveNow: () => void handleSaveExplicit(),
    onOpenWorkspace: () => void session.handleOpenWorkspace(),
    onCloseModal: () => dispatchCreation({ type: "CLOSE" }),
    onSelectView: (viewId) =>
      dispatchSelection({ type: "SELECT_VIEW", viewId }),
    onClearSelection: () => dispatchSelection({ type: "CLEAR" }),
    onToggleNavigator: () => setNavigatorOpen((v) => !v),
    onToggleInspector: () => setRightPanelExpanded((v) => !v),
    onFocusPlacement: (placementId) =>
      setFocusRequest({ placementId, nonce: Date.now() }),
    onRemovePlacement: (placementId) =>
      void pinMutations.handleRemovePlacementFromView(placementId),
  });

  const canvasPins = useMemo(
    () => buildCanvasPins(activeView, indexes),
    [activeView, indexes],
  );

  const visiblePlacementIds = useMemo(
    () => new Set(canvasPins.map((p) => p.placementId)),
    [canvasPins],
  );

  const reusableCandidates = useMemo(
    () => buildReusableCandidates(atlas, indexes, activeView),
    [activeView, atlas, indexes],
  );

  const handleImageNaturalSize = useCallback(
    (size: Size2D) => {
      if (!atlas || !activeViewId) return;
      const updated = updateViewImageSize(
        atlas,
        activeViewId,
        size.width,
        size.height,
      );
      if (updated !== atlas) {
        dispatchWorkspace({ type: "UPDATE_ATLAS", atlas: updated });
      }
    },
    [activeViewId, atlas],
  );

  const handleSelectNode = useCallback(
    (sel: typeof selection, viewIdToActivate?: string) => {
      dispatchSelection(selectionToEvent(sel));
      if (sel.kind === "pin") {
        setFocusRequest({ placementId: sel.placementId, nonce: Date.now() });
      }
      if (viewIdToActivate) {
        setPreviewStagingEntry(null);
        setActiveViewId(viewIdToActivate);
      }
      setRightPanelExpanded(true);
    },
    [],
  );

  const handleSelectSearchResult = useCallback(
    (res: GlobalSearchResult) => {
      handleSelectNode(res.selection, res.viewIdToActivate);
    },
    [handleSelectNode],
  );

  const isReady = workspaceState.kind === "ready" && atlas && indexes;
  const showAuthorRail = Boolean(isReady && mode === "author");
  const showInspector = Boolean(isReady && selection.kind !== "none");

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: root external-file drag-and-drop shell
    <div
      className="flex h-screen w-screen flex-col overflow-hidden"
      onDragOver={(e) => {
        if (e.dataTransfer?.types.includes("Files")) {
          e.preventDefault();
          session.setIsDraggingFile(true);
        }
      }}
      onDragLeave={() => session.setIsDraggingFile(false)}
      onDrop={(e) => {
        if (!e.dataTransfer?.files?.length) return;
        e.preventDefault();
        session.setIsDraggingFile(false);
        void session.handleDropExternalFiles(Array.from(e.dataTransfer.files));
      }}
    >
      <TopBar
        mode={mode}
        onModeChange={setMode}
        hasWorkspace={Boolean(isReady)}
        isSaving={
          workspaceState.kind === "ready" &&
          workspaceState.dirtyState === "saving"
        }
        atlas={atlas}
        indexes={indexes}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSelectSearchResult={handleSelectSearchResult}
        onOpenWorkspace={() => void session.handleOpenWorkspace()}
        onGoHome={() => void session.handleGoHome()}
        onSaveManifest={() => void handleSaveExplicit()}
        onExportSiteZip={() => void session.handleExportSiteZip()}
        theme={theme}
        onToggleTheme={() => setTheme((cur) => toggleTheme(cur))}
      />

      <main className="relative flex flex-1 overflow-hidden">
        {isReady ? (
          <>
            <div className="relative min-w-0 flex-1 overflow-hidden">
              <CanvasStage
                workspaceName={atlas.workspaceName}
                activeImageUrl={activeImageUrl}
                activeView={activeView}
                previewStagingEntry={previewStagingEntry}
                canvasPins={canvasPins}
                visiblePlacementIds={visiblePlacementIds}
                reusableCandidates={reusableCandidates}
                mode={mode}
                selection={selection}
                indexes={indexes}
                focusRequest={focusRequest}
                leftInsetPx={
                  showAuthorRail && navigatorOpen ? sidebarWidth + 16 : 0
                }
                rightInsetPx={
                  showInspector && rightPanelExpanded ? inspectorWidth + 16 : 0
                }
                onImageNaturalSize={handleImageNaturalSize}
                onDispatchSelection={dispatchSelection}
                onExpandRightPanel={() => setRightPanelExpanded(true)}
                onCreateNewPin={pinMutations.handleCreateNewPin}
                onReuseExistingPin={pinMutations.handleReuseExistingPin}
                onMovePlacement={pinMutations.handleMovePlacement}
              />

              {showAuthorRail && (
                <ToolboxNavigator
                  workspaceName={atlas.workspaceName}
                  expanded={navigatorOpen}
                  onToggleExpanded={() => setNavigatorOpen((v) => !v)}
                  widthPx={sidebarWidth}
                  onWidthChange={handleSidebarWidthChange}
                  indexes={indexes}
                  staging={staging}
                  selection={selection}
                  activeViewId={activeViewId}
                  dragState={dragState}
                  onSelectNode={handleSelectNode}
                  onStartCreation={(kind) =>
                    setCreationFlow(openCreationFlow(kind, selection, atlas))
                  }
                  onIngestFolder={() => void session.handleIngestFolder()}
                  onIngestImages={() => void session.handleIngestImages()}
                  onDragStartSource={(source: DragSource) =>
                    dispatchDrag({ type: "DRAG_START", source })
                  }
                  onDragOverTarget={(target: DropTarget) =>
                    dispatchDrag({ type: "DRAG_OVER", target, atlas })
                  }
                  onDragLeaveTarget={() => dispatchDrag({ type: "DRAG_LEAVE" })}
                  onDropTarget={(target: DropTarget) =>
                    void creationAndDrop.handleDropOnTarget(target)
                  }
                  onDragEnd={() => dispatchDrag({ type: "CANCEL" })}
                  onPreviewStagingFile={(entry) => {
                    setActiveViewId(null);
                    setPreviewStagingEntry(entry);
                  }}
                />
              )}

              {showInspector && (
                <FloatingCard
                  mode={mode}
                  expanded={rightPanelExpanded}
                  onToggleExpanded={() => setRightPanelExpanded((v) => !v)}
                  widthPx={inspectorWidth}
                  onWidthChange={handleInspectorWidthChange}
                  selection={selection}
                  atlas={atlas}
                  indexes={indexes}
                  activeImageUrl={activeImageUrl}
                  onSelect={handleSelectNode}
                  onClose={() => dispatchSelection({ type: "CLEAR" })}
                  onStartCreation={(kind) =>
                    setCreationFlow(openCreationFlow(kind, selection, atlas))
                  }
                  onRenameRegion={(id, name) =>
                    void hierarchyMutations.handleRenameRegion(id, name)
                  }
                  onMoveRegion={(id, sysId) =>
                    void hierarchyMutations.handleMoveRegion(id, sysId)
                  }
                  onDeleteRegion={(id) =>
                    void hierarchyMutations.handleDeleteRegion(id)
                  }
                  onRenameSpecimen={(id, name) =>
                    void hierarchyMutations.handleRenameSpecimen(id, name)
                  }
                  onMoveSpecimen={(id, regId) =>
                    void hierarchyMutations.handleMoveSpecimen(id, regId)
                  }
                  onDeleteSpecimen={(id) =>
                    void hierarchyMutations.handleDeleteSpecimen(id)
                  }
                  onUpdateViewType={hierarchyMutations.handleUpdateViewType}
                  onMoveView={(id, specId) =>
                    void hierarchyMutations.handleMoveView(id, specId)
                  }
                  onDeleteView={(id) =>
                    void hierarchyMutations.handleDeleteView(id)
                  }
                  onUpdatePinDef={pinMutations.handleUpdatePinDef}
                  onUpdatePlacementCoords={pinMutations.handleMovePlacement}
                  onFocusPlacement={(plId) =>
                    setFocusRequest({ placementId: plId, nonce: Date.now() })
                  }
                  onRemovePlacementFromView={(plId) =>
                    void pinMutations.handleRemovePlacementFromView(plId)
                  }
                  onDeletePinGlobally={(pinId) =>
                    void pinMutations.handleDeletePinGlobally(pinId)
                  }
                />
              )}
            </div>

            {workspaceRoot && creationFlow.kind !== "closed" && (
              <Suspense fallback={null}>
                <LazyCreationModal
                  flow={creationFlow}
                  atlas={atlas}
                  indexes={indexes}
                  staging={staging}
                  workspaceRoot={workspaceRoot}
                  gateway={gateway}
                  onDispatch={dispatchCreation}
                  onConfirm={() => void creationAndDrop.handleConfirmCreation()}
                  onQuickCreateRegion={creationAndDrop.createRegionTx}
                  onQuickCreateSpecimen={creationAndDrop.createSpecimenTx}
                />
              </Suspense>
            )}
          </>
        ) : (
          <EmptyState
            isDragging={session.isDraggingFile}
            recentWorkspaces={session.recentWorkspaces}
            onOpenWorkspace={() => void session.handleOpenWorkspace()}
            onOpenRecentWorkspace={(entry) =>
              void session.handleOpenRecentWorkspace(entry)
            }
            onRemoveRecentWorkspace={(root) =>
              void session.handleRemoveRecentWorkspace(root)
            }
          />
        )}

        <ConfirmDialog
          dialog={dialogState}
          onConfirm={handleConfirm}
          onCancel={handleCancel}
        />

        {toast && (
          <div
            role="status"
            className="animate-toast-in pointer-events-none absolute bottom-4 left-1/2 z-50 rounded-full px-4 py-2 text-sm font-medium hud-surface"
            style={{
              color: "var(--color-interest)",
              borderColor: "var(--color-interest-border)",
            }}
          >
            {toast}
          </div>
        )}
      </main>
    </div>
  );
}
