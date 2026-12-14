import { describe, expect, it } from "vitest";
import {
  createEmptyAtlas,
  createPinWithPlacement,
  MAX_VIEWS_PER_SPECIMEN,
} from "../../annotation-schema/index";
import {
  addRegion,
  addSpecimen,
  addView,
  canReparent,
  moveRegion,
  moveSpecimen,
  moveView,
  removeRegion,
  removeSpecimen,
  removeView,
  renameRegion,
  renameSpecimen,
} from "../index";

describe("atlas-hierarchy", () => {
  it("enforces leaf systems and builds deterministic paths for Region -> Specimen -> View", () => {
    const empty = createEmptyAtlas("Atlas");

    expect(() =>
      addRegion(empty, { systemId: "sistema-nervoso", name: "Encéfalo" }),
    ).toThrow(/sistema folha/i);

    const r1 = addRegion(empty, {
      systemId: "sistema-nervoso-central",
      name: "Encéfalo",
    });
    expect(r1.dirRelPath).toBe("sistema-nervoso-central/encefalo");

    const s1 = addSpecimen(r1.doc, {
      regionId: r1.region.id,
      name: "Cérebro",
    });
    expect(s1.dirRelPath).toBe("sistema-nervoso-central/encefalo/cerebro");

    const v1 = addView(s1.doc, {
      specimenId: s1.specimen.id,
      viewTypeId: "vista-superior",
      imageFileName: "cerebro_sup.png",
      mimeType: "image/png",
    });
    expect(v1.targetRelPath).toBe(
      "sistema-nervoso-central/encefalo/cerebro/cerebro_sup.png",
    );
  });

  it("enforces 256 views limit per specimen and validates canReparent rules", () => {
    let doc = createEmptyAtlas("Atlas");
    const r = addRegion(doc, {
      systemId: "sistema-esqueletico",
      name: "Cabeça",
    });
    const s1 = addSpecimen(r.doc, { regionId: r.region.id, name: "Crânio" });
    const s2 = addSpecimen(s1.doc, {
      regionId: r.region.id,
      name: "Mandíbula",
    });
    doc = s2.doc;

    for (let i = 0; i < MAX_VIEWS_PER_SPECIMEN; i += 1) {
      doc = addView(doc, {
        specimenId: s1.specimen.id,
        viewTypeId: "vista-anterior",
        imageFileName: `img_${i}.png`,
        mimeType: "image/png",
      }).doc;
    }

    expect(() =>
      addView(doc, {
        specimenId: s1.specimen.id,
        viewTypeId: "vista-anterior",
        imageFileName: "overflow.png",
        mimeType: "image/png",
      }),
    ).toThrow(/256/);

    expect(
      canReparent(
        {
          kind: "staging-file",
          relativePath: "_pre-tratamento/a.png",
          fileName: "a.png",
          mimeType: "image/png",
        },
        { kind: "specimen", specimenId: s1.specimen.id },
        doc,
      ),
    ).toMatchObject({ valid: false });

    expect(
      canReparent(
        {
          kind: "staging-file",
          relativePath: "_pre-tratamento/a.png",
          fileName: "a.png",
          mimeType: "image/png",
        },
        { kind: "specimen", specimenId: s2.specimen.id },
        doc,
      ),
    ).toEqual({ valid: true, action: "promote-staging" });

    expect(
      canReparent(
        { kind: "region", regionId: r.region.id },
        { kind: "system", systemId: "sistema-nervoso" },
        doc,
      ),
    ).toMatchObject({ valid: false });

    // Dropping staging file or directory onto Region or Leaf System triggers guided creation
    expect(
      canReparent(
        {
          kind: "staging-file",
          relativePath: "_pre-tratamento/a.png",
          fileName: "a.png",
          mimeType: "image/png",
        },
        { kind: "region", regionId: r.region.id },
        doc,
      ),
    ).toEqual({ valid: true, action: "guide-create-from-staging" });

    expect(
      canReparent(
        {
          kind: "staging-directory",
          relativePath: "_pre-tratamento/lote",
          name: "lote",
          firstImagePath: "_pre-tratamento/lote/foto.png",
        },
        { kind: "system", systemId: "sistema-esqueletico" },
        doc,
      ),
    ).toEqual({ valid: true, action: "guide-create-from-staging" });

    expect(
      canReparent(
        {
          kind: "staging-directory",
          relativePath: "_pre-tratamento/lote",
          name: "lote",
          firstImagePath: "_pre-tratamento/lote/foto.png",
        },
        { kind: "system", systemId: "sistema-nervoso" },
        doc,
      ),
    ).toMatchObject({ valid: false });
  });

  it("recalculates view relativePath and preserves pins when moving View, Specimen, and Region", () => {
    const doc = createEmptyAtlas("Atlas");
    const r1 = addRegion(doc, {
      systemId: "sistema-esqueletico",
      name: "Cabeça",
    });
    const r2 = addRegion(r1.doc, {
      systemId: "sistema-esqueletico",
      name: "Tórax",
    });
    const s1 = addSpecimen(r2.doc, { regionId: r1.region.id, name: "Crânio" });
    const s2 = addSpecimen(s1.doc, { regionId: r2.region.id, name: "Esterno" });
    const v1 = addView(s2.doc, {
      specimenId: s1.specimen.id,
      viewTypeId: "vista-lateral",
      imageFileName: "foto.webp",
      mimeType: "image/webp",
    });
    const withPin = createPinWithPlacement(v1.doc, {
      viewId: v1.view.id,
      x: 15,
      y: 25,
      name: "Arco zigomático",
    });

    // Move view to s2 -> pins preserved
    const movedView = moveView(withPin.document, v1.view.id, s2.specimen.id);
    expect(movedView.movePlan.toRelPath).toBe(
      "sistema-esqueletico/torax/esterno/foto.webp",
    );
    expect(movedView.doc.placements).toHaveLength(1);

    // Move specimen s2 back to r1
    const movedSpec = moveSpecimen(movedView.doc, s2.specimen.id, r1.region.id);
    expect(movedSpec.movePlan.toRelPath).toBe(
      "sistema-esqueletico/cabeca/esterno",
    );
    expect(movedSpec.doc.views[0]?.relativePath).toBe(
      "sistema-esqueletico/cabeca/esterno/foto.webp",
    );

    // Move region r1 to articular system
    const movedReg = moveRegion(
      movedSpec.doc,
      r1.region.id,
      "sistema-articular",
    );
    expect(movedReg.movePlan.toRelPath).toBe("sistema-articular/cabeca");
    expect(movedReg.doc.views[0]?.relativePath).toBe(
      "sistema-articular/cabeca/esterno/foto.webp",
    );
    expect(movedReg.doc.pins).toHaveLength(1);

    // Removing the only view prunes orphan pin
    const cleaned = removeView(movedReg.doc, v1.view.id);
    expect(cleaned.doc.pins).toHaveLength(0);
  });

  it("renames and removes specimens and regions cleanly with cascading view/pin cleanup", () => {
    let doc = createEmptyAtlas("Atlas");
    const r = addRegion(doc, {
      systemId: "sistema-esqueletico",
      name: "Cabeça",
    });
    const s = addSpecimen(r.doc, { regionId: r.region.id, name: "Crânio" });
    const v = addView(s.doc, {
      specimenId: s.specimen.id,
      viewTypeId: "vista-anterior",
      imageFileName: "cranio.png",
      mimeType: "image/png",
    });
    doc = createPinWithPlacement(v.doc, {
      viewId: v.view.id,
      x: 10,
      y: 20,
      name: "Vômer",
    }).document;

    const renamedSpec = renameSpecimen(doc, s.specimen.id, "Neurocrânio");
    expect(renamedSpec.movePlan?.toRelPath).toBe(
      "sistema-esqueletico/cabeca/neurocranio",
    );
    expect(renamedSpec.doc.views[0]?.relativePath).toBe(
      "sistema-esqueletico/cabeca/neurocranio/cranio.png",
    );

    const renamedReg = renameRegion(
      renamedSpec.doc,
      r.region.id,
      "Segmento Cefálico",
    );
    expect(renamedReg.movePlan?.toRelPath).toBe(
      "sistema-esqueletico/segmento-cefalico",
    );

    const removedSpec = removeSpecimen(renamedReg.doc, s.specimen.id);
    expect(removedSpec.doc.specimens).toHaveLength(0);
    expect(removedSpec.doc.views).toHaveLength(0);
    expect(removedSpec.doc.pins).toHaveLength(0);

    const removedReg = removeRegion(renamedReg.doc, r.region.id);
    expect(removedReg.doc.regions).toHaveLength(0);
    expect(removedReg.doc.views).toHaveLength(0);
    expect(removedReg.doc.pins).toHaveLength(0);
  });
});
