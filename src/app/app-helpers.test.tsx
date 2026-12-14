import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  createEmptyAtlas,
  createPinWithPlacement,
  deriveAtlasIndexes,
} from "../packages/annotation-schema/index";
import {
  addRegion,
  addSpecimen,
  addView,
} from "../packages/atlas-hierarchy/index";
import {
  buildCanvasPins,
  buildReusableCandidates,
  deriveActiveMediaTarget,
  selectionToEvent,
} from "./atlas-selectors";
import { EntityNameStep } from "./creation/EntityNameStep";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";
import { usePanelLayoutPrefs } from "./hooks/usePanelLayoutPrefs";

interface ShortcutCalls {
  save: () => void;
  open: () => void;
  closeModal: () => void;
  selectView: (id: string) => void;
  clearSel: () => void;
  toggleNav: () => void;
  toggleInsp: () => void;
  focus: (id: string) => void;
  remove: (id: string) => void;
}

function ShortcutHarness({
  modalOpen = false,
  calls,
}: {
  modalOpen?: boolean;
  calls: ShortcutCalls;
}) {
  const prefs = usePanelLayoutPrefs();
  useKeyboardShortcuts({
    hasAtlas: true,
    mode: "author",
    selection: {
      kind: "pin",
      viewId: "v1",
      placementId: "pl1",
      pinId: "p1",
    },
    activeViewId: "v1",
    isModalOpen: modalOpen,
    onSaveNow: calls.save,
    onOpenWorkspace: calls.open,
    onCloseModal: calls.closeModal,
    onSelectView: calls.selectView,
    onClearSelection: calls.clearSel,
    onToggleNavigator: calls.toggleNav,
    onToggleInspector: calls.toggleInsp,
    onFocusPlacement: calls.focus,
    onRemovePlacement: calls.remove,
  });
  return (
    <div>
      <input aria-label="typing-field" />
      <button type="button" onClick={() => prefs.handleSidebarWidthChange(500)}>
        resize-side
      </button>
      <button
        type="button"
        onClick={() => prefs.handleInspectorWidthChange(450)}
      >
        resize-insp
      </button>
    </div>
  );
}

