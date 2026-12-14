import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { SUPPORTED_IMAGE_EXTENSIONS } from "../../annotation-schema/formats";
import type {
  RecentWorkspaceEntry,
  StagingEntry,
} from "../../annotation-schema/index";
import type {
  CommitMoveResponse,
  ExportSiteZipResult,
  LoadedImageResource,
  OpenedWorkspace,
  WorkspaceGateway,
} from "./types";

export interface TauriBridge {
  invoke: typeof invoke;
  open: typeof open;
}

const DEFAULT_BRIDGE: TauriBridge = { invoke, open };

export function createTauriWorkspaceGateway(
  bridge: TauriBridge = DEFAULT_BRIDGE,
): WorkspaceGateway {
  return {
    runtime: "tauri",

    async pickWorkspaceFolder(): Promise<OpenedWorkspace | null> {
      const selected = await bridge.open({
        directory: true,
        multiple: false,
        title: "Selecionar Pasta do Workspace",
      });
      if (!selected || Array.isArray(selected)) return null;
      return this.openWorkspaceAtPath(selected);
    },

    async openWorkspaceAtPath(dirPath: string): Promise<OpenedWorkspace> {
      return bridge.invoke<OpenedWorkspace>("open_or_init_workspace", {
        dirPath,
      });
    },

    async loadRecentWorkspaces(): Promise<RecentWorkspaceEntry[]> {
      return bridge.invoke<RecentWorkspaceEntry[]>("load_recent_workspaces");
    },

    async recordRecentWorkspace(
      entry: RecentWorkspaceEntry,
    ): Promise<RecentWorkspaceEntry[]> {
      return bridge.invoke<RecentWorkspaceEntry[]>("upsert_recent_workspace", {
        entry,
      });
    },

    async removeRecentWorkspace(
      workspaceRoot: string,
    ): Promise<RecentWorkspaceEntry[]> {
      return bridge.invoke<RecentWorkspaceEntry[]>("remove_recent_workspace", {
        workspaceRoot,
      });
    },

    async pickAndIngestFolder(
      workspaceRoot: string,
    ): Promise<StagingEntry[] | null> {
      const selected = await bridge.open({
        directory: true,
        multiple: false,
        title: "Importar Pasta para Pasta de origem",
      });
      if (!selected || Array.isArray(selected)) return null;
      return bridge.invoke<StagingEntry[]>("ingest_to_staging", {
        workspaceRoot,
        sourcePaths: [selected],
      });
    },

    async pickAndIngestImages(
      workspaceRoot: string,
    ): Promise<StagingEntry[] | null> {
      const selected = await bridge.open({
        directory: false,
        multiple: true,
        title: "Importar Fotos para Pasta de origem",
        filters: [
          {
            name: "Imagens",
            extensions: [...SUPPORTED_IMAGE_EXTENSIONS],
          },
        ],
      });
      if (!selected) return null;
      const sourcePaths = Array.isArray(selected) ? selected : [selected];
      if (sourcePaths.length === 0) return null;
      return bridge.invoke<StagingEntry[]>("ingest_to_staging", {
        workspaceRoot,
        sourcePaths,
      });
    },

    async ingestDroppedPaths(
      workspaceRoot: string,
      paths: string[],
    ): Promise<StagingEntry[]> {
      if (paths.length === 0) {
        return this.listStagingTree(workspaceRoot);
      }
      return bridge.invoke<StagingEntry[]>("ingest_to_staging", {
        workspaceRoot,
        sourcePaths: paths,
      });
    },

    async ingestBrowserFiles(
      workspaceRoot: string,
      _files: File[],
    ): Promise<StagingEntry[]> {
      return this.listStagingTree(workspaceRoot);
    },

    async listStagingTree(workspaceRoot: string): Promise<StagingEntry[]> {
      return bridge.invoke<StagingEntry[]>("list_staging_tree", {
        workspaceRoot,
      });
    },

    async loadImageByRelPath(
      workspaceRoot: string,
      relPath: string,
      mimeType: string,
    ): Promise<LoadedImageResource> {
      const rawBytes = await bridge.invoke<ArrayBuffer>("read_image_bytes", {
        workspaceRoot,
        relPath,
      });
      const blob = new Blob([rawBytes], { type: mimeType });
      const url = URL.createObjectURL(blob);
      return { url, revoke: () => URL.revokeObjectURL(url) };
    },

    async ensureHierarchyDir(
      workspaceRoot: string,
      dirRelPath: string,
      manifestJson: string,
    ): Promise<void> {
      await bridge.invoke("ensure_hierarchy_dir", {
        workspaceRoot,
        dirRelPath,
        manifestJson,
      });
    },

    async commitStagingToView(
      workspaceRoot: string,
      stagingRelPath: string,
      targetRelPath: string,
      manifestJson: string,
    ): Promise<CommitMoveResponse> {
      return bridge.invoke<CommitMoveResponse>("commit_staging_to_view", {
        workspaceRoot,
        stagingRelPath,
        targetRelPath,
        manifestJson,
      });
    },

    async moveHierarchyPath(
      workspaceRoot: string,
      fromRelPath: string,
      toRelPath: string,
      manifestJson: string,
    ): Promise<{ finalRelPath: string }> {
      const res = await bridge.invoke<CommitMoveResponse>(
        "move_hierarchy_dir",
        {
          workspaceRoot,
          fromRelPath,
          toRelPath,
          manifestJson,
        },
      );
      return { finalRelPath: res.finalRelPath };
    },

    async removeWorkspacePath(
      workspaceRoot: string,
      targetRelPath: string,
      manifestJson: string,
    ): Promise<void> {
      await bridge.invoke("remove_workspace_path", {
        workspaceRoot,
        targetRelPath,
        manifestJson,
      });
    },

    async saveManifest(
      workspaceRoot: string,
      manifestJson: string,
    ): Promise<void> {
      await bridge.invoke("write_atlas_manifest", {
        workspaceRoot,
        manifestJson,
      });
    },

    async exportSiteBundleZip(
      workspaceRoot: string,
      suggestedZipName: string,
      siteManifestJson: string,
      atlasJson: string,
      viewRelPaths: string[],
    ): Promise<ExportSiteZipResult | null> {
      const outputDir = await bridge.open({
        directory: true,
        multiple: false,
        title: "Selecionar pasta para exportar pacote (.zip)",
      });
      if (!outputDir || Array.isArray(outputDir)) return null;
      return bridge.invoke<ExportSiteZipResult>("export_site_zip", {
        workspaceRoot,
        outputDir,
        zipFileName: suggestedZipName,
        siteManifestJson,
        atlasJson,
        viewRelPaths,
      });
    },
  };
}
