import {
  buildSearchableEntry,
  matchesIndexedQuery,
  searchIndexedEntries,
} from "../../anatomy-vocabulary/index";
import type {
  AtlasDerivedIndexes,
  AtlasDocumentV2,
  PinDefinition,
  PinPlacement,
  RegionRecord,
  SpecimenRecord,
  ViewRecord,
} from "./types";

function pushGrouped<K, V>(map: Map<K, V[]>, key: K, value: V): void {
  const list = map.get(key);
  if (list) {
    list.push(value);
  } else {
    map.set(key, [value]);
  }
}

/**
 * Rebuilds all derived lookup maps from the normalized `AtlasDocumentV2` source of truth.
 */
export function deriveAtlasIndexes(doc: AtlasDocumentV2): AtlasDerivedIndexes {
  const regionsById = new Map<string, RegionRecord>();
  const regionsBySystemId = new Map<string, RegionRecord[]>();
  for (const r of doc.regions) {
    regionsById.set(r.id, r);
    pushGrouped(regionsBySystemId, r.systemId, r);
  }

  const specimensById = new Map<string, SpecimenRecord>();
  const specimensByRegionId = new Map<string, SpecimenRecord[]>();
  for (const s of doc.specimens) {
    specimensById.set(s.id, s);
    pushGrouped(specimensByRegionId, s.regionId, s);
  }

  const viewsById = new Map<string, ViewRecord>();
  const viewsBySpecimenId = new Map<string, ViewRecord[]>();
  for (const v of doc.views) {
    viewsById.set(v.id, v);
    pushGrouped(viewsBySpecimenId, v.specimenId, v);
  }

  const pinsById = new Map<string, PinDefinition>();
  for (const p of doc.pins) {
    pinsById.set(p.id, p);
  }

  const placementsById = new Map<string, PinPlacement>();
  const placementsByViewId = new Map<string, PinPlacement[]>();
  const placementsByPinId = new Map<string, PinPlacement[]>();
  const viewsByPinId = new Map<string, ViewRecord[]>();

  for (const pl of doc.placements) {
    placementsById.set(pl.id, pl);
    pushGrouped(placementsByViewId, pl.viewId, pl);
    pushGrouped(placementsByPinId, pl.pinId, pl);

    const view = viewsById.get(pl.viewId);
    if (view) {
      const existing = viewsByPinId.get(pl.pinId);
      if (!existing?.some((v) => v.id === view.id)) {
        pushGrouped(viewsByPinId, pl.pinId, view);
      }
    }
  }

  return {
    regionsById,
    regionsBySystemId,
    specimensById,
    specimensByRegionId,
    viewsById,
    viewsBySpecimenId,
    pinsById,
    placementsById,
    placementsByViewId,
    placementsByPinId,
    viewsByPinId,
  };
}

export function isPinPlacedInView(
  doc: AtlasDocumentV2,
  viewId: string,
  pinId: string,
): boolean {
  return doc.placements.some(
    (pl) => pl.viewId === viewId && pl.pinId === pinId,
  );
}

export function getSpecimenIdsForPin(
  doc: AtlasDocumentV2,
  pinId: string,
  indexes?: AtlasDerivedIndexes,
): string[] {
  const idx = indexes ?? deriveAtlasIndexes(doc);
  const views = idx.viewsByPinId.get(pinId) ?? [];
  const specimenIds = new Set<string>();
  for (const v of views) {
    specimenIds.add(v.specimenId);
  }
  return Array.from(specimenIds);
}

export function getSpecimenPinIds(
  doc: AtlasDocumentV2,
  specimenId: string,
  indexes?: AtlasDerivedIndexes,
): Set<string> {
  const idx = indexes ?? deriveAtlasIndexes(doc);
  const views = idx.viewsBySpecimenId.get(specimenId) ?? [];
  const pinIds = new Set<string>();
  for (const view of views) {
    const placements = idx.placementsByViewId.get(view.id) ?? [];
    for (const pl of placements) {
      pinIds.add(pl.pinId);
    }
  }
  return pinIds;
}

export type PinSearchScope =
  { kind: "specimen"; specimenId: string } | { kind: "atlas" };

/** Uses the exact same vocabulary indexer architecture for Pin names & synonyms. */
export function matchesPinQuery(pin: PinDefinition, query: string): boolean {
  const searchable = buildSearchableEntry(pin.name, pin.synonyms);
  return matchesIndexedQuery(searchable, query);
}

/** Filters and ranks pins by relevance across canonical Name and Synonyms. */
export function searchPins(
  doc: AtlasDocumentV2,
  query: string,
  scope: PinSearchScope,
  indexes?: AtlasDerivedIndexes,
): PinDefinition[] {
  const idx = indexes ?? deriveAtlasIndexes(doc);
  const allowedIds =
    scope.kind === "specimen"
      ? getSpecimenPinIds(doc, scope.specimenId, idx)
      : null;

  const indexed = doc.pins
    .filter((pin) => !allowedIds || allowedIds.has(pin.id))
    .map((pin) => ({
      pin,
      ...buildSearchableEntry(pin.name, pin.synonyms),
    }));

  return searchIndexedEntries(indexed, query).map((item) => item.pin);
}
