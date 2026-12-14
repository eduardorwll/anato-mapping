import { useEffect } from "react";

export type CanvasTool = "pin" | "pan";

interface UseCanvasHotkeysOptions {
  setSpaceHeld: (held: boolean) => void;
  setTool: (tool: CanvasTool) => void;
  onFit: () => void;
  onCloseMenu: () => void;
}

function isEditableElement(target: EventTarget | null): boolean {
  const tag = (target as HTMLElement | null)?.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

function dispatchCanvasHotkey(
  e: KeyboardEvent,
  opts: UseCanvasHotkeysOptions,
): void {
  if (isEditableElement(e.target)) return;
  if (e.code === "Space") {
    e.preventDefault();
    opts.setSpaceHeld(true);
    return;
  }
  if (e.key === "Escape") {
    opts.onCloseMenu();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key === "0") {
    e.preventDefault();
    opts.onFit();
    return;
  }
  const lower = e.key.toLowerCase();
  if (lower === "h") {
    opts.setTool("pan");
    opts.onCloseMenu();
  } else if (lower === "v") {
    opts.setTool("pin");
  }
}

export function useCanvasHotkeys({
  setSpaceHeld,
  setTool,
  onFit,
  onCloseMenu,
}: UseCanvasHotkeysOptions) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) =>
      dispatchCanvasHotkey(e, { setSpaceHeld, setTool, onFit, onCloseMenu });
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") setSpaceHeld(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [onCloseMenu, onFit, setSpaceHeld, setTool]);
}
