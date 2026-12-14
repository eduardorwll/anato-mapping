import { Maximize2, Minus, Plus } from "lucide-react";
import { memo, type RefObject } from "react";

interface CanvasZoomBarProps {
  rightInsetPx: number;
  zoomLabelRef: RefObject<HTMLDivElement | null>;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitToScreen: () => void;
}

export const CanvasZoomBar = memo(function CanvasZoomBar({
  rightInsetPx,
  zoomLabelRef,
  onZoomIn,
  onZoomOut,
  onFitToScreen,
}: CanvasZoomBarProps) {
  return (
    <div
      data-testid="right-zoom-bar"
      onPointerDown={(e) => e.stopPropagation()}
      className="right-edge-shift pointer-events-auto absolute right-4 top-1/2 z-25 flex flex-col overflow-hidden rounded-xl hud-surface"
      style={{
        transform: `translate3d(${-rightInsetPx}px, -50%, 0)`,
      }}
    >
      <button
        type="button"
        aria-label="Aumentar zoom"
        onClick={onZoomIn}
        className="btn-tactile flex h-9 w-9 cursor-pointer items-center justify-center hover:opacity-80"
        style={{ color: "var(--color-foreground)" }}
      >
        <Plus className="h-4 w-4" />
      </button>
      <button
        type="button"
        aria-label="Diminuir zoom"
        onClick={onZoomOut}
        className="btn-tactile flex h-9 w-9 cursor-pointer items-center justify-center border-t hover:opacity-80"
        style={{
          color: "var(--color-foreground)",
          borderColor: "var(--color-border)",
        }}
      >
        <Minus className="h-4 w-4" />
      </button>
      <button
        type="button"
        aria-label="Ajustar à tela"
        title="Ajustar (Ctrl+0)"
        onClick={onFitToScreen}
        className="btn-tactile flex h-9 w-9 cursor-pointer items-center justify-center border-t hover:opacity-80"
        style={{
          color: "var(--color-foreground)",
          borderColor: "var(--color-border)",
        }}
      >
        <Maximize2 className="h-4 w-4" />
      </button>
      <div
        ref={zoomLabelRef}
        className="border-t py-1.5 text-center font-mono text-xs"
        style={{
          color: "var(--color-muted-foreground)",
          borderColor: "var(--color-border)",
        }}
      >
        100%
      </div>
    </div>
  );
});
