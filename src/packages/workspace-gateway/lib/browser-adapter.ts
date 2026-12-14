import {
  IMAGE_ACCEPT_ATTRIBUTE,
  isSupportedImageFile,
} from "../../annotation-schema/formats";
import {
  type RecentWorkspaceEntry,
  STAGING_DIR_NAME,
  type StagingEntry,
} from "../../annotation-schema/index";
import {
  openFileInput,
  readRecentFromStorage,
  triggerBlobDownload,
  writeRecentToStorage,
} from "./browser-dom-io";
import {
  buildStagingTreeFromMap,
  disambiguateRelPath,
} from "./memory-staging-tree";
import type {
  CommitMoveResponse,
  ExportSiteZipResult,
  LoadedImageResource,
  OpenedWorkspace,
  WorkspaceGateway,
} from "./types";
import { buildZipArchive, type ZipInputEntry } from "./zip-builder";

const MAX_RECENT = 20;

function importWorkspaceFolderFiles(
  all: File[],
  wsRoot: string,
  map: Map<string, File>,
  manifestsByWorkspace: Map<string, string>,
): Promise<string | null> {
  const atlasFile = all.find((f) => f.name === "atlas.json");
  const manifestPromise = atlasFile
    ? atlasFile.text().then((json) => {
        manifestsByWorkspace.set(wsRoot, json);
        return json;
      })
    : Promise.resolve(null);

  for (const file of all) {
    const rel = (file.webkitRelativePath || file.name).replace(/\\/g, "/");
    const stripped = rel.includes("/") ? rel.slice(rel.indexOf("/") + 1) : rel;
    if (!isSupportedImageFile(stripped)) continue;
    const key =
      stripped.startsWith(`${STAGING_DIR_NAME}/`) || atlasFile
        ? stripped
        : `${STAGING_DIR_NAME}/${stripped}`;
    map.set(key, file);
  }
  return manifestPromise;
}

/**
 * In-memory Browser simulation of the Modelagem 2 Workspace, `_pre-tratamento/`
 * staging directory, recent workspaces history, and `.zip` bundle export.
 */
