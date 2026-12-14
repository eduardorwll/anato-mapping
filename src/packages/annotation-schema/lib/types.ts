export const SCHEMA_VERSION = "2.0.0" as const;
export const MAX_VIEWS_PER_SPECIMEN = 256 as const;
export const STAGING_DIR_NAME = "_pre-tratamento" as const;

export interface RegionRecord {
  id: string;
  systemId: string;
  name: string;
  folderSlug: string;
}

export interface SpecimenRecord {
  id: string;
  regionId: string;
  name: string;
  folderSlug: string;
}

export interface ViewRecord {
  id: string;
  specimenId: string;
  viewTypeId: string;
  imageFileName: string;
  relativePath: string;
  mimeType: string;
  width: number;
  height: number;
}

export interface PinDefinition {
  id: string;
  name: string;
  description?: string;
  etymology?: string;
  synonyms: string[];
}

export interface PinPlacement {
  id: string;
  viewId: string;
  pinId: string;
  x: number;
  y: number;
}

export interface StagingEntry {
  id: string;
  name: string;
  relativePath: string;
  kind: "file" | "directory";
  mimeType: string | null;
  extension: string | null;
  children: StagingEntry[];
}

export interface AtlasDocumentV2 {
  schemaVersion: typeof SCHEMA_VERSION;
  workspaceName: string;
  updatedAt: string;
  regions: RegionRecord[];
  specimens: SpecimenRecord[];
  views: ViewRecord[];
  pins: PinDefinition[];
  placements: PinPlacement[];
}

export interface RecentWorkspaceEntry {
  workspaceRoot: string;
  workspaceName: string;
  lastOpenedAt: string;
  lastViewId: string | null;
  viewCount: number;
  pinCount: number;
}

export interface CreatePinInput {
  viewId: string;
  x: number;
  y: number;
  name: string;
  description?: string;
  etymology?: string;
  synonyms?: string[];
}

export interface UpdatePinInput {
  name?: string;
  description?: string;
  etymology?: string;
  synonyms?: string[];
}

export interface RemovePlacementResult {
  document: AtlasDocumentV2;
  removedPinId: string;
  remainingOccurrences: number;
}

export interface AtlasDerivedIndexes {
  regionsById: ReadonlyMap<string, RegionRecord>;
  regionsBySystemId: ReadonlyMap<string, readonly RegionRecord[]>;
  specimensById: ReadonlyMap<string, SpecimenRecord>;
  specimensByRegionId: ReadonlyMap<string, readonly SpecimenRecord[]>;
  viewsById: ReadonlyMap<string, ViewRecord>;
  viewsBySpecimenId: ReadonlyMap<string, readonly ViewRecord[]>;
  pinsById: ReadonlyMap<string, PinDefinition>;
  placementsById: ReadonlyMap<string, PinPlacement>;
  placementsByViewId: ReadonlyMap<string, readonly PinPlacement[]>;
  placementsByPinId: ReadonlyMap<string, readonly PinPlacement[]>;
  viewsByPinId: ReadonlyMap<string, readonly ViewRecord[]>;
}

export interface SiteExportViewItem {
  id: string;
  viewTypeId: string;
  viewLabel: string;
  viewAliases: readonly string[];
  assetPath: string;
  mimeType: string;
  width: number;
  height: number;
  placements: Array<{
    id: string;
    pinId: string;
    x: number;
    y: number;
  }>;
}

export interface SiteExportManifestV2 {
  schemaVersion: typeof SCHEMA_VERSION;
  exportedAt: string;
  workspaceName: string;
  systems: Array<{
    id: string;
    label: string;
    aliases: readonly string[];
    parentSystemId: string | null;
    regions: Array<{
      id: string;
      name: string;
      specimens: Array<{
        id: string;
        name: string;
        views: SiteExportViewItem[];
      }>;
    }>;
  }>;
  pins: Array<{
    id: string;
    name: string;
    description?: string;
    etymology?: string;
    synonyms: string[];
    searchTokens: readonly string[];
    viewIds: string[];
  }>;
}
