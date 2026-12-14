import { getViewTypeById } from "../../anatomy-vocabulary/index";
import {
  type AtlasDocumentV2,
  MAX_VIEWS_PER_SPECIMEN,
  type ViewRecord,
} from "../../annotation-schema/index";
import { nextRecordId, pruneOrphanPins } from "./id-utils";
import type { FilesystemMovePlan } from "./types";
import { canReparent, computeViewRelPath } from "./validation";

export function addView(
  doc: AtlasDocumentV2,
  input: {
    specimenId: string;
    viewTypeId: string;
    imageFileName: string;
    mimeType: string;
    width?: number;
    height?: number;
    finalRelPathOverride?: string;
  },
): { doc: AtlasDocumentV2; view: ViewRecord; targetRelPath: string } {
  const specimen = doc.specimens.find((s) => s.id === input.specimenId);
  if (!specimen) throw new Error(`Peça não encontrada: ${input.specimenId}`);
  const region = doc.regions.find((r) => r.id === specimen.regionId);
  if (!region) throw new Error(`Região não encontrada: ${specimen.regionId}`);

  const existingViews = doc.views.filter((v) => v.specimenId === specimen.id);
  if (existingViews.length >= MAX_VIEWS_PER_SPECIMEN) {
    throw new Error(
      `Uma peça pode conter no máximo ${MAX_VIEWS_PER_SPECIMEN} vistas.`,
    );
  }

  if (!getViewTypeById(input.viewTypeId)) {
    throw new Error(`Tipo de vista inválido: ${input.viewTypeId}`);
  }

  const cleanFileName = input.imageFileName.trim();
  if (!cleanFileName) throw new Error("Nome do arquivo de imagem inválido.");

  const targetRelPath =
    input.finalRelPathOverride?.replace(/\\/g, "/") ??
    computeViewRelPath(
      region.systemId,
      region.folderSlug,
      specimen.folderSlug,
      cleanFileName,
    );

  const finalImageName = targetRelPath.split("/").pop() ?? cleanFileName;

  const view: ViewRecord = {
    id: nextRecordId(
      "view",
      doc.views.map((v) => v.id),
    ),
    specimenId: specimen.id,
    viewTypeId: input.viewTypeId,
    imageFileName: finalImageName,
    relativePath: targetRelPath,
    mimeType: input.mimeType,
    width: Math.max(0, Math.round(input.width ?? 0)),
    height: Math.max(0, Math.round(input.height ?? 0)),
  };

  return {
    doc: {
      ...doc,
      updatedAt: new Date().toISOString(),
      views: [...doc.views, view],
    },
    view,
    targetRelPath,
  };
}

export function updateViewType(
  doc: AtlasDocumentV2,
  viewId: string,
  viewTypeId: string,
): AtlasDocumentV2 {
  if (!getViewTypeById(viewTypeId)) {
    throw new Error(`Tipo de vista inválido: ${viewTypeId}`);
  }
  return {
    ...doc,
    updatedAt: new Date().toISOString(),
    views: doc.views.map((v) => (v.id === viewId ? { ...v, viewTypeId } : v)),
  };
}

export function updateViewImageSize(
  doc: AtlasDocumentV2,
  viewId: string,
  width: number,
  height: number,
): AtlasDocumentV2 {
  const nextW = Math.max(0, Math.round(width));
  const nextH = Math.max(0, Math.round(height));
  const target = doc.views.find((v) => v.id === viewId);
  if (!target || (target.width === nextW && target.height === nextH)) {
    return doc;
  }
  return {
    ...doc,
    views: doc.views.map((v) =>
      v.id === viewId ? { ...v, width: nextW, height: nextH } : v,
    ),
  };
}

export function moveView(
  doc: AtlasDocumentV2,
  viewId: string,
  targetSpecimenId: string,
  finalRelPathOverride?: string,
): { doc: AtlasDocumentV2; movePlan: FilesystemMovePlan } {
  const check = canReparent(
    { kind: "view", viewId },
    { kind: "specimen", specimenId: targetSpecimenId },
    doc,
  );
  if (!check.valid) throw new Error(check.reason);

  const view = doc.views.find((v) => v.id === viewId);
  const targetSpecimen = doc.specimens.find((s) => s.id === targetSpecimenId);
  const targetRegion = targetSpecimen
    ? doc.regions.find((r) => r.id === targetSpecimen.regionId)
    : undefined;
  if (!view || !targetSpecimen || !targetRegion) {
    throw new Error("Vista ou peça de destino não encontrada.");
  }

  const toRelPath =
    finalRelPathOverride?.replace(/\\/g, "/") ??
    computeViewRelPath(
      targetRegion.systemId,
      targetRegion.folderSlug,
      targetSpecimen.folderSlug,
      view.imageFileName,
    );
  const nextFileName = toRelPath.split("/").pop() ?? view.imageFileName;

  const nextDoc: AtlasDocumentV2 = {
    ...doc,
    updatedAt: new Date().toISOString(),
    views: doc.views.map((v) =>
      v.id === viewId
        ? {
            ...v,
            specimenId: targetSpecimenId,
            imageFileName: nextFileName,
            relativePath: toRelPath,
          }
        : v,
    ),
  };

  return {
    doc: nextDoc,
    movePlan: {
      fromRelPath: view.relativePath,
      toRelPath,
      isDirectory: false,
    },
  };
}

export function removeView(
  doc: AtlasDocumentV2,
  viewId: string,
): { doc: AtlasDocumentV2; removedFileRelPath: string } {
  const view = doc.views.find((v) => v.id === viewId);
  if (!view) throw new Error(`Vista não encontrada: ${viewId}`);

  const nextDoc = pruneOrphanPins({
    ...doc,
    updatedAt: new Date().toISOString(),
    views: doc.views.filter((v) => v.id !== viewId),
    placements: doc.placements.filter((pl) => pl.viewId !== viewId),
  });

  return {
    doc: nextDoc,
    removedFileRelPath: view.relativePath,
  };
}
