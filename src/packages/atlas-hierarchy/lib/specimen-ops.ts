import type {
  AtlasDocumentV2,
  SpecimenRecord,
} from "../../annotation-schema/index";
import { nextRecordId, pruneOrphanPins } from "./id-utils";
import type { FilesystemMovePlan } from "./types";
import {
  buildUniqueSlug,
  canReparent,
  computeSpecimenRelDir,
  computeViewRelPath,
} from "./validation";

export function addSpecimen(
  doc: AtlasDocumentV2,
  input: { regionId: string; name: string },
): { doc: AtlasDocumentV2; specimen: SpecimenRecord; dirRelPath: string } {
  const region = doc.regions.find((r) => r.id === input.regionId);
  if (!region) throw new Error(`Região não encontrada: ${input.regionId}`);
  const name = input.name.trim();
  if (!name) throw new Error("O nome da peça é obrigatório.");

  const siblingSlugs = doc.specimens
    .filter((s) => s.regionId === region.id)
    .map((s) => s.folderSlug);
  const folderSlug = buildUniqueSlug(siblingSlugs, name);
  const specimen: SpecimenRecord = {
    id: nextRecordId(
      "spec",
      doc.specimens.map((s) => s.id),
    ),
    regionId: region.id,
    name,
    folderSlug,
  };

  return {
    doc: {
      ...doc,
      updatedAt: new Date().toISOString(),
      specimens: [...doc.specimens, specimen],
    },
    specimen,
    dirRelPath: computeSpecimenRelDir(
      region.systemId,
      region.folderSlug,
      specimen.folderSlug,
    ),
  };
}

export function renameSpecimen(
  doc: AtlasDocumentV2,
  specimenId: string,
  newName: string,
): { doc: AtlasDocumentV2; movePlan: FilesystemMovePlan | null } {
  const specimen = doc.specimens.find((s) => s.id === specimenId);
  if (!specimen) throw new Error(`Peça não encontrada: ${specimenId}`);
  const region = doc.regions.find((r) => r.id === specimen.regionId);
  if (!region) throw new Error(`Região não encontrada: ${specimen.regionId}`);

  const name = newName.trim();
  if (!name) throw new Error("O nome da peça é obrigatório.");

  const siblingSlugs = doc.specimens
    .filter((s) => s.regionId === specimen.regionId && s.id !== specimen.id)
    .map((s) => s.folderSlug);
  const nextSlug = buildUniqueSlug(siblingSlugs, name);
  const slugChanged = nextSlug !== specimen.folderSlug;

  const fromRelPath = computeSpecimenRelDir(
    region.systemId,
    region.folderSlug,
    specimen.folderSlug,
  );
  const toRelPath = computeSpecimenRelDir(
    region.systemId,
    region.folderSlug,
    nextSlug,
  );

  const nextDoc: AtlasDocumentV2 = {
    ...doc,
    updatedAt: new Date().toISOString(),
    specimens: doc.specimens.map((s) =>
      s.id === specimenId ? { ...s, name, folderSlug: nextSlug } : s,
    ),
    views: slugChanged
      ? doc.views.map((v) =>
          v.specimenId === specimenId
            ? {
                ...v,
                relativePath: computeViewRelPath(
                  region.systemId,
                  region.folderSlug,
                  nextSlug,
                  v.imageFileName,
                ),
              }
            : v,
        )
      : doc.views,
  };

  return {
    doc: nextDoc,
    movePlan: slugChanged
      ? { fromRelPath, toRelPath, isDirectory: true }
      : null,
  };
}

export function moveSpecimen(
  doc: AtlasDocumentV2,
  specimenId: string,
  targetRegionId: string,
): { doc: AtlasDocumentV2; movePlan: FilesystemMovePlan } {
  const check = canReparent(
    { kind: "specimen", specimenId },
    { kind: "region", regionId: targetRegionId },
    doc,
  );
  if (!check.valid) throw new Error(check.reason);

  const specimen = doc.specimens.find((s) => s.id === specimenId);
  const fromRegion = specimen
    ? doc.regions.find((r) => r.id === specimen.regionId)
    : undefined;
  const toRegion = doc.regions.find((r) => r.id === targetRegionId);
  if (!specimen || !fromRegion || !toRegion) {
    throw new Error("Peça ou região de origem/destino não encontrada.");
  }

  const siblingSlugs = doc.specimens
    .filter((s) => s.regionId === targetRegionId)
    .map((s) => s.folderSlug);
  const nextSlug = buildUniqueSlug(siblingSlugs, specimen.name);

  const fromRelPath = computeSpecimenRelDir(
    fromRegion.systemId,
    fromRegion.folderSlug,
    specimen.folderSlug,
  );
  const toRelPath = computeSpecimenRelDir(
    toRegion.systemId,
    toRegion.folderSlug,
    nextSlug,
  );

  const nextDoc: AtlasDocumentV2 = {
    ...doc,
    updatedAt: new Date().toISOString(),
    specimens: doc.specimens.map((s) =>
      s.id === specimenId
        ? { ...s, regionId: targetRegionId, folderSlug: nextSlug }
        : s,
    ),
    views: doc.views.map((v) =>
      v.specimenId === specimenId
        ? {
            ...v,
            relativePath: computeViewRelPath(
              toRegion.systemId,
              toRegion.folderSlug,
              nextSlug,
              v.imageFileName,
            ),
          }
        : v,
    ),
  };

  return {
    doc: nextDoc,
    movePlan: { fromRelPath, toRelPath, isDirectory: true },
  };
}

export function removeSpecimen(
  doc: AtlasDocumentV2,
  specimenId: string,
): { doc: AtlasDocumentV2; removedDirRelPath: string } {
  const specimen = doc.specimens.find((s) => s.id === specimenId);
  if (!specimen) throw new Error(`Peça não encontrada: ${specimenId}`);
  const region = doc.regions.find((r) => r.id === specimen.regionId);
  if (!region) throw new Error(`Região não encontrada: ${specimen.regionId}`);

  const removedViewIds = new Set(
    doc.views.filter((v) => v.specimenId === specimenId).map((v) => v.id),
  );

  const nextDoc = pruneOrphanPins({
    ...doc,
    updatedAt: new Date().toISOString(),
    specimens: doc.specimens.filter((s) => s.id !== specimenId),
    views: doc.views.filter((v) => v.specimenId !== specimenId),
    placements: doc.placements.filter((pl) => !removedViewIds.has(pl.viewId)),
  });

  return {
    doc: nextDoc,
    removedDirRelPath: computeSpecimenRelDir(
      region.systemId,
      region.folderSlug,
      specimen.folderSlug,
    ),
  };
}
