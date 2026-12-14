import {
  type Dispatch,
  type MutableRefObject,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
} from "react";
import type { CanvasInteractionEvent } from "../../atlas-state/index";
import {
  centerOnPercentPoint,
  fitImageToViewport,
  normalizeWheelFactor,
  type Point2D,
  type Size2D,
  type ViewportState,
  zoomAtPoint,
} from "../../viewport-math/index";
import type { CanvasFocusRequest, CanvasPinItem } from "./types";

interface UseCanvasViewportArgs {
  containerRef: RefObject<HTMLDivElement | null>;
  worldRef: RefObject<HTMLDivElement | null>;
  zoomLabelRef: RefObject<HTMLDivElement | null>;
  imageSizeRef: MutableRefObject<Size2D>;
  dispatchInteraction: Dispatch<CanvasInteractionEvent>;
  focusRequest: CanvasFocusRequest | null;
  pins: ReadonlyArray<CanvasPinItem>;
}

export function useCanvasViewport({
  containerRef,
  worldRef,
  zoomLabelRef,
  imageSizeRef,
  dispatchInteraction,
  focusRequest,
  pins,
}: UseCanvasViewportArgs) {
  const viewportRef = useRef<ViewportState>({
    scale: 1,
    offsetX: 0,
    offsetY: 0,
  });
  const viewportRafRef = useRef<number | null>(null);
  const cameraGlideRafRef = useRef<number | null>(null);
  const panDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origOffsetX: number;
    origOffsetY: number;
    moved: boolean;
  } | null>(null);

  const cancelCameraGlide = useCallback(() => {
    if (cameraGlideRafRef.current !== null) {
      cancelAnimationFrame(cameraGlideRafRef.current);
      cameraGlideRafRef.current = null;
      dispatchInteraction({ type: "END_CAMERA_GLIDE" });
    }
  }, [dispatchInteraction]);

  const flushViewportToDom = useCallback(() => {
    viewportRafRef.current = null;
    const world = worldRef.current;
    if (!world) return;
    const { offsetX, offsetY, scale } = viewportRef.current;
    world.style.transform = `translate3d(${offsetX}px, ${offsetY}px, 0) scale(${scale})`;
    world.style.setProperty("--inv-scale", String(1 / Math.max(scale, 0.05)));
    if (zoomLabelRef.current) {
      zoomLabelRef.current.textContent = `${Math.round(scale * 100)}%`;
    }
  }, [worldRef, zoomLabelRef]);

  const scheduleViewportUpdate = useCallback(() => {
    if (viewportRafRef.current !== null) return;
    viewportRafRef.current = requestAnimationFrame(flushViewportToDom);
  }, [flushViewportToDom]);

  const setViewportImmediate = useCallback(
    (next: ViewportState) => {
      cancelCameraGlide();
      viewportRef.current = next;
      flushViewportToDom();
    },
    [cancelCameraGlide, flushViewportToDom],
  );

  const glideViewportTo = useCallback(
    (target: ViewportState, durationMs = 210, targetPinId?: string) => {
      cancelCameraGlide();
      const reduceMotion =
        typeof window !== "undefined" &&
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduceMotion) {
        viewportRef.current = target;
        flushViewportToDom();
        return;
      }

      dispatchInteraction({ type: "START_CAMERA_GLIDE", targetPinId });
      const start = { ...viewportRef.current };
      const startTime = performance.now();

      const step = (now: number) => {
        const t = Math.min(1, (now - startTime) / durationMs);
        const eased = 1 - (1 - t) ** 3;
        viewportRef.current = {
          scale: start.scale + (target.scale - start.scale) * eased,
          offsetX: start.offsetX + (target.offsetX - start.offsetX) * eased,
          offsetY: start.offsetY + (target.offsetY - start.offsetY) * eased,
        };
        flushViewportToDom();
        if (t < 1) {
          cameraGlideRafRef.current = requestAnimationFrame(step);
        } else {
          cameraGlideRafRef.current = null;
          dispatchInteraction({ type: "END_CAMERA_GLIDE" });
        }
      };

      cameraGlideRafRef.current = requestAnimationFrame(step);
    },
    [cancelCameraGlide, dispatchInteraction, flushViewportToDom],
  );

  useEffect(() => {
    return () => {
      if (cameraGlideRafRef.current !== null) {
        cancelAnimationFrame(cameraGlideRafRef.current);
      }
      if (viewportRafRef.current !== null) {
        cancelAnimationFrame(viewportRafRef.current);
      }
    };
  }, []);

  const fitToContainer = useCallback(
    (options?: { sizeOverride?: Size2D; animate?: boolean }) => {
      const el = containerRef.current;
      const targetSize = options?.sizeOverride ?? imageSizeRef.current;
      if (!el || targetSize.width <= 0 || targetSize.height <= 0) return;
      const rect = el.getBoundingClientRect();
      const next = fitImageToViewport(targetSize, {
        width: rect.width || 1000,
        height: rect.height || 700,
      });
      if (options?.animate) {
        glideViewportTo(next);
      } else {
        setViewportImmediate(next);
      }
    },
    [containerRef, glideViewportTo, imageSizeRef, setViewportImmediate],
  );

  useEffect(() => {
    if (
      !focusRequest ||
      !containerRef.current ||
      imageSizeRef.current.width <= 0
    ) {
      return;
    }
    const pin = pins.find((p) => p.placementId === focusRequest.placementId);
    if (!pin) return;
    const rect = containerRef.current.getBoundingClientRect();
    const target = centerOnPercentPoint(
      { x: pin.x, y: pin.y },
      imageSizeRef.current,
      { width: rect.width || 1000, height: rect.height || 700 },
      Math.max(viewportRef.current.scale, 1.4),
    );
    glideViewportTo(target, 210, pin.pinId);
  }, [containerRef, focusRequest, glideViewportTo, imageSizeRef, pins]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      cancelCameraGlide();
      const rect = container.getBoundingClientRect();
      const anchor: Point2D = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
      const factor = normalizeWheelFactor(e.deltaY, e.deltaMode);
      viewportRef.current = zoomAtPoint(viewportRef.current, factor, anchor);
      scheduleViewportUpdate();
    };
    container.addEventListener("wheel", onWheel, { passive: false });
    return () => container.removeEventListener("wheel", onWheel);
  }, [cancelCameraGlide, containerRef, scheduleViewportUpdate]);

  const zoomByFactor = useCallback(
    (factor: number) => {
      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const target = zoomAtPoint(viewportRef.current, factor, {
        x: rect.width / 2,
        y: rect.height / 2,
      });
      glideViewportTo(target, 160);
    },
    [containerRef, glideViewportTo],
  );

  const startPan = useCallback(
    (pointerId: number, clientX: number, clientY: number) => {
      cancelCameraGlide();
      panDragRef.current = {
        pointerId,
        startX: clientX,
        startY: clientY,
        origOffsetX: viewportRef.current.offsetX,
        origOffsetY: viewportRef.current.offsetY,
        moved: false,
      };
      dispatchInteraction({
        type: "START_PAN",
        pointerId,
        startX: clientX,
        startY: clientY,
        origOffsetX: viewportRef.current.offsetX,
        origOffsetY: viewportRef.current.offsetY,
      });
    },
    [cancelCameraGlide, dispatchInteraction],
  );

  const movePan = useCallback(
    (clientX: number, clientY: number) => {
      const pan = panDragRef.current;
      if (!pan) return false;
      const dx = clientX - pan.startX;
      const dy = clientY - pan.startY;
      if (!pan.moved && Math.hypot(dx, dy) > 3) {
        pan.moved = true;
        dispatchInteraction({ type: "MARK_PAN_MOVED" });
      }
      viewportRef.current = {
        ...viewportRef.current,
        offsetX: pan.origOffsetX + dx,
        offsetY: pan.origOffsetY + dy,
      };
      scheduleViewportUpdate();
      return true;
    },
    [dispatchInteraction, scheduleViewportUpdate],
  );

  const endPan = useCallback(() => {
    const pan = panDragRef.current;
    if (!pan) return null;
    panDragRef.current = null;
    dispatchInteraction({ type: "END_POINTER" });
    return { moved: pan.moved };
  }, [dispatchInteraction]);

  return {
    viewportRef,
    cancelCameraGlide,
    fitToContainer,
    zoomByFactor,
    startPan,
    movePan,
    endPan,
  };
}
