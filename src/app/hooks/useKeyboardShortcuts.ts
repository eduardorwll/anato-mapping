import { useEffect } from "react";
import type { CanvasMode } from "../../packages/atlas-canvas/index";
import type { InspectorSelection } from "../../packages/atlas-state/index";

interface UseKeyboardShortcutsOptions {
  hasAtlas: boolean;
  mode: CanvasMode;
  selection: InspectorSelection;
  activeViewId: string | null;
  isModalOpen: boolean;
  onSaveNow: () => void;
  onOpenWorkspace: () => void;
  onCloseModal: () => void;
  onSelectView: (viewId: string) => void;
  onClearSelection: () => void;
  onToggleNavigator: () => void;
  onToggleInspector: () => void;
  onFocusPlacement: (placementId: string) => void;
  onRemovePlacement: (placementId: string) => void;
}

function isTypingTarget(target: EventTarget | null): boolean {
  const tag = (target as HTMLElement | null)?.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

function handleEscapeKey(opts: UseKeyboardShortcutsOptions): void {
  if (opts.isModalOpen) {
    opts.onCloseModal();
  } else if (opts.selection.kind === "pin" && opts.activeViewId) {
    opts.onSelectView(opts.activeViewId);
  } else {
    opts.onClearSelection();
  }
}

function dispatchShortcutKey(
  e: KeyboardEvent,
  opts: UseKeyboardShortcutsOptions,
): void {
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === "s") {
    e.preventDefault();
    if (opts.hasAtlas) opts.onSaveNow();
    return;
  }
  if (mod && e.key.toLowerCase() === "o") {
    e.preventDefault();
    opts.onOpenWorkspace();
    return;
  }
  if (e.key === "Escape") {
    handleEscapeKey(opts);
    return;
  }
  if (isTypingTarget(e.target)) return;

  if (e.key === "[" && opts.mode === "author") {
    opts.onToggleNavigator();
  } else if (e.key === "]" && opts.selection.kind !== "none") {
    opts.onToggleInspector();
  } else if (e.key.toLowerCase() === "f" && opts.selection.kind === "pin") {
    opts.onFocusPlacement(opts.selection.placementId);
  } else if (
    (e.key === "Delete" || e.key === "Backspace") &&
    opts.mode === "author" &&
    opts.selection.kind === "pin"
  ) {
    e.preventDefault();
    opts.onRemovePlacement(opts.selection.placementId);
  }
}

export function useKeyboardShortcuts(opts: UseKeyboardShortcutsOptions) {
  const {
    hasAtlas,
    mode,
    selection,
    activeViewId,
    isModalOpen,
    onSaveNow,
    onOpenWorkspace,
    onCloseModal,
    onSelectView,
    onClearSelection,
    onToggleNavigator,
    onToggleInspector,
    onFocusPlacement,
    onRemovePlacement,
  } = opts;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) =>
      dispatchShortcutKey(e, {
        hasAtlas,
        mode,
        selection,
        activeViewId,
        isModalOpen,
        onSaveNow,
        onOpenWorkspace,
        onCloseModal,
        onSelectView,
        onClearSelection,
        onToggleNavigator,
        onToggleInspector,
        onFocusPlacement,
        onRemovePlacement,
      });
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activeViewId,
    hasAtlas,
    isModalOpen,
    mode,
    onClearSelection,
    onCloseModal,
    onFocusPlacement,
    onOpenWorkspace,
    onRemovePlacement,
    onSaveNow,
    onSelectView,
    onToggleInspector,
    onToggleNavigator,
    selection,
  ]);
}
