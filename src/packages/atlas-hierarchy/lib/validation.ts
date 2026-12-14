import { getSystemById, isLeafSystem } from "../../anatomy-vocabulary/index";
import {
  type AtlasDocumentV2,
  MAX_VIEWS_PER_SPECIMEN,
} from "../../annotation-schema/index";
import type { DragSource, DropTarget, ReparentCheck } from "./types";

export function slugifyFolderName(name: string): string {
  return (
    name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "item"
  );
}

export function buildUniqueSlug(
  existingSlugs: Iterable<string>,
  name: string,
): string {
  const used = new Set(existingSlugs);
  const base = slugifyFolderName(name);
  if (!used.has(base)) return base;
  let suffix = 2;
  while (used.has(`${base}-${suffix}`)) {
    suffix += 1;
  }
  return `${base}-${suffix}`;
}

export function computeRegionRelDir(
  systemId: string,
  regionSlug: string,
): string {
  return `${systemId}/${regionSlug}`;
}

export function computeSpecimenRelDir(
  systemId: string,
  regionSlug: string,
  specimenSlug: string,
): string {
  return `${systemId}/${regionSlug}/${specimenSlug}`;
}

export function computeViewRelPath(
  systemId: string,
  regionSlug: string,
  specimenSlug: string,
  imageFileName: string,
): string {
  return `${systemId}/${regionSlug}/${specimenSlug}/${imageFileName}`;
}

function checkStagingDrop(
  source: Extract<DragSource, { kind: "staging-file" | "staging-directory" }>,
  target: DropTarget,
  doc: AtlasDocumentV2,
): ReparentCheck {
  if (source.kind === "staging-directory" && !source.firstImagePath) {
    return {
      valid: false,
      reason: "Esta pasta não contém imagens suportadas.",
    };
  }
  if (target.kind === "specimen") {
    const viewCount = doc.views.filter(
      (v) => v.specimenId === target.specimenId,
    ).length;
    if (viewCount >= MAX_VIEWS_PER_SPECIMEN) {
      return {
        valid: false,
        reason: `Esta peça já atingiu o limite de ${MAX_VIEWS_PER_SPECIMEN} vistas.`,
      };
    }
    return { valid: true, action: "promote-staging" };
  }
  if (target.kind === "region") {
    return { valid: true, action: "guide-create-from-staging" };
  }
  const sys = getSystemById(target.systemId);
  if (!sys || !isLeafSystem(sys.id)) {
    return {
      valid: false,
      reason: "Solte em um sistema folha, região ou peça.",
    };
  }
  return { valid: true, action: "guide-create-from-staging" };
}

function checkViewDrop(
  viewId: string,
  target: DropTarget,
  doc: AtlasDocumentV2,
): ReparentCheck {
  if (target.kind !== "specimen") {
    return {
      valid: false,
      reason: "Vistas só podem ser movidas para outra Peça.",
    };
  }
  const view = doc.views.find((v) => v.id === viewId);
  if (!view) return { valid: false, reason: "Vista de origem não encontrada." };
  if (view.specimenId === target.specimenId) {
    return { valid: false, reason: "A vista já pertence a esta peça." };
  }
  const targetViews = doc.views.filter(
    (v) => v.specimenId === target.specimenId,
  ).length;
  if (targetViews >= MAX_VIEWS_PER_SPECIMEN) {
    return {
      valid: false,
      reason: `Peça de destino atingiu o limite de ${MAX_VIEWS_PER_SPECIMEN} vistas.`,
    };
  }
  return { valid: true, action: "move-view" };
}

function checkSpecimenDrop(
  specimenId: string,
  target: DropTarget,
  doc: AtlasDocumentV2,
): ReparentCheck {
  if (target.kind !== "region") {
    return {
      valid: false,
      reason: "Peças só podem ser movidas para uma Região.",
    };
  }
  const specimen = doc.specimens.find((s) => s.id === specimenId);
  if (!specimen) {
    return { valid: false, reason: "Peça de origem não encontrada." };
  }
  if (specimen.regionId === target.regionId) {
    return { valid: false, reason: "A peça já pertence a esta região." };
  }
  return { valid: true, action: "move-specimen" };
}

function checkRegionDrop(
  regionId: string,
  target: DropTarget,
  doc: AtlasDocumentV2,
): ReparentCheck {
  if (target.kind !== "system") {
    return {
      valid: false,
      reason: "Regiões só podem ser movidas para um Sistema folha.",
    };
  }
  const sys = getSystemById(target.systemId);
  if (!sys || !isLeafSystem(sys.id)) {
    return {
      valid: false,
      reason: "Selecione um sistema folha (não agrupador) para mover a região.",
    };
  }
  const region = doc.regions.find((r) => r.id === regionId);
  if (!region) {
    return { valid: false, reason: "Região de origem não encontrada." };
  }
  if (region.systemId === target.systemId) {
    return { valid: false, reason: "A região já pertence a este sistema." };
  }
  return { valid: true, action: "move-region" };
}

export function canReparent(
  source: DragSource,
  target: DropTarget,
  doc: AtlasDocumentV2,
): ReparentCheck {
  switch (source.kind) {
    case "staging-file":
    case "staging-directory":
      return checkStagingDrop(source, target, doc);
    case "view":
      return checkViewDrop(source.viewId, target, doc);
    case "specimen":
      return checkSpecimenDrop(source.specimenId, target, doc);
    case "region":
      return checkRegionDrop(source.regionId, target, doc);
  }
}
