import { describe, expect, it } from "vitest";
import {
  buildSearchableEntry,
  getChildSystems,
  getLeafSystems,
  getRootSystems,
  getSystemById,
  getSystemPathLabels,
  getViewTypeById,
  isLeafSystem,
  SYSTEM_VOCABULARY,
  searchIndexedEntries,
  searchSystems,
  searchViewTypes,
  VIEW_VOCABULARY,
} from "../index";

describe("anatomy-vocabulary", () => {
  it("exposes the closed 2-level body systems list and 43 views without visible parentheses", () => {
    expect(SYSTEM_VOCABULARY).toHaveLength(19);
    expect(VIEW_VOCABULARY).toHaveLength(43);

    expect(getRootSystems().length).toBe(13);
    expect(isLeafSystem("sistema-nervoso")).toBe(false);
    expect(isLeafSystem("sistema-nervoso-central")).toBe(true);
    expect(isLeafSystem("sistema-genital")).toBe(false);
    expect(isLeafSystem("sistema-genital-masculino")).toBe(true);
    expect(isLeafSystem("sistema-circulatorio")).toBe(false);
    expect(isLeafSystem("sistema-cardiovascular")).toBe(true);

    expect(getChildSystems("sistema-nervoso").map((s) => s.id)).toEqual([
      "sistema-nervoso-central",
      "sistema-nervoso-periferico",
    ]);
    expect(getLeafSystems().every((s) => s.isLeaf)).toBe(true);

    // Visible labels never include parenthesized synonyms
    expect(
      SYSTEM_VOCABULARY.every(
        (s) => !s.label.includes("(") && !s.displayLabel.includes("("),
      ),
    ).toBe(true);
    expect(
      VIEW_VOCABULARY.every(
        (v) => !v.label.includes("(") && !v.displayLabel.includes("("),
      ),
    ).toBe(true);

    expect(getSystemPathLabels("sistema-nervoso-central")).toEqual([
      "Sistema nervoso",
      "Sistema nervoso central",
    ]);
  });

  it("indexes parenthesized synonyms and returns canonical labels free of parentheses", () => {
    const genitalMatches = searchSystems("sistema reprodutor");
    expect(genitalMatches[0]?.id).toBe("sistema-genital");
    expect(genitalMatches[0]?.label).toBe("Sistema genital");
    expect(
      genitalMatches.some((s) => s.id === "sistema-genital-masculino"),
    ).toBe(true);

    const snc = searchSystems("SNC");
    expect(snc[0]?.id).toBe("sistema-nervoso-central");
    expect(snc[0]?.label).toBe("Sistema nervoso central");

    expect(searchSystems("linfoide")[0]?.label).toBe("Sistema imunológico");
    expect(searchSystems("sensorial")[0]?.label).toBe("Órgãos dos sentidos");

    expect(searchViewTypes("ventral")[0]?.label).toBe("Vista anterior");
    expect(searchViewTypes("interna")[0]?.label).toBe(
      "Vista intracraniana endocraniana",
    );
    expect(searchViewTypes("volar")[0]?.label).toBe("Vista palmar");
    expect(getViewTypeById("vista-posterolateral")?.label).toBe(
      "Vista posterolateral",
    );
  });

  it("supports unified searchable entry indexing for curator pin synonyms", () => {
    const pins = [
      {
        id: "p1",
        ...buildSearchableEntry("Osso zigomático", [
          "Malar",
          "Osso da bochecha",
        ]),
      },
      { id: "p2", ...buildSearchableEntry("Úmero", []) },
    ];
    expect(searchIndexedEntries(pins, "malar").map((p) => p.id)).toEqual([
      "p1",
    ]);
    expect(searchIndexedEntries(pins, "bochecha").map((p) => p.id)).toEqual([
      "p1",
    ]);
  });

  it("keeps controlled vocabularies frozen/immutable", () => {
    expect(Object.isFrozen(SYSTEM_VOCABULARY)).toBe(true);
    expect(Object.isFrozen(VIEW_VOCABULARY)).toBe(true);
    expect(getSystemById("sistema-esqueletico")?.isLeaf).toBe(true);
  });
});
