import { useCallback, useEffect, useRef } from "react";

interface UsePointerResizeOptions {
  min: number;
  max: number;
  axis: "x" | "y";
  direction?: 1 | -1;
}

/**
 * Shared pointer-drag resize handler with guaranteed listener cleanup on unmount.
 */
export function usePointerResize({
  min,
  max,
  axis,
  direction = 1,
}: UsePointerResizeOptions) {
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, []);

  return useCallback(
    (
      startCoord: number,
      startValue: number,
      scalePx: number,
      onChange: (nextValue: number) => void,
    ) => {
      cleanupRef.current?.();
      const safeScale = scalePx > 0 ? scalePx : 1;

      const onMove = (ev: PointerEvent) => {
        const current = axis === "x" ? ev.clientX : ev.clientY;
        const delta = ((current - startCoord) * direction) / safeScale;
        const clamped = Math.min(max, Math.max(min, startValue + delta));
        onChange(clamped);
      };

      const stop = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", stop);
        window.removeEventListener("pointercancel", stop);
        cleanupRef.current = null;
      };

      cleanupRef.current = stop;
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", stop);
      window.addEventListener("pointercancel", stop);
    },
    [axis, direction, max, min],
  );
}
