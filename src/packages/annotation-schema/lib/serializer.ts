import {
  buildSearchableEntry,
  getSystemById,
  getViewTypeById,
} from "../../anatomy-vocabulary/index";
import {
  clampPercent,
  normalizeOptionalField,
  normalizeSynonyms,
} from "./pins";
import { deriveAtlasIndexes } from "./projections";
import {
  type AtlasDocumentV2,
  SCHEMA_VERSION,
  type SiteExportManifestV2,
} from "./types";

export function createEmptyAtlas(workspaceName: string): AtlasDocumentV2 {
  return {
    schemaVersion: SCHEMA_VERSION,
    workspaceName: workspaceName.trim() || "atlas",
    updatedAt: new Date().toISOString(),
    regions: [],
    specimens: [],
    views: [],
    pins: [],
    placements: [],
  };
}

export function serializeAtlasDocument(doc: AtlasDocumentV2): string {
  const payload: AtlasDocumentV2 = {
    schemaVersion: SCHEMA_VERSION,
    workspaceName: doc.workspaceName.trim() || "atlas",
    updatedAt: new Date().toISOString(),
    regions: doc.regions.map((r) => ({
      id: r.id.trim(),
      systemId: r.systemId.trim(),
      name: r.name.trim(),
      folderSlug: r.folderSlug.trim(),
    })),
    specimens: doc.specimens.map((s) => ({
      id: s.id.trim(),
      regionId: s.regionId.trim(),
      name: s.name.trim(),
      folderSlug: s.folderSlug.trim(),
    })),
    views: doc.views.map((v) => ({
      id: v.id.trim(),
      specimenId: v.specimenId.trim(),
      viewTypeId: v.viewTypeId.trim(),
      imageFileName: v.imageFileName.trim(),
      relativePath: v.relativePath.replace(/\\/g, "/").trim(),
      mimeType: v.mimeType.trim(),
      width: Math.max(0, Math.round(v.width || 0)),
      height: Math.max(0, Math.round(v.height || 0)),
    })),
    pins: doc.pins.map((p) => {
      const desc = normalizeOptionalField(p.description);
      const etym = normalizeOptionalField(p.etymology);
      return {
        id: p.id.trim(),
        name: p.name.trim(),
        ...(desc ? { description: desc } : {}),
        ...(etym ? { etymology: etym } : {}),
        synonyms: normalizeSynonyms(p.synonyms),
      };
    }),
    placements: doc.placements.map((pl) => ({
      id: pl.id.trim(),
      viewId: pl.viewId.trim(),
      pinId: pl.pinId.trim(),
      x: clampPercent(pl.x),
      y: clampPercent(pl.y),
    })),
  };

  return `${JSON.stringify(payload, null, 2).replace(/\r\n/g, "\n")}\n`;
}

/**
 * Generates the web-ready `site-manifest.json` bundled inside exported `.zip` packages.
 * Pre-computes nested System -> Region -> Specimen -> View trees and Pin search tokens.
 */
export function buildSiteManifest(doc: AtlasDocumentV2): SiteExportManifestV2 {
  const indexes = deriveAtlasIndexes(doc);

  const systemIdsWithRegions = Array.from(indexes.regionsBySystemId.keys());
  const systems = systemIdsWithRegions.flatMap((sysId) => {
    const sys = getSystemById(sysId);
    if (!sys) return [];
    const regions = (indexes.regionsBySystemId.get(sysId) ?? []).map((reg) => {
      const specimens = (indexes.specimensByRegionId.get(reg.id) ?? []).map(
        (spec) => {
          const views = (indexes.viewsBySpecimenId.get(spec.id) ?? []).map(
            (v) => {
              const vt = getViewTypeById(v.viewTypeId);
              const placements = (
                indexes.placementsByViewId.get(v.id) ?? []
              ).map((pl) => ({
                id: pl.id,
                pinId: pl.pinId,
                x: clampPercent(pl.x),
                y: clampPercent(pl.y),
              }));
              return {
                id: v.id,
                viewTypeId: v.viewTypeId,
                viewLabel: vt?.label ?? v.viewTypeId,
                viewAliases: vt?.aliases ?? [],
                assetPath: `assets/${v.relativePath.replace(/^\/+/, "")}`,
                mimeType: v.mimeType,
                width: v.width,
                height: v.height,
                placements,
              };
            },
          );
          return {
            id: spec.id,
            name: spec.name,
            views,
          };
        },
      );
      return {
        id: reg.id,
        name: reg.name,
        specimens,
      };
    });

    return [
      {
        id: sys.id,
        label: sys.label,
        aliases: sys.aliases,
        parentSystemId: sys.parentSystemId,
        regions,
      },
    ];
  });

  const pins = doc.pins.map((p) => {
    const desc = normalizeOptionalField(p.description);
    const etym = normalizeOptionalField(p.etymology);
    const synonyms = normalizeSynonyms(p.synonyms);
    const searchable = buildSearchableEntry(p.name, synonyms);
    const viewIds = (indexes.viewsByPinId.get(p.id) ?? []).map((v) => v.id);
    return {
      id: p.id,
      name: p.name.trim(),
      ...(desc ? { description: desc } : {}),
      ...(etym ? { etymology: etym } : {}),
      synonyms,
      searchTokens: searchable.searchTokens,
      viewIds,
    };
  });

  return {
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    workspaceName: doc.workspaceName.trim() || "atlas",
    systems,
    pins,
  };
}