export function createBrowserWorkspaceGateway(): WorkspaceGateway {
  const filesByWorkspace = new Map<string, Map<string, File>>();
  const manifestsByWorkspace = new Map<string, string>();

  const getFilesMap = (workspaceRoot: string): Map<string, File> => {
    let map = filesByWorkspace.get(workspaceRoot);
    if (!map) {
      map = new Map<string, File>();
      filesByWorkspace.set(workspaceRoot, map);
    }
    return map;
  };

  const ingestFileList = (
    workspaceRoot: string,
    fileList: File[],
  ): StagingEntry[] => {
    const map = getFilesMap(workspaceRoot);
    for (const file of fileList) {
      const relSource = (file.webkitRelativePath || file.name).replace(
        /\\/g,
        "/",
      );
      if (!isSupportedImageFile(relSource)) continue;
      const desired = `${STAGING_DIR_NAME}/${relSource.replace(/^\/+/, "")}`;
      map.set(disambiguateRelPath(map, desired), file);
    }
    return buildStagingTreeFromMap(map);
  };

  return {
    runtime: "browser",

    async pickWorkspaceFolder(): Promise<OpenedWorkspace | null> {
      const files = await openFileInput({ directory: true });
      if (!files || files.length === 0) return null;
      const all = Array.from(files);
      const firstRel = all[0]?.webkitRelativePath || "atlas-browser";
      const wsName = firstRel.split("/")[0] || "atlas-browser";
      const wsRoot = `browser://${wsName}`;
      const map = getFilesMap(wsRoot);
      const manifestJson = await importWorkspaceFolderFiles(
        all,
        wsRoot,
        map,
        manifestsByWorkspace,
      );

      return {
        workspaceRoot: wsRoot,
        workspaceName: wsName,
        manifestJson,
        staging: buildStagingTreeFromMap(map),
      };
    },

    async openWorkspaceAtPath(dirPath: string): Promise<OpenedWorkspace> {
      const map = getFilesMap(dirPath);
      const name = dirPath.replace(/^browser:\/\//, "") || "atlas-browser";
      return {
        workspaceRoot: dirPath,
        workspaceName: name,
        manifestJson: manifestsByWorkspace.get(dirPath) ?? null,
        staging: buildStagingTreeFromMap(map),
      };
    },

    async loadRecentWorkspaces(): Promise<RecentWorkspaceEntry[]> {
      return readRecentFromStorage();
    },

    async recordRecentWorkspace(
      entry: RecentWorkspaceEntry,
    ): Promise<RecentWorkspaceEntry[]> {
      const next = [
        entry,
        ...readRecentFromStorage().filter(
          (item) => item.workspaceRoot !== entry.workspaceRoot,
        ),
      ]
        .sort((a, b) => b.lastOpenedAt.localeCompare(a.lastOpenedAt))
        .slice(0, MAX_RECENT);
      writeRecentToStorage(next);
      return next;
    },

    async removeRecentWorkspace(
      workspaceRoot: string,
    ): Promise<RecentWorkspaceEntry[]> {
      const next = readRecentFromStorage().filter(
        (item) => item.workspaceRoot !== workspaceRoot,
      );
      writeRecentToStorage(next);
      return next;
    },

    async pickAndIngestFolder(
      workspaceRoot: string,
    ): Promise<StagingEntry[] | null> {
      const files = await openFileInput({ directory: true });
      if (!files || files.length === 0) return null;
      return ingestFileList(workspaceRoot, Array.from(files));
    },

    async pickAndIngestImages(
      workspaceRoot: string,
    ): Promise<StagingEntry[] | null> {
      const files = await openFileInput({
        accept: IMAGE_ACCEPT_ATTRIBUTE,
        multiple: true,
      });
      if (!files || files.length === 0) return null;
      return ingestFileList(workspaceRoot, Array.from(files));
    },

    async ingestDroppedPaths(
      workspaceRoot: string,
      _paths: string[],
    ): Promise<StagingEntry[]> {
      return buildStagingTreeFromMap(getFilesMap(workspaceRoot));
    },

    async ingestBrowserFiles(
      workspaceRoot: string,
      files: File[],
    ): Promise<StagingEntry[]> {
      return ingestFileList(workspaceRoot, files);
    },

    async listStagingTree(workspaceRoot: string): Promise<StagingEntry[]> {
      return buildStagingTreeFromMap(getFilesMap(workspaceRoot));
    },

    async loadImageByRelPath(
      workspaceRoot: string,
      relPath: string,
    ): Promise<LoadedImageResource> {
      const file = getFilesMap(workspaceRoot).get(relPath);
      if (!file) {
        throw new Error(`Imagem indisponível no workspace: ${relPath}`);
      }
      const url = URL.createObjectURL(file);
      return { url, revoke: () => URL.revokeObjectURL(url) };
    },

    async ensureHierarchyDir(
      workspaceRoot: string,
      _dirRelPath: string,
      manifestJson: string,
    ): Promise<void> {
      manifestsByWorkspace.set(workspaceRoot, manifestJson);
    },

    async commitStagingToView(
      workspaceRoot: string,
      stagingRelPath: string,
      targetRelPath: string,
      manifestJson: string,
    ): Promise<CommitMoveResponse> {
      const map = getFilesMap(workspaceRoot);
      const file = map.get(stagingRelPath);
      if (!file) {
        throw new Error(
          `Arquivo não encontrado na pasta de origem: ${stagingRelPath}`,
        );
      }
      const finalRelPath = disambiguateRelPath(map, targetRelPath);
      map.delete(stagingRelPath);
      map.set(finalRelPath, file);
      manifestsByWorkspace.set(workspaceRoot, manifestJson);
      return {
        finalRelPath,
        staging: buildStagingTreeFromMap(map),
      };
    },

    async moveHierarchyPath(
      workspaceRoot: string,
      fromRelPath: string,
      toRelPath: string,
      manifestJson: string,
    ): Promise<{ finalRelPath: string }> {
      const map = getFilesMap(workspaceRoot);
      const exactFile = map.get(fromRelPath);
      if (exactFile) {
        const finalRelPath = disambiguateRelPath(map, toRelPath);
        map.delete(fromRelPath);
        map.set(finalRelPath, exactFile);
        manifestsByWorkspace.set(workspaceRoot, manifestJson);
        return { finalRelPath };
      }

      const prefix = `${fromRelPath.replace(/\/+$/, "")}/`;
      const targetPrefix = `${toRelPath.replace(/\/+$/, "")}/`;
      for (const [key, val] of Array.from(map.entries())) {
        if (key.startsWith(prefix)) {
          const rest = key.slice(prefix.length);
          map.delete(key);
          map.set(`${targetPrefix}${rest}`, val);
        }
      }
      manifestsByWorkspace.set(workspaceRoot, manifestJson);
      return { finalRelPath: toRelPath };
    },

    async removeWorkspacePath(
      workspaceRoot: string,
      targetRelPath: string,
      manifestJson: string,
    ): Promise<void> {
      const map = getFilesMap(workspaceRoot);
      map.delete(targetRelPath);
      const prefix = `${targetRelPath.replace(/\/+$/, "")}/`;
      for (const key of Array.from(map.keys())) {
        if (key.startsWith(prefix)) {
          map.delete(key);
        }
      }
      manifestsByWorkspace.set(workspaceRoot, manifestJson);
    },

    async saveManifest(
      workspaceRoot: string,
      manifestJson: string,
    ): Promise<void> {
      manifestsByWorkspace.set(workspaceRoot, manifestJson);
    },

    async exportSiteBundleZip(
      workspaceRoot: string,
      suggestedZipName: string,
      siteManifestJson: string,
      atlasJson: string,
      viewRelPaths: string[],
    ): Promise<ExportSiteZipResult | null> {
      const encoder = new TextEncoder();
      const map = getFilesMap(workspaceRoot);
      const entries: ZipInputEntry[] = [
        { path: "site-manifest.json", data: encoder.encode(siteManifestJson) },
        { path: "atlas.json", data: encoder.encode(atlasJson) },
      ];

      for (const rel of viewRelPaths) {
        const file = map.get(rel);
        if (!file) continue;
        const buf = new Uint8Array(await file.arrayBuffer());
        entries.push({ path: `assets/${rel}`, data: buf });
      }

      const zipBytes = buildZipArchive(entries);
      const safeName = suggestedZipName.toLowerCase().endsWith(".zip")
        ? suggestedZipName
        : `${suggestedZipName}.zip`;
      triggerBlobDownload(
        safeName,
        new Blob([zipBytes.buffer as ArrayBuffer], { type: "application/zip" }),
      );
      return { savedPath: safeName, fileCount: entries.length };
    },
  };
}
