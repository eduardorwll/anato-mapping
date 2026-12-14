import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  AtlasCanvas,
  type CanvasPinItem,
  type ReusablePinCandidate,
} from "../index";

describe("atlas-canvas v2", () => {
  it("opens contextual menu on image click with Novo pin (required name) and Reutilizar pin existente", async () => {
    const user = userEvent.setup();
    const onCreateNewPin = vi.fn();
    const onReuseExistingPin = vi.fn();

    const candidates: ReusablePinCandidate[] = [
      {
        pinId: "pin-1",
        name: "Arco zigomático",
        synonyms: ["Zigoma"],
        specimenIds: ["spec-1"],
        viewCount: 1,
        alreadyInCurrentView: false,
      },
      {
        pinId: "pin-2",
        name: "Côndilo occipital",
        synonyms: [],
        specimenIds: ["spec-2"],
        viewCount: 1,
        alreadyInCurrentView: true,
      },
    ];

    render(
      <AtlasCanvas
        imageUrl="blob:specimen"
        imageAlt="cranio.png"
        pins={[]}
        visiblePlacementIds={new Set()}
        reusableCandidates={candidates}
        currentSpecimenId="spec-1"
        mode="author"
        selectedPlacementId={null}
        focusRequest={null}
        onSelectPlacement={vi.fn()}
        onCreateNewPin={onCreateNewPin}
        onReuseExistingPin={onReuseExistingPin}
      />,
    );

    const img = screen.getByAltText("cranio.png");
    vi.spyOn(img, "getBoundingClientRect").mockReturnValue({
      left: 100,
      top: 50,
      width: 1000,
      height: 500,
      right: 1100,
      bottom: 550,
      x: 100,
      y: 50,
      toJSON: () => ({}),
    });

    // Click at (50%, 25%) -> opens menu
    fireEvent.click(img, { clientX: 600, clientY: 175 });
    expect(screen.getByTestId("pin-action-popover")).toBeInTheDocument();

    // Test "Novo pin" required name validation
    await user.click(screen.getByRole("button", { name: "Novo pin" }));
    await user.click(screen.getByRole("button", { name: "Criar pin" }));
    expect(screen.getByRole("alert")).toHaveTextContent(/obrigatório/i);

    await user.type(
      screen.getByLabelText("Nome do novo pin"),
      "Tubérculo articular",
    );
    await user.click(screen.getByRole("button", { name: "Criar pin" }));
    expect(onCreateNewPin).toHaveBeenCalledWith(
      { x: 50, y: 25 },
      "Tubérculo articular",
    );

    // Click again -> open "Reutilizar pin existente"
    fireEvent.click(img, { clientX: 600, clientY: 175 });
    await user.click(
      screen.getByRole("button", { name: /Reutilizar pin existente/i }),
    );
    // Default scope is "Desta peça" -> shows pin-1, hides pin-2 from spec-2
    expect(screen.getByText("Arco zigomático")).toBeInTheDocument();
    expect(screen.queryByText("Côndilo occipital")).not.toBeInTheDocument();

    // Toggle "Todo o Atlas" -> shows pin-2 disabled ("Já nesta vista")
    await user.click(screen.getByRole("button", { name: "Todo o Atlas" }));
    const disabledPinBtn = screen
      .getByText("Côndilo occipital")
      .closest("button");
    expect(disabledPinBtn).toBeDisabled();

    // Filter by synonym "zigoma" and click pin-1
    await user.type(
      screen.getByLabelText("Buscar pin para reutilizar"),
      "zigoma",
    );
    await user.click(screen.getByRole("button", { name: /Arco zigomático/i }));
    expect(onReuseExistingPin).toHaveBeenCalledWith("pin-1", { x: 50, y: 25 });
  });

  it("commits dragged pin coordinates once on pointerup without mid-drag state spam", () => {
    const onMovePlacement = vi.fn();
    const pin: CanvasPinItem = {
      placementId: "pl-1",
      pinId: "pin-1",
      name: "Tubérculo maior",
      synonyms: [],
      x: 20,
      y: 20,
      colorToken: "--pin-cat-skeletal",
      viewCount: 2,
    };

    render(
      <AtlasCanvas
        imageUrl="blob:specimen"
        imageAlt="umero.png"
        pins={[pin]}
        visiblePlacementIds={new Set([pin.placementId])}
        reusableCandidates={[]}
        currentSpecimenId="spec-1"
        mode="author"
        selectedPlacementId={pin.placementId}
        focusRequest={null}
        onSelectPlacement={vi.fn()}
        onMovePlacement={onMovePlacement}
      />,
    );

    const canvas = screen.getByTestId("atlas-canvas");
    const img = screen.getByAltText("umero.png");
    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
      left: 0,
      top: 0,
      width: 1000,
      height: 500,
      right: 1000,
      bottom: 500,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    vi.spyOn(img, "getBoundingClientRect").mockReturnValue({
      left: 0,
      top: 0,
      width: 1000,
      height: 500,
      right: 1000,
      bottom: 500,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    const pinButton = screen.getByTestId(`canvas-pin-${pin.placementId}`);
    expect(pinButton).toHaveTextContent("2");

    fireEvent.pointerDown(pinButton, { button: 0, clientX: 200, clientY: 100 });
    fireEvent.pointerMove(canvas, { clientX: 400, clientY: 200 });
    fireEvent.pointerMove(canvas, { clientX: 750, clientY: 250 });
    expect(onMovePlacement).not.toHaveBeenCalled();

    fireEvent.pointerUp(canvas, { clientX: 750, clientY: 250 });
    expect(onMovePlacement).toHaveBeenCalledTimes(1);
    expect(onMovePlacement).toHaveBeenCalledWith(pin.placementId, {
      x: 75,
      y: 50,
    });
  });

  it("opens Camadas popover in visualize mode without showing authoring tools", async () => {
    const user = userEvent.setup();
    render(
      <AtlasCanvas
        imageUrl="blob:specimen"
        imageAlt="umero.png"
        pins={[]}
        visiblePlacementIds={new Set()}
        reusableCandidates={[]}
        currentSpecimenId="spec-1"
        mode="visualize"
        selectedPlacementId={null}
        focusRequest={null}
        onSelectPlacement={vi.fn()}
      />,
    );

    expect(
      screen.queryByRole("button", { name: "Ferramenta Pin" }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Camadas" }));
    expect(screen.getByLabelText("Rótulos")).toBeInTheDocument();

    // Toggle layers, backdrop, and zoom bar buttons + keyboard shortcuts
    await user.click(screen.getByLabelText("Rótulos"));
    await user.click(screen.getByLabelText("Números"));
    await user.click(screen.getByRole("button", { name: "Xadrez" }));
    await user.click(screen.getByRole("button", { name: "Aumentar zoom" }));
    await user.click(screen.getByRole("button", { name: "Diminuir zoom" }));
    await user.click(screen.getByRole("button", { name: "Ajustar à tela" }));

    fireEvent.keyDown(window, { code: "Space" });
    fireEvent.keyUp(window, { code: "Space" });
    fireEvent.keyDown(window, { key: "h" });
    fireEvent.keyDown(window, { key: "v" });
    fireEvent.keyDown(window, { key: "0", ctrlKey: true });
    fireEvent.keyDown(window, { key: "Escape" });
  });
});
