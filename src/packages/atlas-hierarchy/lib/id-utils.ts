import type { AtlasDocumentV2 } from "../../annotation-schema/index";

export function nextRecordId(
  prefix: string,
  usedIds: Iterable<string>,
): string {
  const used = new Set(usedIds);
  let i = 1;
  while (used.has(`${prefix}-${i}`)) {
    i += 1;
  }
  return `${prefix}-${i}`;
}

export function pruneOrphanPins(doc: AtlasDocumentV2): AtlasDocumentV2 {
  const usedPinIds = new Set(doc.placements.map((pl) => pl.pinId));
  return {
    ...doc,
    pins: doc.pins.filter((p) => usedPinIds.has(p.id)),
  };
}
