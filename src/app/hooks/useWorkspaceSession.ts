import { getCurrentWebview } from "@tauri-apps/api/webview";
import { useCallback, useEffect, useState } from "react";
import {
  type AtlasDocumentV2,
  buildSiteManifest,
  createEmptyAtlas,
  parseAtlasDocument,
  type RecentWorkspaceEntry,
  serializeAtlasDocument,
} from "../../packages/annotation-schema/index";
import { slugifyFolderName } from "../../packages/atlas-hierarchy/index";
import type {
  InspectorEvent,
  WorkspaceLifecycleEvent,
} from "../../packages/atlas-state/index";
import {
  isTauriRuntime,
  type OpenedWorkspace,
  type WorkspaceGateway,
} from "../../packages/workspace-gateway/index";

interface UseWorkspaceSessionArgs {
  gateway: WorkspaceGateway;
  workspaceRoot: string | null;
  atlas: AtlasDocumentV2 | null;
  activeViewId: string | null;
  dispatchWorkspace: (action: WorkspaceLifecycleEvent) => void;
  dispatchSelection: (action: InspectorEvent) => void;
  setActiveViewId: (viewId: string | null) => void;
  clearPreviewStaging: () => void;
  resetCreationFlow: () => void;
  clearImageCache: () => void;
  flushSave: () => Promise<void>;
  cancelPendingSave: () => void;
  showToast: (msg: string) => void;
}

