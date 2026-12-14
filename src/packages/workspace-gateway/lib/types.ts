import type {
  RecentWorkspaceEntry,
  StagingEntry,
} from "../../annotation-schema/index";

export interface OpenedWorkspace {
  workspaceRoot: string;
  workspaceName: string;
  manifestJson: string | null;
  staging: StagingEntry[];
}

export interface LoadedImageResource {
  url: string;
  revoke: () => void;
}

export interface CommitMoveResponse {
  finalRelPath: string;
  staging: StagingEntry[];
}

export interface ExportSiteZipResult {
  savedPath: string;
  fileCount: number;
}

export interface WorkspaceGateway {
  readonly runtime: "tauri" | "browser";
  pickWorkspaceFolder(): Promise<OpenedWorkspace | null>;
  openWorkspaceAtPath(dirPath: string): Promise<OpenedWorkspace>;
  loadRecentWorkspaces(): Promise<RecentWorkspaceEntry[]>;
  recordRecentWorkspace(
    entry: RecentWorkspaceEntry,
  ): Promise<RecentWorkspaceEntry[]>;
  removeRecentWorkspace(workspaceRoot: string): Promise<RecentWorkspaceEntry[]>;
  pickAndIngestFolder(workspaceRoot: string): Promise<StagingEntry[] | null>;
  pickAndIngestImages(workspaceRoot: string): Promise<StagingEntry[] | null>;
  ingestDroppedPaths(
    workspaceRoot: string,
    paths: string[],
  ): Promise<StagingEntry[]>;
  ingestBrowserFiles(
    workspaceRoot: string,
    files: File[],
  ): Promise<StagingEntry[]>;
  listStagingTree(workspaceRoot: string): Promise<StagingEntry[]>;
  loadImageByRelPath(
    workspaceRoot: string,
    relPath: string,
    mimeType: string,
  ): Promise<LoadedImageResource>;
  ensureHierarchyDir(
    workspaceRoot: string,
    dirRelPath: string,
    manifestJson: string,
  ): Promise<void>;
  commitStagingToView(
    workspaceRoot: string,
    stagingRelPath: string,
    targetRelPath: string,
    manifestJson: string,
  ): Promise<CommitMoveResponse>;
  moveHierarchyPath(
    workspaceRoot: string,
    fromRelPath: string,
    toRelPath: string,
    manifestJson: string,
  ): Promise<{ finalRelPath: string }>;
  removeWorkspacePath(
    workspaceRoot: string,
    targetRelPath: string,
    manifestJson: string,
  ): Promise<void>;
  saveManifest(workspaceRoot: string, manifestJson: string): Promise<void>;
  exportSiteBundleZip(
    workspaceRoot: string,
    suggestedZipName: string,
    siteManifestJson: string,
    atlasJson: string,
    viewRelPaths: string[],
  ): Promise<ExportSiteZipResult | null>;
}
