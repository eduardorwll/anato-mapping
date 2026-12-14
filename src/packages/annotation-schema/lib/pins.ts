import type {
  AtlasDocumentV2,
  CreatePinInput,
  PinDefinition,
  PinPlacement,
  RemovePlacementResult,
  UpdatePinInput,
} from "./types";

export function clampPercent(value: unknown): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return 0;
  return Number(Math.min(100, Math.max(0, num)).toFixed(2));
}

export function normalizeOptionalField(
  value: string | undefined,
): string | undefined {
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

export function normalizeSynonyms(
  values: ReadonlyArray<string> | undefined,
): string[] {
  if (!values) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of values) {
    const cleaned = raw.trim();
    const key = cleaned.toLowerCase();
    if (cleaned && !seen.has(key)) {
      seen.add(key);
      out.push(cleaned);
    }
  }
  return out;
}

function nextId(prefix: string, existingIds: Iterable<string>): string {
  const used = new Set(existingIds);
  let idx = 1;
  while (used.has(`${prefix}-${idx}`)) {
    idx += 1;
  }
  return `${prefix}-${idx}`;
}

export function createPinWithPlacement(
  doc: AtlasDocumentV2,
  input: CreatePinInput,
): {
  document: AtlasDocumentV2;
  pin: PinDefinition;
  placement: PinPlacement;
} {
  const name = input.name.trim();
  if (!name) {
    throw new Error("O nome do pin é obrigatório.");
  }
  if (!doc.views.some((v) => v.id === input.viewId)) {
    throw new Error(`Vista não encontrada: ${input.viewId}`);
  }

  const description = normalizeOptionalField(input.description);
  const etymology = normalizeOptionalField(input.etymology);

  const pin: PinDefinition = {
    id: nextId(
      "pin",
      doc.pins.map((p) => p.id),
    ),
    name,
    ...(description ? { description } : {}),
    ...(etymology ? { etymology } : {}),
    synonyms: normalizeSynonyms(input.synonyms),
  };

  const placement: PinPlacement = {
    id: nextId(
      "pl",
      doc.placements.map((pl) => pl.id),
    ),
    viewId: input.viewId,
    pinId: pin.id,
    x: clampPercent(input.x),
    y: clampPercent(input.y),
  };

  return {
    document: {
      ...doc,
      updatedAt: new Date().toISOString(),
      pins: [...doc.pins, pin],
      placements: [...doc.placements, placement],
    },
    pin,
    placement,
  };
}

export function addPlacementToView(
  doc: AtlasDocumentV2,
  input: { viewId: string; pinId: string; x: number; y: number },
): { document: AtlasDocumentV2; placement: PinPlacement } {
  if (!doc.views.some((v) => v.id === input.viewId)) {
    throw new Error(`Vista não encontrada: ${input.viewId}`);
  }
  if (!doc.pins.some((p) => p.id === input.pinId)) {
    throw new Error(`Pin não encontrado: ${input.pinId}`);
  }
  if (
    doc.placements.some(
      (pl) => pl.viewId === input.viewId && pl.pinId === input.pinId,
    )
  ) {
    throw new Error("Este pin já está marcado nesta vista.");
  }

  const placement: PinPlacement = {
    id: nextId(
      "pl",
      doc.placements.map((pl) => pl.id),
    ),
    viewId: input.viewId,
    pinId: input.pinId,
    x: clampPercent(input.x),
    y: clampPercent(input.y),
  };

  return {
    document: {
      ...doc,
      updatedAt: new Date().toISOString(),
      placements: [...doc.placements, placement],
    },
    placement,
  };
}

export function updatePinDefinition(
  doc: AtlasDocumentV2,
  pinId: string,
  patch: UpdatePinInput,
): AtlasDocumentV2 {
  const existing = doc.pins.find((p) => p.id === pinId);
  if (!existing) {
    throw new Error(`Pin não encontrado: ${pinId}`);
  }

  const nextName = patch.name !== undefined ? patch.name : existing.name;
  if (!nextName.trim()) {
    throw new Error("O nome do pin é obrigatório.");
  }

  const nextDescription =
    patch.description !== undefined
      ? patch.description.length > 0
        ? patch.description
        : undefined
      : existing.description;
  const nextEtymology =
    patch.etymology !== undefined
      ? patch.etymology.length > 0
        ? patch.etymology
        : undefined
      : existing.etymology;
  const nextSynonyms =
    patch.synonyms !== undefined
      ? normalizeSynonyms(patch.synonyms)
      : existing.synonyms;

  const updated: PinDefinition = {
    id: existing.id,
    name: nextName,
    ...(nextDescription ? { description: nextDescription } : {}),
    ...(nextEtymology ? { etymology: nextEtymology } : {}),
    synonyms: nextSynonyms,
  };

  return {
    ...doc,
    updatedAt: new Date().toISOString(),
    pins: doc.pins.map((p) => (p.id === pinId ? updated : p)),
  };
}

export function movePlacement(
  doc: AtlasDocumentV2,
  placementId: string,
  coords: { x: number; y: number },
): AtlasDocumentV2 {
  let found = false;
  const placements = doc.placements.map((pl) => {
    if (pl.id !== placementId) return pl;
    found = true;
    return {
      ...pl,
      x: clampPercent(coords.x),
      y: clampPercent(coords.y),
    };
  });

  if (!found) {
    throw new Error(`Marcação de pin não encontrada: ${placementId}`);
  }

  return {
    ...doc,
    updatedAt: new Date().toISOString(),
    placements,
  };
}

export function removePlacementFromView(
  doc: AtlasDocumentV2,
  placementId: string,
): RemovePlacementResult {
  const target = doc.placements.find((pl) => pl.id === placementId);
  if (!target) {
    throw new Error(`Marcação de pin não encontrada: ${placementId}`);
  }

  const remainingPlacements = doc.placements.filter(
    (pl) => pl.id !== placementId,
  );
  const remainingOccurrences = remainingPlacements.filter(
    (pl) => pl.pinId === target.pinId,
  ).length;

  return {
    document: {
      ...doc,
      updatedAt: new Date().toISOString(),
      placements: remainingPlacements,
    },
    removedPinId: target.pinId,
    remainingOccurrences,
  };
}

export function deletePinGlobally(
  doc: AtlasDocumentV2,
  pinId: string,
): AtlasDocumentV2 {
  return {
    ...doc,
    updatedAt: new Date().toISOString(),
    pins: doc.pins.filter((p) => p.id !== pinId),
    placements: doc.placements.filter((pl) => pl.pinId !== pinId),
  };
}
