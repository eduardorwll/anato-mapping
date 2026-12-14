import { type MutableRefObject, memo, useMemo, useState } from "react";
import { cssVarForToken } from "../../design-tokens/index";
import type { Point2D } from "../../viewport-math/index";
import type { CanvasMode, CanvasPinItem } from "./types";

interface CanvasPinMarkerProps {
  pin: CanvasPinItem;
  pinNumber: number;
  isSelected: boolean;
  isHovered: boolean;
  mode: CanvasMode;
  isPanningIntent: boolean;
  showNumbers: boolean;
  showLabels: boolean;
  pinAnchorRefs: MutableRefObject<Map<string, HTMLDivElement>>;
  onHoverChange: (placementId: string | null) => void;
  onSelectPlacement: (placementId: string) => void;
  onPinDragStart: (args: {
    placementId: string;
    pinId: string;
    pointerId: number;
    clientX: number;
    clientY: number;
    initialPercent: Point2D;
  }) => void;
  onCancelCameraGlide: () => void;
  onCloseActionMenu: () => void;
}

const CanvasPinMarker = memo(function CanvasPinMarker({
  pin,
  pinNumber,
  isSelected,
  isHovered,
  mode,
  isPanningIntent,
  showNumbers,
  showLabels,
  pinAnchorRefs,
  onHoverChange,
  onSelectPlacement,
  onPinDragStart,
  onCancelCameraGlide,
  onCloseActionMenu,
}: CanvasPinMarkerProps) {
  const canDrag = mode === "author" && !isPanningIntent;

  return (
    <div
      ref={(el) => {
        if (el) pinAnchorRefs.current.set(pin.placementId, el);
        else pinAnchorRefs.current.delete(pin.placementId);
      }}
      className="canvas-pin-anchor absolute"
      style={{
        left: `${pin.x}%`,
        top: `${pin.y}%`,
        zIndex: isSelected ? 30 : isHovered ? 25 : 10,
      }}
    >
      <button
        type="button"
        aria-label={pin.name || `Pin ${pinNumber}`}
        data-testid={`canvas-pin-${pin.placementId}`}
        onPointerEnter={() => onHoverChange(pin.placementId)}
        onPointerLeave={() => onHoverChange(null)}
        onPointerDown={(e) => {
          e.stopPropagation();
          onCancelCameraGlide();
          onCloseActionMenu();
          onSelectPlacement(pin.placementId);
          if (canDrag && e.button === 0) {
            onPinDragStart({
              placementId: pin.placementId,
              pinId: pin.pinId,
              pointerId: e.pointerId,
              clientX: e.clientX,
              clientY: e.clientY,
              initialPercent: { x: pin.x, y: pin.y },
            });
          }
        }}
        onClick={(e) => {
          e.stopPropagation();
          onSelectPlacement(pin.placementId);
        }}
        className="animate-pin-pop group relative flex items-center justify-center rounded-full focus:outline-none"
        style={{
          width: showNumbers ? "1.5rem" : "1.05rem",
          height: showNumbers ? "1.5rem" : "1.05rem",
          backgroundColor: cssVarForToken(pin.colorToken),
          border: "2.5px solid var(--pin-ring-color)",
          boxShadow: isSelected
            ? "0 0 0 4px var(--pin-selected-halo), 0 4px 12px var(--pin-ring-shadow)"
            : "0 2px 8px var(--pin-ring-shadow)",
          cursor: mode === "author" ? "move" : "pointer",
        }}
      >
        {showNumbers && (
          <span
            className="text-xs font-bold leading-none"
            style={{
              color: "var(--pin-number-color)",
              textShadow: "0 0 2px var(--pin-number-glow)",
            }}
          >
            {pinNumber}
          </span>
        )}
        {pin.viewCount > 1 && (
          <span
            title={`Compartilhado em ${pin.viewCount} vistas`}
            className="pointer-events-none absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono text-[0.65rem] font-bold"
            style={{
              backgroundColor: "var(--pin-shared-badge-bg)",
              color: "var(--color-interest)",
              border: "1px solid var(--pin-shared-badge-border)",
            }}
          >
            {pin.viewCount}
          </span>
        )}
      </button>

      {(showLabels || (isHovered && !isSelected)) && (
        <div
          role="tooltip"
          className="animate-tooltip-in pointer-events-none absolute left-full top-1/2 ml-2 whitespace-nowrap rounded-lg px-2.5 py-1 text-sm font-medium hud-surface"
          style={{ color: "var(--color-foreground)" }}
        >
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: cssVarForToken(pin.colorToken) }}
            />
            {pin.name || `#${pinNumber}`}
          </span>
        </div>
      )}
    </div>
  );
});

interface CanvasPinLayerProps {
  pins: ReadonlyArray<CanvasPinItem>;
  visiblePlacementIds: ReadonlySet<string>;
  selectedPlacementId: string | null;
  mode: CanvasMode;
  isPanningIntent: boolean;
  showNumbers: boolean;
  showLabels: boolean;
  pinAnchorRefs: MutableRefObject<Map<string, HTMLDivElement>>;
  onSelectPlacement: (placementId: string) => void;
  onPinDragStart: (args: {
    placementId: string;
    pinId: string;
    pointerId: number;
    clientX: number;
    clientY: number;
    initialPercent: Point2D;
  }) => void;
  onCancelCameraGlide: () => void;
  onCloseActionMenu: () => void;
}

export const CanvasPinLayer = memo(function CanvasPinLayer({
  pins,
  visiblePlacementIds,
  selectedPlacementId,
  mode,
  isPanningIntent,
  showNumbers,
  showLabels,
  pinAnchorRefs,
  onSelectPlacement,
  onPinDragStart,
  onCancelCameraGlide,
  onCloseActionMenu,
}: CanvasPinLayerProps) {
  const [hoveredPlacementId, setHoveredPlacementId] = useState<string | null>(
    null,
  );

  const pinIndexByPlacementId = useMemo(() => {
    const map = new Map<string, number>();
    for (const [idx, p] of pins.entries()) {
      map.set(p.placementId, idx + 1);
    }
    return map;
  }, [pins]);

  return (
    <>
      {pins.map((pin) => {
        if (!visiblePlacementIds.has(pin.placementId)) return null;
        return (
          <CanvasPinMarker
            key={pin.placementId}
            pin={pin}
            pinNumber={pinIndexByPlacementId.get(pin.placementId) ?? 1}
            isSelected={pin.placementId === selectedPlacementId}
            isHovered={pin.placementId === hoveredPlacementId}
            mode={mode}
            isPanningIntent={isPanningIntent}
            showNumbers={showNumbers}
            showLabels={showLabels}
            pinAnchorRefs={pinAnchorRefs}
            onHoverChange={setHoveredPlacementId}
            onSelectPlacement={onSelectPlacement}
            onPinDragStart={onPinDragStart}
            onCancelCameraGlide={onCancelCameraGlide}
            onCloseActionMenu={onCloseActionMenu}
          />
        );
      })}
    </>
  );
});