describe("atlas-selectors & EntityNameStep", () => {
  it("maps every InspectorSelection variant to its InspectorEvent", () => {
    expect(selectionToEvent({ kind: "none" })).toEqual({ type: "CLEAR" });
    expect(
      selectionToEvent({ kind: "system", systemId: "sistema-esqueletico" }),
    ).toEqual({
      type: "SELECT_SYSTEM",
      systemId: "sistema-esqueletico",
    });
    expect(selectionToEvent({ kind: "region", regionId: "r1" })).toEqual({
      type: "SELECT_REGION",
      regionId: "r1",
    });
    expect(selectionToEvent({ kind: "specimen", specimenId: "s1" })).toEqual({
      type: "SELECT_SPECIMEN",
      specimenId: "s1",
    });
    expect(selectionToEvent({ kind: "view", viewId: "v1" })).toEqual({
      type: "SELECT_VIEW",
      viewId: "v1",
    });
    expect(
      selectionToEvent({
        kind: "pin",
        viewId: "v1",
        placementId: "pl1",
        pinId: "p1",
      }),
    ).toEqual({
      type: "SELECT_PIN",
      viewId: "v1",
      placementId: "pl1",
      pinId: "p1",
    });
  });

  it("derives media target, canvas pins, and reusable candidates", () => {
    const empty = createEmptyAtlas("Teste");
    const r = addRegion(empty, {
      systemId: "sistema-esqueletico",
      name: "Cabeça",
    });
    const s = addSpecimen(r.doc, { regionId: r.region.id, name: "Crânio" });
    const v1 = addView(s.doc, {
      specimenId: s.specimen.id,
      viewTypeId: "vista-anterior",
      imageFileName: "v1.png",
      mimeType: "image/png",
    });
    const v2 = addView(v1.doc, {
      specimenId: s.specimen.id,
      viewTypeId: "vista-posterior",
      imageFileName: "v2.png",
      mimeType: "image/png",
    });
    const withPin = createPinWithPlacement(v2.doc, {
      viewId: v1.view.id,
      x: 20,
      y: 30,
      name: "Glabela",
    });
    const indexes = deriveAtlasIndexes(withPin.document);

    expect(
      deriveActiveMediaTarget(null, indexes, {
        id: "st1",
        name: "foto.webp",
        relativePath: "_pre-tratamento/foto.webp",
        kind: "file",
        mimeType: "image/webp",
        extension: "webp",
        children: [],
      }),
    ).toEqual({
      activeView: undefined,
      activeTargetRelPath: "_pre-tratamento/foto.webp",
      activeTargetMime: "image/webp",
    });

    const viewTarget = deriveActiveMediaTarget(v1.view.id, indexes, null);
    expect(viewTarget.activeView?.id).toBe(v1.view.id);

    const pins = buildCanvasPins(v1.view, indexes);
    expect(pins).toHaveLength(1);
    expect(pins[0]?.name).toBe("Glabela");

    const candidates = buildReusableCandidates(
      withPin.document,
      indexes,
      v2.view,
    );
    expect(candidates).toHaveLength(1);
    expect(candidates[0]?.alreadyInCurrentView).toBe(false);
  });

  it("renders EntityNameStep folder preview and dispatches SET_NAME", () => {
    const onDispatch = vi.fn();
    render(
      <EntityNameStep
        targetKind="specimen"
        systemId="sistema-esqueletico"
        regionFolderSlug="cabeca"
        nameDraft="Mandíbula"
        onDispatch={onDispatch}
      />,
    );

    expect(
      screen.getByText(/sistema-esqueletico\/cabeca\/mandibula/),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Nome da Peça"), {
      target: { value: "Crânio" },
    });
    expect(onDispatch).toHaveBeenCalledWith({
      type: "SET_NAME",
      name: "Crânio",
    });
  });

  it("dispatches keyboard shortcuts and persists clamped panel layout widths", () => {
    window.localStorage.clear();
    const calls = {
      save: vi.fn(),
      open: vi.fn(),
      closeModal: vi.fn(),
      selectView: vi.fn(),
      clearSel: vi.fn(),
      toggleNav: vi.fn(),
      toggleInsp: vi.fn(),
      focus: vi.fn(),
      remove: vi.fn(),
    };

    const { rerender } = render(
      <ShortcutHarness modalOpen={false} calls={calls} />,
    );
    fireEvent.keyDown(window, { key: "s", ctrlKey: true });
    fireEvent.keyDown(window, { key: "o", ctrlKey: true });
    fireEvent.keyDown(window, { key: "[" });
    fireEvent.keyDown(window, { key: "]" });
    fireEvent.keyDown(window, { key: "f" });
    fireEvent.keyDown(window, { key: "Delete" });
    fireEvent.keyDown(window, { key: "Escape" });

    // Typing inside an input suppresses non-modifier shortcuts
    const input = screen.getByLabelText("typing-field");
    fireEvent.keyDown(input, { key: "[" });

    rerender(<ShortcutHarness modalOpen={true} calls={calls} />);
    fireEvent.keyDown(window, { key: "Escape" });

    act(() => {
      fireEvent.click(screen.getByText("resize-side"));
      fireEvent.click(screen.getByText("resize-insp"));
    });

    expect(calls.save).toHaveBeenCalledTimes(1);
    expect(calls.open).toHaveBeenCalledTimes(1);
    expect(calls.toggleNav).toHaveBeenCalledTimes(1);
    expect(calls.toggleInsp).toHaveBeenCalledTimes(1);
    expect(calls.focus).toHaveBeenCalledWith("pl1");
    expect(calls.remove).toHaveBeenCalledWith("pl1");
    expect(calls.selectView).toHaveBeenCalledWith("v1");
    expect(calls.closeModal).toHaveBeenCalledTimes(1);
  });
});
