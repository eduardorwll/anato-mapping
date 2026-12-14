import { isLeafSystem } from "../../anatomy-vocabulary/index";
import type {
  AtlasDocumentV2,
  RegionRecord,
} from "../../annotation-schema/index";
import { nextRecordId, pruneOrphanPins } from "./id-utils";
import type { FilesystemMovePlan } from "./types";
import {
  buildUniqueSlug,
  canReparent,
  computeRegionRelDir,
  computeViewRelPath,
} from "./validation";

export function addRegion(
  doc: AtlasDocumentV2,
  input: { systemId: string; name: string },
): { doc: AtlasDocumentV2; region: RegionRecord; dirRelPath: string } {
  if (!isLeafSystem(input.systemId)) {
    throw new Error("Regiões só podem ser criadas dentro de um sistema folha.");
  }
  const name = input.name.trim();
  if (!name) {
    throw new Error("O nome da região é obrigatório.");
  }

  const siblingSlugs = doc.regions
    .filter((r) => r.systemId === input.systemId)
    .map((r) => r.folderSlug);
  const folderSlug = buildUniqueSlug(siblingSlugs, name);
  const region: RegionRecord = {
    id: nextRecordId(
      "reg",
      doc.regions.map((r) => r.id),
    ),
    systemId: input.systemId,
    name,
    folderSlug,
  };

  return {
    doc: {
      ...doc,
      updatedAt: new Date().toISOString(),
      regions: [...doc.regions, region],
    },
    region,
    dirRelPath: computeRegionRelDir(region.systemId, region.folderSlug),
  };
}

export function renameRegion(
  doc: AtlasDocumentV2,
  regionId: string,
  newName: string,
): { doc: AtlasDocumentV2; movePlan: FilesystemMovePlan | null } {
  const region = doc.regions.find((r) => r.id === regionId);
  if (!region) throw new Error(`Região não encontrada: ${regionId}`);
  const name = newName.trim();
  if (!name) throw new Error("O nome da região é obrigatório.");

  const siblingSlugs = doc.regions
    .filter((r) => r.systemId === region.systemId && r.id !== region.id)
    .map((r) => r.folderSlug);
  const nextSlug = buildUniqueSlug(siblingSlugs, name);

  const oldDir = computeRegionRelDir(region.systemId, region.folderSlug);
  const nextDir = computeRegionRelDir(region.systemId, nextSlug);
  const slugChanged = nextSlug !== region.folderSlug;

  const specimenById = new Map(doc.specimens.map((s) => [s.id, s]));
  const nextDoc: AtlasDocumentV2 = {
    ...doc,
    updatedAt: new Date().toISOString(),
    regions: doc.regions.map((r) =>
      r.id === regionId ? { ...r, name, folderSlug: nextSlug } : r,
    ),
    views: slugChanged
      ? doc.views.map((v) => {
          const spec = specimenById.get(v.specimenId);
          if (!spec || spec.regionId !== regionId) return v;
          return {
            ...v,
            relativePath: computeViewRelPath(
              region.systemId,
              nextSlug,
              spec.folderSlug,
              v.imageFileName,
            ),
          };
        })
      : doc.views,
  };

  return {
    doc: nextDoc,
    movePlan: slugChanged
      ? { fromRelPath: oldDir, toRelPath: nextDir, isDirectory: true }
      : null,
  };
}

export function moveRegion(
  doc: AtlasDocumentV2,
  regionId: string,
  targetSystemId: string,
): { doc: AtlasDocumentV2; movePlan: FilesystemMovePlan } {
  const check = canReparent(
    { kind: "region", regionId },
    { kind: "system", systemId: targetSystemId },
    doc,
  );
  if (!check.valid) throw new Error(check.reason);

  const region = doc.regions.find((r) => r.id === regionId);
  if (!region) throw new Error(`Região não encontrada: ${regionId}`);
  const siblingSlugs = doc.regions
    .filter((r) => r.systemId === targetSystemId)
    .map((r) => r.folderSlug);
  const nextSlug = buildUniqueSlug(siblingSlugs, region.name);

  const fromRelPath = computeRegionRelDir(region.systemId, region.folderSlug);
  const toRelPath = computeRegionRelDir(targetSystemId, nextSlug);

  const specimenById = new Map(doc.specimens.map((s) => [s.id, s]));
  const nextDoc: AtlasDocumentV2 = {
    ...doc,
    updatedAt: new Date().toISOString(),
    regions: doc.regions.map((r) =>
      r.id === regionId
        ? { ...r, systemId: targetSystemId, folderSlug: nextSlug }
        : r,
    ),
    views: doc.views.map((v) => {
      const spec = specimenById.get(v.specimenId);
      if (!spec || spec.regionId !== regionId) return v;
      return {
        ...v,
        relativePath: computeViewRelPath(
          targetSystemId,
          nextSlug,
          spec.folderSlug,
          v.imageFileName,
        ),
      };
    }),
  };

  return {
    doc: nextDoc,
    movePlan: { fromRelPath, toRelPath, isDirectory: true },
  };
}

export function removeRegion(
  doc: AtlasDocumentV2,
  regionId: string,
): { doc: AtlasDocumentV2; removedDirRelPath: string } {
  const region = doc.regions.find((r) => r.id === regionId);
  if (!region) throw new Error(`Região não encontrada: ${regionId}`);

  const removedSpecimenIds = new Set(
    doc.specimens.filter((s) => s.regionId === regionId).map((s) => s.id),
  );
  const removedViewIds = new Set(
    doc.views
      .filter((v) => removedSpecimenIds.has(v.specimenId))
      .map((v) => v.id),
  );

  const nextDoc = pruneOrphanPins({
    ...doc,
    updatedAt: new Date().toISOString(),
    regions: doc.regions.filter((r) => r.id !== regionId),
    specimens: doc.specimens.filter((s) => s.regionId !== regionId),
    views: doc.views.filter((v) => !removedSpecimenIds.has(v.specimenId)),
    placements: doc.placements.filter((pl) => !removedViewIds.has(pl.viewId)),
  });

  return {
    doc: nextDoc,
    removedDirRelPath: computeRegionRelDir(region.systemId, region.folderSlug),
  };
}