export function useWorkspaceSession({
  gateway,
  workspaceRoot,
  atlas,
  activeViewId,
  dispatchWorkspace,
  dispatchSelection,
  setActiveViewId,
  clearPreviewStaging,
  resetCreationFlow,
  clearImageCache,
  flushSave,
  cancelPendingSave,
  showToast,
}: UseWorkspaceSessionArgs) {
  const [recentWorkspaces, setRecentWorkspaces] = useState<
    RecentWorkspaceEntry[]
  >([]);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const refreshRecentWorkspaces = useCallback(async () => {
    try {
      const list = await gateway.loadRecentWorkspaces();
      setRecentWorkspaces(list);
    } catch {
      // Ignore non-fatal history load issues.
    }
  }, [gateway]);

  useEffect(() => {
    void refreshRecentWorkspaces();
  }, [refreshRecentWorkspaces]);

  const syncRecentEntry = useCallback(
    async (
      root: string,
      workspaceName: string,
      viewCount: number,
      pinCount: number,
      viewId: string | null,
    ) => {
      try {
        const nextList = await gateway.recordRecentWorkspace({
          workspaceRoot: root,
          workspaceName,
          lastOpenedAt: new Date().toISOString(),
          lastViewId: viewId,
          viewCount,
          pinCount,
        });
        setRecentWorkspaces(nextList);
      } catch {
        // Non-fatal history persistence.
      }
    },
    [gateway],
  );

  const atlasName = atlas?.workspaceName ?? "";
  const viewCount = atlas?.views.length ?? 0;
  const pinCount = atlas?.pins.length ?? 0;

  // Keep lastViewId & counts synced in recent history without firing on every pin keystroke.
  useEffect(() => {
    if (!workspaceRoot || !atlasName) return;
    void syncRecentEntry(
      workspaceRoot,
      atlasName,
      viewCount,
      pinCount,
      activeViewId,
    );
  }, [
    activeViewId,
    atlasName,
    pinCount,
    syncRecentEntry,
    viewCount,
    workspaceRoot,
  ]);

  const mountOpenedWorkspace = useCallback(
    (opened: OpenedWorkspace, preferredViewId?: string | null) => {
      cancelPendingSave();
      clearImageCache();
      const nextAtlas: AtlasDocumentV2 = opened.manifestJson
        ? parseAtlasDocument(opened.manifestJson)
        : createEmptyAtlas(opened.workspaceName);

      dispatchWorkspace({
        type: "WORKSPACE_LOADED",
        workspaceRoot: opened.workspaceRoot,
        atlas: nextAtlas,
        staging: opened.staging,
      });

      const restoredView =
        (preferredViewId
          ? nextAtlas.views.find((v) => v.id === preferredViewId)
          : undefined) ??
        nextAtlas.views[0] ??
        null;

      clearPreviewStaging();
      resetCreationFlow();
      if (restoredView) {
        setActiveViewId(restoredView.id);
        dispatchSelection({ type: "SELECT_VIEW", viewId: restoredView.id });
      } else {
        setActiveViewId(null);
        dispatchSelection({ type: "CLEAR" });
      }
    },
    [
      cancelPendingSave,
      clearImageCache,
      clearPreviewStaging,
      dispatchSelection,
      dispatchWorkspace,
      resetCreationFlow,
      setActiveViewId,
    ],
  );

  const handleOpenWorkspace = useCallback(async () => {
    try {
      const opened = await gateway.pickWorkspaceFolder();
      if (!opened) return;
      mountOpenedWorkspace(opened);
      showToast(`Workspace: ${opened.workspaceName}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Erro ao abrir workspace");
    }
  }, [gateway, mountOpenedWorkspace, showToast]);

  const handleOpenRecentWorkspace = useCallback(
    async (entry: RecentWorkspaceEntry) => {
      try {
        const opened = await gateway.openWorkspaceAtPath(entry.workspaceRoot);
        mountOpenedWorkspace(opened, entry.lastViewId);
        showToast(`Workspace: ${opened.workspaceName}`);
      } catch (err) {
        showToast(
          err instanceof Error
            ? err.message
            : "Não foi possível reabrir este workspace",
        );
      }
    },
    [gateway, mountOpenedWorkspace, showToast],
  );

  const handleRemoveRecentWorkspace = useCallback(
    async (root: string) => {
      const updated = await gateway.removeRecentWorkspace(root);
      setRecentWorkspaces(updated);
      showToast("Workspace removido do histórico");
    },
    [gateway, showToast],
  );

  const handleGoHome = useCallback(async () => {
    await flushSave();
    if (workspaceRoot && atlas) {
      await syncRecentEntry(
        workspaceRoot,
        atlas.workspaceName,
        atlas.views.length,
        atlas.pins.length,
        activeViewId,
      );
    }
    clearImageCache();
    clearPreviewStaging();
    resetCreationFlow();
    setActiveViewId(null);
    dispatchSelection({ type: "CLEAR" });
    dispatchWorkspace({ type: "CLOSE_WORKSPACE" });
  }, [
    activeViewId,
    atlas,
    clearImageCache,
    clearPreviewStaging,
    dispatchSelection,
    dispatchWorkspace,
    flushSave,
    resetCreationFlow,
    setActiveViewId,
    syncRecentEntry,
    workspaceRoot,
  ]);

  const handleExportSiteZip = useCallback(async () => {
    if (!atlas || !workspaceRoot) return;
    try {
      await flushSave();
      const siteManifest = buildSiteManifest(atlas);
      const res = await gateway.exportSiteBundleZip(
        workspaceRoot,
        `${slugifyFolderName(atlas.workspaceName)}-site.zip`,
        JSON.stringify(siteManifest, null, 2),
        serializeAtlasDocument(atlas),
        atlas.views.map((v) => v.relativePath),
      );
      if (res) {
        const fileName = res.savedPath.split("/").pop() ?? res.savedPath;
        showToast(`Exportado: ${fileName}`);
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Falha ao exportar pacote .zip",
      );
    }
  }, [atlas, flushSave, gateway, showToast, workspaceRoot]);

  const ensureWorkspaceForIntake = useCallback(async (): Promise<
    string | null
  > => {
    if (workspaceRoot) return workspaceRoot;
    if (gateway.runtime === "browser") {
      const opened = await gateway.openWorkspaceAtPath("browser://atlas-local");
      mountOpenedWorkspace(opened);
      return opened.workspaceRoot;
    }
    const opened = await gateway.pickWorkspaceFolder();
    if (!opened) return null;
    mountOpenedWorkspace(opened);
    return opened.workspaceRoot;
  }, [gateway, mountOpenedWorkspace, workspaceRoot]);

  const handleIngestFolder = useCallback(async () => {
    const root = await ensureWorkspaceForIntake();
    if (!root) return;
    const nextStaging = await gateway.pickAndIngestFolder(root);
    if (nextStaging) {
      dispatchWorkspace({ type: "UPDATE_STAGING", staging: nextStaging });
      showToast("Pasta adicionada à Pasta de origem");
    }
  }, [dispatchWorkspace, ensureWorkspaceForIntake, gateway, showToast]);

  const handleIngestImages = useCallback(async () => {
    const root = await ensureWorkspaceForIntake();
    if (!root) return;
    const nextStaging = await gateway.pickAndIngestImages(root);
    if (nextStaging) {
      dispatchWorkspace({ type: "UPDATE_STAGING", staging: nextStaging });
      showToast("Fotos adicionadas à Pasta de origem");
    }
  }, [dispatchWorkspace, ensureWorkspaceForIntake, gateway, showToast]);

  const handleDropExternalFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      const root = await ensureWorkspaceForIntake();
      if (!root) return;
      const nextStaging = await gateway.ingestBrowserFiles(root, files);
      dispatchWorkspace({ type: "UPDATE_STAGING", staging: nextStaging });
      showToast("Arquivos adicionados à Pasta de origem");
    },
    [dispatchWorkspace, ensureWorkspaceForIntake, gateway, showToast],
  );

  // Native Tauri drag-drop for Caixa de Entrada intake
  useEffect(() => {
    if (!isTauriRuntime()) return;
    let cancelled = false;
    let unlisten: (() => void) | undefined;

    getCurrentWebview()
      .onDragDropEvent(async (event) => {
        if (event.payload.type === "over") {
          setIsDraggingFile(true);
        } else if (event.payload.type === "leave") {
          setIsDraggingFile(false);
        } else if (event.payload.type === "drop") {
          setIsDraggingFile(false);
          const paths = event.payload.paths;
          if (!paths || paths.length === 0) return;
          const root = await ensureWorkspaceForIntake();
          if (!root) return;
          const nextStaging = await gateway.ingestDroppedPaths(root, paths);
          dispatchWorkspace({ type: "UPDATE_STAGING", staging: nextStaging });
          showToast("Arquivos adicionados à Pasta de origem");
        }
      })
      .then((fn) => {
        if (cancelled) fn();
        else unlisten = fn;
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, [dispatchWorkspace, ensureWorkspaceForIntake, gateway, showToast]);

  return {
    recentWorkspaces,
    isDraggingFile,
    setIsDraggingFile,
    handleOpenWorkspace,
    handleOpenRecentWorkspace,
    handleRemoveRecentWorkspace,
    handleGoHome,
    handleExportSiteZip,
    handleIngestFolder,
    handleIngestImages,
    handleDropExternalFiles,
  };
}
