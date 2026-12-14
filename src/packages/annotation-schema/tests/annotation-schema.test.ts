import { describe, expect, it } from "vitest";
import {
  deriveJsonFileName,
  extractBaseName,
  getFormatBadge,
  getImageExtension,
  getMimeTypeForFile,
  isSupportedImageFile,
} from "../formats";
import {
  addPlacementToView,
  buildSiteManifest,
  createEmptyAtlas,
  createPinWithPlacement,
  deletePinGlobally,
  deriveAtlasIndexes,
  movePlacement,
  parseAtlasDocument,
  removePlacementFromView,
  SCHEMA_VERSION,
  searchPins,
  serializeAtlasDocument,
  updatePinDefinition,
} from "../index";

function seedAtlasWithTwoViews() {
  const base = createEmptyAtlas("Atlas UFPel");
  return {
    ...base,
    regions: [
      {
        id: "reg-1",
        systemId: "sistema-esqueletico",
        name: "Cabeça",
        folderSlug: "cabeca",
      },
    ],
    specimens: [
      {
        id: "spec-1",
        regionId: "reg-1",
        name: "Crânio",
        folderSlug: "cranio",
      },
    ],
    views: [
      {
        id: "view-1",
        specimenId: "spec-1",
        viewTypeId: "vista-anterior",
        imageFileName: "cranio_ant.webp",
        relativePath: "sistema-esqueletico/cabeca/cranio/cranio_ant.webp",
        mimeType: "image/webp",
        width: 1200,
        height: 900,
      },
      {
        id: "view-2",
        specimenId: "spec-1",
        viewTypeId: "vista-lateral",
        imageFileName: "cranio_lat.png",
        relativePath: "sistema-esqueletico/cabeca/cranio/cranio_lat.png",
        mimeType: "image/png",
        width: 1200,
        height: 900,
      },
    ],
  };
}

describe("annotation-schema v2.0.0", () => {
  it("enforces required pin name and supports optional description, etymology and synonyms", () => {
    const atlas = seedAtlasWithTwoViews();
    expect(() =>
      createPinWithPlacement(atlas, {
        viewId: "view-1",
        x: 50,
        y: 50,
        name: "   ",
      }),
    ).toThrow(/obrigatório/i);

    const created = createPinWithPlacement(atlas, {
      viewId: "view-1",
      x: 42.346,
      y: 120,
      name: "  Osso zigomático  ",
      description: "Forma a proeminência lateral da face.",
      etymology: "Do grego zygoma.",
      synonyms: ["Malar", "malar", "Osso da bochecha"],
    });

    expect(created.pin.name).toBe("Osso zigomático");
    expect(created.pin.synonyms).toEqual(["Malar", "Osso da bochecha"]);
    expect(created.placement.x).toBe(42.35);
    expect(created.placement.y).toBe(100);

    expect(isSupportedImageFile("cranio.webp")).toBe(true);
    expect(isSupportedImageFile("vetor.svg")).toBe(false);
    expect(getImageExtension("foto.JPEG")).toBe("jpeg");
    expect(getMimeTypeForFile("foto.avif")).toBe("image/avif");
    expect(getFormatBadge("foto.png")).toBe("PNG");
    expect(extractBaseName("dir/foto.png")).toBe("foto.png");
    expect(deriveJsonFileName("Osso: Zigomático*\u0007")).toBe(
      "Osso_ Zigomático__.json",
    );
  });

  it("supports pin reuse across views while forbidding duplicate pin in the same view", () => {
    const atlas = seedAtlasWithTwoViews();
    const step1 = createPinWithPlacement(atlas, {
      viewId: "view-1",
      x: 20,
      y: 30,
      name: "Processo mastoide",
      synonyms: ["Mastoide"],
    });

    // Reject duplicate in view-1
    expect(() =>
      addPlacementToView(step1.document, {
        viewId: "view-1",
        pinId: step1.pin.id,
        x: 25,
        y: 35,
      }),
    ).toThrow(/já está marcado/i);

    // Reuse in view-2
    const step2 = addPlacementToView(step1.document, {
      viewId: "view-2",
      pinId: step1.pin.id,
      x: 60,
      y: 70,
    });

    const indexes = deriveAtlasIndexes(step2.document);
    expect(indexes.viewsByPinId.get(step1.pin.id)?.map((v) => v.id)).toEqual([
      "view-1",
      "view-2",
    ]);

    // Update definition propagates everywhere; moving placement updates coords
    const updatedDef = updatePinDefinition(step2.document, step1.pin.id, {
      etymology: "Do grego mastoeides (semelhante a mama).",
    });
    const moved = movePlacement(updatedDef, step2.placement.id, {
      x: 61.25,
      y: 72.5,
    });

    // Search by synonym within specimen scope
    expect(
      searchPins(moved, "mastoide", { kind: "specimen", specimenId: "spec-1" }),
    ).toHaveLength(1);

    // Round-trip serialization
    const json = serializeAtlasDocument(moved);
    expect(json.endsWith("\n")).toBe(true);
    expect(json).not.toContain("\r\n");
    const parsed = parseAtlasDocument(json);
    expect(parsed.schemaVersion).toBe(SCHEMA_VERSION);
    expect(parsed.pins[0]?.etymology).toContain("mastoeides");
    expect(parsed.placements[1]?.x).toBe(61.25);

    // Partial removal leaves remaining occurrence intact; global delete removes all
    const partial = removePlacementFromView(parsed, step2.placement.id);
    expect(partial.remainingOccurrences).toBe(1);
    expect(partial.document.pins).toHaveLength(1);

    const globalDel = deletePinGlobally(partial.document, step1.pin.id);
    expect(globalDel.pins).toHaveLength(0);
    expect(globalDel.placements).toHaveLength(0);
  });

  it("rejects legacy v1 documents cleanly", () => {
    expect(() =>
      parseAtlasDocument(JSON.stringify({ schemaVersion: "1.0.0", pins: [] })),
    ).toThrow(/2\.0\.0/);
  });

  it("validates supported image formats and builds site-manifest.json for web export", () => {
    expect(isSupportedImageFile("cranio.avif")).toBe(true);
    expect(isSupportedImageFile("notas.txt")).toBe(false);
    expect(isSupportedImageFile("diagrama.svg")).toBe(false);
    expect(getFormatBadge("foto.jpeg")).toBe("JPG");

    const atlas = seedAtlasWithTwoViews();
    const withPin = createPinWithPlacement(atlas, {
      viewId: "view-1",
      x: 15,
      y: 25,
      name: "Osso zigomático",
      synonyms: ["Malar"],
    });
    const manifest = buildSiteManifest(withPin.document);
    expect(manifest.schemaVersion).toBe(SCHEMA_VERSION);
    expect(manifest.systems[0]?.label).toBe("Sistema esquelético");
    expect(
      manifest.systems[0]?.regions[0]?.specimens[0]?.views[0]?.assetPath,
    ).toBe("assets/sistema-esqueletico/cabeca/cranio/cranio_ant.webp");
    expect(
      manifest.systems[0]?.regions[0]?.specimens[0]?.views[0]?.viewLabel,
    ).toBe("Vista anterior");
    expect(manifest.pins[0]?.searchTokens).toContain("malar");
    expect(manifest.pins[0]?.viewIds).toEqual(["view-1"]);
  });
});
