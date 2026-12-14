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
  clientPointToPercent,
  containerPointToPercent,
  type Point2D,
  type Rect2D,
  type Size2D,
  type ViewportState,
} from "../../viewport-math/index";

interface UseCanvasPinDragArgs {
  containerRef: RefObject<HTMLDivElement | null>;
  imageRef: RefObject<HTMLImageElement | null>;
  imageSizeRef: MutableRefObject<Size2D>;
  viewportRef: MutableRefObject<ViewportState>;
  pinAnchorRefs: MutableRefObject<Map<string, HTMLDivElement>>;
  dispatchInteraction: Dispatch<CanvasInteractionEvent>;
  onMovePlacement?: (placementId: string, percent: Point2D) => void;
}

export function useCanvasPinDrag({
  containerRef,
  imageRef,
  imageSizeRef,
  viewportRef,
  pinAnchorRefs,
  dispatchInteraction,
  onMovePlacement,
}: UseCanvasPinDragArgs) {
  const pinRafRef = useRef<number | null>(null);
  const pinDragRef = useRef<{
    placementId: string;
    pinId: string;
    pointerId: number;
    containerRect: Rect2D;
    startX: number;
    startY: number;
    latestPercent: Point2D;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (pinRafRef.current !== null) {
        cancelAnimationFrame(pinRafRef.current);
      }
    };
  }, []);

  const isDraggingPin = useCallback(() => pinDragRef.current !== null, []);

  const startPinDrag = useCallback(
    (args: {
      placementId: string;
      pinId: string;
      pointerId: number;
      clientX: number;
      clientY: number;
      initialPercent: Point2D;
    }) => {
      const container = containerRef.current;
      if (!container) return;
      container.setPointerCapture?.(args.pointerId);
      const cRect = container.getBoundingClientRect();
      pinDragRef.current = {
        placementId: args.placementId,
        pinId: args.pinId,
        pointerId: args.pointerId,
        containerRect: {
          left: cRect.left,
          top: cRect.top,
          width: cRect.width,
          height: cRect.height,
        },
        startX: args.clientX,
        startY: args.clientY,
        latestPercent: { ...args.initialPercent },
        moved: false,
      };
      dispatchInteraction({
        type: "START_PIN_DRAG",
        placementId: args.placementId,
        pinId: args.pinId,
        pointerId: args.pointerId,
        startX: args.clientX,
        startY: args.clientY,
        initialPercent: args.initialPercent,
      });
    },
    [containerRef, dispatchInteraction],
  );

  const movePinDrag = useCallback(
    (clientX: number, clientY: number): boolean => {
      const drag = pinDragRef.current;
      if (!drag) return false;

      if (
        !drag.moved &&
        Math.hypot(clientX - drag.startX, clientY - drag.startY) <= 2
      ) {
        return true;
      }
      drag.moved = true;

      const size = imageSizeRef.current;
      let nextPercent: Point2D;
      if (size.width > 0 && size.height > 0) {
        nextPercent = containerPointToPercent(
          {
            x: clientX - drag.containerRect.left,
            y: clientY - drag.containerRect.top,
          },
          viewportRef.current,
          size,
        );
      } else if (imageRef.current) {
        nextPercent = clientPointToPercent(
          clientX,
          clientY,
          imageRef.current.getBoundingClientRect(),
        );
      } else {
        return true;
      }

      drag.latestPercent = nextPercent;
      dispatchInteraction({
        type: "UPDATE_PIN_DRAG",
        latestPercent: nextPercent,
        moved: true,
      });

      if (pinRafRef.current === null) {
        pinRafRef.current = requestAnimationFrame(() => {
          pinRafRef.current = null;
          const active = pinDragRef.current;
          if (!active) return;
          const anchorEl = pinAnchorRefs.current.get(active.placementId);
          if (anchorEl) {
            anchorEl.style.left = `${active.latestPercent.x}%`;
            anchorEl.style.top = `${active.latestPercent.y}%`;
          }
        });
      }
      return true;
    },
    [dispatchInteraction, imageRef, imageSizeRef, pinAnchorRefs, viewportRef],
  );

  const endPinDrag = useCallback((): boolean => {
    const finished = pinDragRef.current;
    if (!finished) return false;
    pinDragRef.current = null;
    if (pinRafRef.current !== null) {
      cancelAnimationFrame(pinRafRef.current);
      pinRafRef.current = null;
    }
    dispatchInteraction({ type: "END_POINTER" });
    if (finished.moved) {
      const anchorEl = pinAnchorRefs.current.get(finished.placementId);
      if (anchorEl) {
        anchorEl.style.left = `${finished.latestPercent.x}%`;
        anchorEl.style.top = `${finished.latestPercent.y}%`;
      }
      onMovePlacement?.(finished.placementId, finished.latestPercent);
    }
    return true;
  }, [dispatchInteraction, onMovePlacement, pinAnchorRefs]);

  return {
    isDraggingPin,
    startPinDrag,
    movePinDrag,
    endPinDrag,
  };
}
