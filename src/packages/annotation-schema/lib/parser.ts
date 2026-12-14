import { getViewTypeById, isLeafSystem } from "../../anatomy-vocabulary/index";
import {
  clampPercent,
  normalizeOptionalField,
  normalizeSynonyms,
} from "./pins";
import {
  type AtlasDocumentV2,
  MAX_VIEWS_PER_SPECIMEN,
  type PinDefinition,
  type PinPlacement,
  type RegionRecord,
  SCHEMA_VERSION,
  type SpecimenRecord,
  type ViewRecord,
} from "./types";

function asNonEmptyString(value: unknown, fieldLabel: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`Campo obrigatório inválido: ${fieldLabel}`);
  }
  return value.trim();
}

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`Registro inválido em ${label}.`);
  }
  return value as Record<string, unknown>;
}

export function parseAtlasDocument(rawJson: string): AtlasDocumentV2 {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error("Arquivo atlas.json inválido.");
  }

  const root = asRecord(parsed, "atlas.json");
  if (root.schemaVersion !== SCHEMA_VERSION) {
    throw new Error(
      `Versão de schema não suportada: ${String(root.schemaVersion ?? "desconhecida")}. Esperado: ${SCHEMA_VERSION}.`,
    );
  }

  const workspaceName =
    typeof root.workspaceName === "string" && root.workspaceName.trim()
      ? root.workspaceName.trim()
      : "atlas";
  const updatedAt =
    typeof root.updatedAt === "string" && root.updatedAt.trim()
      ? root.updatedAt.trim()
      : new Date().toISOString();

  if (
    !Array.isArray(root.regions) ||
    !Array.isArray(root.specimens) ||
    !Array.isArray(root.views) ||
    !Array.isArray(root.pins) ||
    !Array.isArray(root.placements)
  ) {
    throw new Error("Estrutura do atlas.json v2.0.0 incompleta.");
  }

  const regions: RegionRecord[] = root.regions.map((item, i) => {
    const rec = asRecord(item, `regions[${i}]`);
    const systemId = asNonEmptyString(rec.systemId, `regions[${i}].systemId`);
    if (!isLeafSystem(systemId)) {
      throw new Error(
        `Região aponta para sistema inválido ou agrupador: ${systemId}`,
      );
    }
    return {
      id: asNonEmptyString(rec.id, `regions[${i}].id`),
      systemId,
      name: asNonEmptyString(rec.name, `regions[${i}].name`),
      folderSlug: asNonEmptyString(rec.folderSlug, `regions[${i}].folderSlug`),
    };
  });
  const regionIds = new Set(regions.map((r) => r.id));

  const specimens: SpecimenRecord[] = root.specimens.map((item, i) => {
    const rec = asRecord(item, `specimens[${i}]`);
    const regionId = asNonEmptyString(rec.regionId, `specimens[${i}].regionId`);
    if (!regionIds.has(regionId)) {
      throw new Error(`Peça aponta para região inexistente: ${regionId}`);
    }
    return {
      id: asNonEmptyString(rec.id, `specimens[${i}].id`),
      regionId,
      name: asNonEmptyString(rec.name, `specimens[${i}].name`),
      folderSlug: asNonEmptyString(
        rec.folderSlug,
        `specimens[${i}].folderSlug`,
      ),
    };
  });
  const specimenIds = new Set(specimens.map((s) => s.id));

  const viewsCountBySpecimen = new Map<string, number>();
  const views: ViewRecord[] = root.views.map((item, i) => {
    const rec = asRecord(item, `views[${i}]`);
    const specimenId = asNonEmptyString(
      rec.specimenId,
      `views[${i}].specimenId`,
    );
    if (!specimenIds.has(specimenId)) {
      throw new Error(`Vista aponta para peça inexistente: ${specimenId}`);
    }
    const count = (viewsCountBySpecimen.get(specimenId) ?? 0) + 1;
    if (count > MAX_VIEWS_PER_SPECIMEN) {
      throw new Error(
        `Peça ${specimenId} excede o limite de ${MAX_VIEWS_PER_SPECIMEN} vistas.`,
      );
    }
    viewsCountBySpecimen.set(specimenId, count);

    const viewTypeId = asNonEmptyString(
      rec.viewTypeId,
      `views[${i}].viewTypeId`,
    );
    if (!getViewTypeById(viewTypeId)) {
      throw new Error(`Tipo de vista inválido no vocabulário: ${viewTypeId}`);
    }

    return {
      id: asNonEmptyString(rec.id, `views[${i}].id`),
      specimenId,
      viewTypeId,
      imageFileName: asNonEmptyString(
        rec.imageFileName,
        `views[${i}].imageFileName`,
      ),
      relativePath: asNonEmptyString(
        rec.relativePath,
        `views[${i}].relativePath`,
      ).replace(/\\/g, "/"),
      mimeType:
        typeof rec.mimeType === "string" && rec.mimeType.trim()
          ? rec.mimeType.trim()
          : "application/octet-stream",
      width:
        typeof rec.width === "number" &&
        Number.isFinite(rec.width) &&
        rec.width > 0
          ? Math.round(rec.width)
          : 0,
      height:
        typeof rec.height === "number" &&
        Number.isFinite(rec.height) &&
        rec.height > 0
          ? Math.round(rec.height)
          : 0,
    };
  });
  const viewIds = new Set(views.map((v) => v.id));

  const pins: PinDefinition[] = root.pins.map((item, i) => {
    const rec = asRecord(item, `pins[${i}]`);
    const description =
      typeof rec.description === "string"
        ? normalizeOptionalField(rec.description)
        : undefined;
    const etymology =
      typeof rec.etymology === "string"
        ? normalizeOptionalField(rec.etymology)
        : undefined;
    const synonyms = Array.isArray(rec.synonyms)
      ? normalizeSynonyms(
          rec.synonyms.filter((s): s is string => typeof s === "string"),
        )
      : [];

    return {
      id: asNonEmptyString(rec.id, `pins[${i}].id`),
      name: asNonEmptyString(rec.name, `pins[${i}].name`),
      ...(description ? { description } : {}),
      ...(etymology ? { etymology } : {}),
      synonyms,
    };
  });
  const pinIds = new Set(pins.map((p) => p.id));

  const seenViewPinPairs = new Set<string>();
  const placements: PinPlacement[] = root.placements.map((item, i) => {
    const rec = asRecord(item, `placements[${i}]`);
    const viewId = asNonEmptyString(rec.viewId, `placements[${i}].viewId`);
    const pinId = asNonEmptyString(rec.pinId, `placements[${i}].pinId`);
    if (!viewIds.has(viewId)) {
      throw new Error(`Placement aponta para vista inexistente: ${viewId}`);
    }
    if (!pinIds.has(pinId)) {
      throw new Error(`Placement aponta para pin inexistente: ${pinId}`);
    }
    const pairKey = `${viewId}::${pinId}`;
    if (seenViewPinPairs.has(pairKey)) {
      throw new Error(
        `Placement duplicado para o mesmo pin (${pinId}) na vista (${viewId}).`,
      );
    }
    seenViewPinPairs.add(pairKey);

    if (
      typeof rec.x !== "number" ||
      !Number.isFinite(rec.x) ||
      typeof rec.y !== "number" ||
      !Number.isFinite(rec.y)
    ) {
      throw new Error(`Coordenadas inválidas em placements[${i}].`);
    }

    return {
      id: asNonEmptyString(rec.id, `placements[${i}].id`),
      viewId,
      pinId,
      x: clampPercent(rec.x),
      y: clampPercent(rec.y),
    };
  });

  return {
    schemaVersion: SCHEMA_VERSION,
    workspaceName,
    updatedAt,
    regions,
    specimens,
    views,
    pins,
    placements,
  };
}
