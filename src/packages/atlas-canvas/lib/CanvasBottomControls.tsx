import { Crosshair, Hand, Layers } from "lucide-react";
import { memo, useState } from "react";
import type { CanvasBackdrop, CanvasLayerState, CanvasMode } from "./types";

const BACKDROP_OPTIONS: ReadonlyArray<{ id: CanvasBackdrop; label: string }> = [
  { id: "theme", label: "Tema" },
  { id: "dark", label: "Escuro" },
  { id: "checker", label: "Xadrez" },
  { id: "light", label: "Claro" },
];

interface CanvasBottomControlsProps {
  mode: CanvasMode;
  tool: "pin" | "pan";
  onChangeTool: (tool: "pin" | "pan") => void;
  layers: CanvasLayerState;
  onChangeLayers: (
    updater: (prev: CanvasLayerState) => CanvasLayerState,
  ) => void;
  leftInsetPx: number;
}

export const CanvasBottomControls = memo(function CanvasBottomControls({
  mode,
  tool,
  onChangeTool,
  layers,
  onChangeLayers,
  leftInsetPx,
}: CanvasBottomControlsProps) {
  const [layersOpen, setLayersOpen] = useState(false);

  return (
    <div
      data-testid="left-canvas-controls"
      className="left-edge-shift pointer-events-auto absolute bottom-4 left-4 z-30 flex flex-col items-start gap-2"
      style={{
        transform: `translate3d(${leftInsetPx}px, 0, 0)`,
      }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {layersOpen && (
        <div
          className="animate-popover-up mb-1 w-64 rounded-xl p-3.5 text-sm hud-surface"
          style={{ color: "var(--color-foreground)" }}
        >
          <div className="flex flex-col gap-2.5">
            <label className="flex cursor-pointer items-center justify-between">
              <span>Rótulos</span>
              <input
                type="checkbox"
                checked={layers.showLabels}
                onChange={(e) =>
                  onChangeLayers((prev) => ({
                    ...prev,
                    showLabels: e.target.checked,
                  }))
                }
                style={{ accentColor: "var(--color-interest)" }}
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between">
              <span>Números</span>
              <input
                type="checkbox"
                checked={layers.showNumbers}
                onChange={(e) =>
                  onChangeLayers((prev) => ({
                    ...prev,
                    showNumbers: e.target.checked,
                  }))
                }
                style={{ accentColor: "var(--color-interest)" }}
              />
            </label>
          </div>

          <div
            className="mt-3 border-t pt-2.5"
            style={{ borderColor: "var(--color-border)" }}
          >
            <div
              className="mb-2 text-xs font-semibold uppercase tracking-wider"
              style={{ color: "var(--color-muted-foreground)" }}
            >
              Fundo
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {BACKDROP_OPTIONS.map((opt) => {
                const active = layers.backdrop === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      onChangeLayers((prev) => ({ ...prev, backdrop: opt.id }))
                    }
                    className="btn-tactile cursor-pointer rounded-md px-2.5 py-1.5 text-left text-xs font-medium"
                    style={{
                      backgroundColor: active
                        ? "var(--color-interest-soft)"
                        : "transparent",
                      color: active
                        ? "var(--color-interest)"
                        : "var(--color-muted-foreground)",
                      border: active
                        ? "1px solid var(--color-interest-border)"
                        : "1px solid transparent",
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-expanded={layersOpen}
          onClick={() => setLayersOpen((o) => !o)}
          className="btn-tactile inline-flex h-9 cursor-pointer items-center gap-2 rounded-full px-3.5 text-sm font-medium hud-surface"
          style={{
            color: layersOpen
              ? "var(--color-interest)"
              : "var(--color-foreground)",
            borderColor: layersOpen
              ? "var(--color-interest-border)"
              : "var(--hud-card-border)",
          }}
        >
          <Layers className="h-4 w-4" />
          Camadas
        </button>

        {mode === "author" && (
          <div className="relative grid grid-cols-2 items-center rounded-full p-0.5 hud-surface">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0.5 left-0.5 top-0.5 w-[calc(50%-2px)] rounded-full transition-transform duration-200 ease-out"
              style={{
                backgroundColor: "var(--color-interest)",
                transform:
                  tool === "pan" ? "translateX(100%)" : "translateX(0%)",
              }}
            />
            <button
              type="button"
              aria-label="Ferramenta Pin"
              title="Pin (V)"
              onClick={() => onChangeTool("pin")}
              className="relative z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-colors duration-150"
              style={{
                color:
                  tool === "pin"
                    ? "var(--color-interest-foreground)"
                    : "var(--color-muted-foreground)",
              }}
            >
              <Crosshair className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Ferramenta Mover"
              title="Mover (H / Espaço)"
              onClick={() => onChangeTool("pan")}
              className="relative z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-colors duration-150"
              style={{
                color:
                  tool === "pan"
                    ? "var(--color-interest-foreground)"
                    : "var(--color-muted-foreground)",
              }}
            >
              <Hand className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
});
