import { useCallback, useState } from "react";
import { UI_LIMITS, UI_STORAGE_KEYS } from "../config/ui-config";

function readStoredWidth(
  key: string,
  bounds: { default: number; min: number; max: number },
): number {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return bounds.default;
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) {
      return Math.min(bounds.max, Math.max(bounds.min, Math.round(parsed)));
    }
  } catch {
    // Ignore storage unavailability.
  }
  return bounds.default;
}

export function usePanelLayoutPrefs() {
  const [sidebarWidth, setSidebarWidth] = useState<number>(() =>
    readStoredWidth(UI_STORAGE_KEYS.sidebarWidth, UI_LIMITS.sidebarWidth),
  );
  const [inspectorWidth, setInspectorWidth] = useState<number>(() =>
    readStoredWidth(UI_STORAGE_KEYS.inspectorWidth, UI_LIMITS.inspectorWidth),
  );

  const handleSidebarWidthChange = useCallback((next: number) => {
    setSidebarWidth(next);
    try {
      window.localStorage.setItem(UI_STORAGE_KEYS.sidebarWidth, String(next));
    } catch {
      // Ignore storage unavailability.
    }
  }, []);

  const handleInspectorWidthChange = useCallback((next: number) => {
    setInspectorWidth(next);
    try {
      window.localStorage.setItem(UI_STORAGE_KEYS.inspectorWidth, String(next));
    } catch {
      // Ignore storage unavailability.
    }
  }, []);

  return {
    sidebarWidth,
    inspectorWidth,
    handleSidebarWidthChange,
    handleInspectorWidthChange,
  };
}
