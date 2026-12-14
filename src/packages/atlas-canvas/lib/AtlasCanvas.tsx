import {
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
} from "react";
import { reduceCanvasInteraction } from "../../atlas-state/index";
import { clientPointToPercent, type Size2D } from "../../viewport-math/index";
import { CanvasBottomControls } from "./CanvasBottomControls";
import { CanvasPinLayer } from "./CanvasPinLayer";
import { CanvasZoomBar } from "./CanvasZoomBar";
import { PinActionPopover } from "./PinActionPopover";
import type {
  AtlasCanvasProps,
  CanvasBackdrop,
  CanvasLayerState,
} from "./types";
import { useCanvasHotkeys } from "./useCanvasHotkeys";
import { useCanvasPinDrag } from "./useCanvasPinDrag";
import { useCanvasViewport } from "./useCanvasViewport";

const BACKDROP_CLASS: Record<CanvasBackdrop, string> = {
  theme: "",
  dark: "canvas-backdrop-dark",
  checker: "canvas-backdrop-checker",
  light: "canvas-backdrop-light",
};

export function AtlasCanvas({
  imageUrl,
  imageAlt,
  pins,
  visiblePlacementIds,
  reusableCandidates,
  currentSpecimenId,
  mode,
  selectedPlacementId,
  focusRequest,
  leftInsetPx = 0,
  rightInsetPx = 0,
  onImageNaturalSize,
  onSelectPlacement,
  onCreateNewPin,
  onReuseExistingPin,
  onMovePlacement,
}: AtlasCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const zoomLabelRef = useRef<HTMLDivElement | null>(null);
  const pinAnchorRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const imageSizeRef = useRef<Size2D>({ width: 0, height: 0 });
  const prevResetKeyRef = useRef(`${imageUrl}::${mode}`);

  const [interaction, dispatchInteraction] = useReducer(
    reduceCanvasInteraction,
    { kind: "idle" },
  );
  const [tool, setTool] = useState<"pin" | "pan">("pin");
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [layers, setLayers] = useState<CanvasLayerState>({
    showLabels: false,
    showNumbers: true,
    backdrop: "theme",
  });

  const {
    viewportRef,
    cancelCameraGlide,
    fitToContainer,
    zoomByFactor,
    startPan,
    movePan,
    endPan,
  } = useCanvasViewport({
    containerRef,
    worldRef,
    zoomLabelRef,
    imageSizeRef,
    dispatchInteraction,
    focusRequest,
    pins,
  });

  const { isDraggingPin, startPinDrag, movePinDrag, endPinDrag } =
    useCanvasPinDrag({
      containerRef,
      imageRef,
      imageSizeRef,
      viewportRef,
      pinAnchorRefs,
      dispatchInteraction,
      onMovePlacement,
    });

  const handleFitHotkey = useCallback(() => {
    fitToContainer({ animate: true });
  }, [fitToContainer]);

  const handleCloseMenu = useCallback(() => {
    dispatchInteraction({ type: "CLOSE_PIN_ACTION_MENU" });
  }, []);

  useCanvasHotkeys({
    setSpaceHeld,
    setTool,
    onFit: handleFitHotkey,
    onCloseMenu: handleCloseMenu,
  });

  useEffect(() => {
    const nextKey = `${imageUrl}::${mode}`;
    if (prevResetKeyRef.current !== nextKey) {
      prevResetKeyRef.current = nextKey;
      dispatchInteraction({ type: "CLOSE_PIN_ACTION_MENU" });
    }
  }, [imageUrl, mode]);

  const handleImageLoad = () => {
    const img = imageRef.current;
    if (!img) return;
    const nextSize = {
      width: img.naturalWidth || img.width || 1000,
      height: img.naturalHeight || img.height || 1000,
    };
    imageSizeRef.current = nextSize;
    onImageNaturalSize?.(nextSize);
    fitToContainer({ sizeOverride: nextSize, animate: false });
  };

  const isPanningIntent = mode === "visualize" || tool === "pan" || spaceHeld;

  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (isDraggingPin()) return;
    const middleButton = e.button === 1;
    const leftButton = e.button === 0;
    if (!middleButton && !leftButton) return;

    if (interaction.kind === "picking-pin-action") {
      dispatchInteraction({ type: "CLOSE_PIN_ACTION_MENU" });
    }

    if (middleButton || isPanningIntent) {
      e.currentTarget.setPointerCapture?.(e.pointerId);
      startPan(e.pointerId, e.clientX, e.clientY);
    }
  };

  const handleCanvasPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (mode === "author" && movePinDrag(e.clientX, e.clientY)) return;
    movePan(e.clientX, e.clientY);
  };

  const handleCanvasPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (endPinDrag()) {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      return;
    }

    const finishedPan = endPan();
    if (finishedPan) {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      if (!finishedPan.moved && e.target === e.currentTarget) {
        onSelectPlacement(null);
      }
    }
  };

  const handleImageClick = (e: ReactMouseEvent<HTMLImageElement>) => {
    if (mode !== "author" || isPanningIntent) return;
    const img = imageRef.current;
    const container = containerRef.current;
    if (!img || !container) return;
    const percent = clientPointToPercent(
      e.clientX,
      e.clientY,
      img.getBoundingClientRect(),
    );
    const cRect = container.getBoundingClientRect();
    dispatchInteraction({
      type: "OPEN_PIN_ACTION_MENU",
      percent,
      anchorClient: {
        x: e.clientX - cRect.left,
        y: e.clientY - cRect.top,
      },
    });
  };

  const closeActionMenu = useCallback(
    () => dispatchInteraction({ type: "CLOSE_PIN_ACTION_MENU" }),
    [],
  );

  const cursorClass = isPanningIntent
    ? interaction.kind === "panning"
      ? "cursor-grabbing"
      : "cursor-grab"
    : "cursor-crosshair";

  const containerRect = containerRef.current?.getBoundingClientRect();
  const containerSize = {
    width: containerRect?.width || 1000,
    height: containerRect?.height || 700,
  };

  return (
    <div
      ref={containerRef}
      data-testid="atlas-canvas"
      onPointerDown={handleCanvasPointerDown}
      onPointerMove={handleCanvasPointerMove}
      onPointerUp={handleCanvasPointerUp}
      className={`canvas-root relative h-full w-full overflow-hidden select-none ${BACKDROP_CLASS[layers.backdrop]} ${cursorClass}`}
      style={{
        backgroundColor:
          layers.backdrop === "theme" ? "var(--color-canvas)" : undefined,
      }}
    >
      <div ref={worldRef} className="canvas-world absolute left-0 top-0">
        <div className="relative inline-block leading-none">
          {/* biome-ignore lint/a11y/useKeyWithClickEvents: spatial pointer-coordinate pin placement on anatomical image */}
          <img
            ref={imageRef}
            src={imageUrl}
            alt={imageAlt}
            draggable={false}
            decoding="async"
            onLoad={handleImageLoad}
            onClick={handleImageClick}
            className="block max-w-none select-none"
          />

          <CanvasPinLayer
            pins={pins}
            visiblePlacementIds={visiblePlacementIds}
            selectedPlacementId={selectedPlacementId}
            mode={mode}
            isPanningIntent={isPanningIntent}
            showNumbers={layers.showNumbers}
            showLabels={layers.showLabels}
            pinAnchorRefs={pinAnchorRefs}
            onSelectPlacement={onSelectPlacement}
            onPinDragStart={startPinDrag}
            onCancelCameraGlide={cancelCameraGlide}
            onCloseActionMenu={closeActionMenu}
          />
        </div>
      </div>

      {mode === "author" && interaction.kind === "picking-pin-action" && (
        <PinActionPopover
          anchorClient={interaction.anchorClient}
          containerSize={containerSize}
          percent={interaction.percent}
          panel={interaction.panel}
          scope={interaction.scope}
          query={interaction.query}
          currentSpecimenId={currentSpecimenId}
          reusableCandidates={reusableCandidates}
          onOpenNewForm={() =>
            dispatchInteraction({ type: "OPEN_NEW_PIN_FORM" })
          }
          onOpenReusePicker={() =>
            dispatchInteraction({ type: "OPEN_REUSE_PICKER" })
          }
          onBackToMenu={() =>
            dispatchInteraction({ type: "BACK_TO_ACTION_MENU" })
          }
          onChangeScope={(scope) =>
            dispatchInteraction({ type: "SET_REUSE_SCOPE", scope })
          }
          onChangeQuery={(query) =>
            dispatchInteraction({ type: "SET_REUSE_QUERY", query })
          }
          onConfirmNewPin={(name) => {
            const pct = interaction.percent;
            closeActionMenu();
            onCreateNewPin?.(pct, name);
          }}
          onSelectReusePin={(pinId) => {
            const pct = interaction.percent;
            closeActionMenu();
            onReuseExistingPin?.(pinId, pct);
          }}
          onClose={closeActionMenu}
        />
      )}

      <CanvasBottomControls
        mode={mode}
        tool={tool}
        onChangeTool={setTool}
        layers={layers}
        onChangeLayers={setLayers}
        leftInsetPx={leftInsetPx}
      />

      <CanvasZoomBar
        rightInsetPx={rightInsetPx}
        zoomLabelRef={zoomLabelRef}
        onZoomIn={() => zoomByFactor(1.25)}
        onZoomOut={() => zoomByFactor(0.8)}
        onFitToScreen={() => fitToContainer({ animate: true })}
      />
    </div>
  );
}
