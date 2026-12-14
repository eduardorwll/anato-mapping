import { describe, expect, it } from "vitest";
import {
  createEmptyAtlas,
  createPinWithPlacement,
} from "../../annotation-schema/index";
import { addRegion, addSpecimen, addView } from "../../atlas-hierarchy/index";
import {
  isParentContextReady,
  openCreationFlow,
  openViewCreationForSpecimen,
  openViewCreationFromDrop,
  reconcileInspectorSelection,
  reduceCanvasInteraction,
  reduceCreationFlow,
  reduceDragMove,
  reduceInspectorSelection,
  reduceWorkspaceLifecycle,
} from "../index";

function seedAtlas() {
  const empty = createEmptyAtlas("Atlas");
  const r = addRegion(empty, {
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
  return {
    atlas: v.doc,
    regionId: r.region.id,
    specimenId: s.specimen.id,
    viewId: v.view.id,
  };
}

describe("atlas-state explicit FSMs", () => {
  it("drives WorkspaceLifecycleFSM and reconciles InspectorSelection after deletion", () => {
    const { atlas, viewId } = seedAtlas();
    const withPin = createPinWithPlacement(atlas, {
      viewId,
      x: 50,
      y: 50,
      name: "Nasal",
    });

    let ws = reduceWorkspaceLifecycle(
      { kind: "empty" },
      { type: "START_LOADING", targetLabel: "Atlas" },
    );
    expect(ws.kind).toBe("loading");

    ws = reduceWorkspaceLifecycle(ws, {
      type: "WORKSPACE_LOADED",
      workspaceRoot: "/atlas",
      atlas: withPin.document,
      staging: [],
    });
    expect(ws.kind).toBe("ready");

    ws = reduceWorkspaceLifecycle(ws, { type: "BEGIN_SAVE" });
    expect(ws.kind === "ready" && ws.dirtyState).toBe("saving");
    ws = reduceWorkspaceLifecycle(ws, {
      type: "SAVE_FAILED",
      errorMessage: "Disk full",
    });
    expect(ws.kind === "ready" && ws.dirtyState).toBe("error");

    const pinSel = {
      kind: "pin" as const,
      viewId,
      placementId: withPin.placement.id,
      pinId: withPin.pin.id,
    };
    expect(reconcileInspectorSelection(pinSel, withPin.document)).toEqual(
      pinSel,
    );
    expect(reconcileInspectorSelection(pinSel, atlas)).toEqual({
      kind: "view",
      viewId,
    });
  });

  it("drives CreationFlowFSM progressive parent resolution for missing Sistema/Região/Peça and drops", () => {
    const { atlas, regionId, specimenId } = seedAtlas();

    let flow = openCreationFlow("view", { kind: "none" }, atlas);
    expect(flow.kind).toBe("needs-parent-context");

    flow = reduceCreationFlow(flow, {
      type: "SET_SYSTEM",
      systemId: "sistema-esqueletico",
    });
    expect(
      flow.kind === "needs-parent-context" &&
        isParentContextReady("view", flow.context),
    ).toBe(false);

    flow = reduceCreationFlow(flow, { type: "SET_REGION", regionId });
    flow = reduceCreationFlow(flow, { type: "SET_SPECIMEN", specimenId });
    expect(
      flow.kind === "needs-parent-context" &&
        isParentContextReady("view", flow.context),
    ).toBe(true);

    flow = reduceCreationFlow(flow, { type: "CONTINUE_TO_DETAILS" });
    expect(flow.kind).toBe("filling-details");

    const direct = openViewCreationForSpecimen(
      specimenId,
      atlas,
      "_pre-tratamento/foto.png",
    );
    expect(direct.kind).toBe("filling-details");
    if (direct.kind === "filling-details") {
      expect(direct.selectedStagingPath).toBe("_pre-tratamento/foto.png");
    }

    const fromRegionDrop = openViewCreationFromDrop(
      { kind: "region", regionId },
      atlas,
      "_pre-tratamento/foto.png",
    );
    expect(fromRegionDrop.kind).toBe("needs-parent-context");
    if (fromRegionDrop.kind === "needs-parent-context") {
      expect(fromRegionDrop.context.regionId).toBe(regionId);
      expect(fromRegionDrop.preselectedStagingPath).toBe(
        "_pre-tratamento/foto.png",
      );
    }

    const fromSystemDrop = openViewCreationFromDrop(
      { kind: "system", systemId: "sistema-esqueletico" },
      atlas,
      "_pre-tratamento/foto.png",
    );
    expect(fromSystemDrop.kind).toBe("needs-parent-context");
    if (fromSystemDrop.kind === "needs-parent-context") {
      expect(fromSystemDrop.context.systemId).toBe("sistema-esqueletico");
    }
  });

  it("drives DragMoveFSM with canReparent validation", () => {
    const { atlas, regionId, specimenId } = seedAtlas();

    let drag = reduceDragMove(
      { kind: "idle" },
      {
        type: "DRAG_START",
        source: { kind: "specimen", specimenId },
      },
    );
    drag = reduceDragMove(drag, {
      type: "DRAG_OVER",
      target: { kind: "region", regionId },
      atlas,
    });
    expect(drag.kind === "hovering-target" && drag.check.valid).toBe(false);

    drag = reduceDragMove(drag, {
      type: "DROP",
      target: { kind: "region", regionId },
      atlas,
    });
    expect(drag.kind).toBe("idle");
  });

  it("drives CanvasInteractionFSM including pin action menu and reuse picker", () => {
    let canvas = reduceCanvasInteraction(
      { kind: "idle" },
      {
        type: "OPEN_PIN_ACTION_MENU",
        percent: { x: 40, y: 60 },
        anchorClient: { x: 200, y: 300 },
      },
    );
    expect(canvas.kind).toBe("picking-pin-action");

    canvas = reduceCanvasInteraction(canvas, { type: "OPEN_REUSE_PICKER" });
    if (canvas.kind === "picking-pin-action") {
      expect(canvas.panel).toBe("reuse-picker");
      expect(canvas.scope).toBe("specimen");
    }

    canvas = reduceCanvasInteraction(canvas, {
      type: "SET_REUSE_SCOPE",
      scope: "atlas",
    });
    canvas = reduceCanvasInteraction(canvas, {
      type: "SET_REUSE_QUERY",
      query: "malar",
    });
    if (canvas.kind === "picking-pin-action") {
      expect(canvas.scope).toBe("atlas");
      expect(canvas.query).toBe("malar");
    }

    canvas = reduceCanvasInteraction(canvas, { type: "CLOSE_PIN_ACTION_MENU" });
    expect(canvas.kind).toBe("idle");
  });

  it("covers DragMoveFSM, InspectorSelectionFSM, and WorkspaceLifecycleFSM branches", () => {
    const { atlas, regionId, specimenId, viewId } = seedAtlas();

    // Workspace error, save ok, staging refresh, close
    let ws = reduceWorkspaceLifecycle(
      { kind: "loading", targetLabel: "X" },
      { type: "LOAD_FAILED" },
    );
    expect(ws.kind).toBe("empty");

    ws = reduceWorkspaceLifecycle(ws, {
      type: "WORKSPACE_LOADED",
      workspaceRoot: "/atlas",
      atlas,
      staging: [],
    });
    ws = reduceWorkspaceLifecycle(ws, { type: "BEGIN_SAVE" });
    ws = reduceWorkspaceLifecycle(ws, { type: "SAVE_SUCCEEDED" });
    expect(ws.kind === "ready" && ws.dirtyState).toBe("clean");
    ws = reduceWorkspaceLifecycle(ws, { type: "UPDATE_STAGING", staging: [] });
    ws = reduceWorkspaceLifecycle(ws, { type: "CLOSE_WORKSPACE" });
    expect(ws.kind).toBe("empty");

    // InspectorSelectionFSM transitions
    let sel = reduceInspectorSelection(
      { kind: "none" },
      { type: "SELECT_SYSTEM", systemId: "sistema-esqueletico" },
    );
    expect(sel.kind).toBe("system");
    sel = reduceInspectorSelection(sel, { type: "SELECT_REGION", regionId });
    expect(sel.kind).toBe("region");
    sel = reduceInspectorSelection(sel, {
      type: "SELECT_SPECIMEN",
      specimenId,
    });
    expect(sel.kind).toBe("specimen");
    sel = reduceInspectorSelection(sel, { type: "SELECT_VIEW", viewId });
    expect(sel.kind).toBe("view");
    sel = reduceInspectorSelection(sel, { type: "CLEAR" });
    expect(sel.kind).toBe("none");

    // DragMoveFSM transitions
    let drag = reduceDragMove(
      { kind: "idle" },
      {
        type: "DRAG_START",
        source: { kind: "specimen", specimenId },
      },
    );
    expect(drag.kind).toBe("dragging");
    drag = reduceDragMove(drag, {
      type: "DRAG_OVER",
      target: { kind: "region", regionId },
      atlas,
    });
    expect(drag.kind).toBe("hovering-target");
    drag = reduceDragMove(drag, { type: "DRAG_LEAVE" });
    expect(drag.kind).toBe("dragging");
    drag = reduceDragMove(drag, { type: "CANCEL" });
    expect(drag.kind).toBe("idle");
  });
});
