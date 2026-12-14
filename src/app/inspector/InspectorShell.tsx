import { PanelRightClose, PanelRightOpen, X } from "lucide-react";
import { type ReactNode, useCallback } from "react";
import { cssVarForToken } from "../../packages/design-tokens/index";
import { UI_LIMITS } from "../config/ui-config";
import { usePointerResize } from "../hooks/usePointerResize";

const {
  default: DEFAULT_INSPECTOR_WIDTH,
  min: MIN_INSPECTOR_WIDTH,
  max: MAX_INSPECTOR_WIDTH,
} = UI_LIMITS.inspectorWidth;

interface InspectorShellProps {
  expanded: boolean;
  onToggleExpanded: () => void;
  widthPx?: number;
  onWidthChange?: (nextWidth: number) => void;
  onClose: () => void;
  accentToken: string;
  ariaLabel: string;
  closeAriaLabel?: string;
  testId: string;
  kicker: ReactNode;
  title: ReactNode;
  headerActions?: ReactNode;
  children: ReactNode;
}

export function InspectorShell({
  expanded,
  onToggleExpanded,
  widthPx = DEFAULT_INSPECTOR_WIDTH,
  onWidthChange,
  onClose,
  accentToken,
  ariaLabel,
  closeAriaLabel = "Fechar painel",
  testId,
  kicker,
  title,
  headerActions,
  children,
}: InspectorShellProps) {
  const resizeHorizontal = usePointerResize({
    axis: "x",
    direction: -1,
    min: MIN_INSPECTOR_WIDTH,
    max: MAX_INSPECTOR_WIDTH,
  });

  const startHorizontalResize = useCallback(
    (startX: number) => {
      if (!onWidthChange) return;
      resizeHorizontal(startX, widthPx, 1, (next) =>
        onWidthChange(Math.round(next)),
      );
    },
    [onWidthChange, resizeHorizontal, widthPx],
  );

  return (
    <>
      <div
        data-testid="right-panel-toggle-wrap"
        className={`pointer-events-auto absolute right-6 top-5 z-40 rounded-xl transition-all duration-200 ${
          expanded ? "" : "p-1 hud-surface"
        }`}
      >
        <button
          type="button"
          data-testid="right-panel-toggle"
          aria-expanded={expanded}
          aria-label={
            expanded
              ? "Recolher Painel de inspeção"
              : "Expandir Painel de inspeção"
          }
          title={
            expanded
              ? "Recolher Painel de inspeção (])"
              : "Expandir Painel de inspeção (])"
          }
          onClick={onToggleExpanded}
          className="btn-tactile flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors hover:opacity-85"
          style={{
            color: expanded
              ? "var(--color-foreground)"
              : "var(--color-muted-foreground)",
          }}
        >
          {expanded ? (
            <PanelRightClose className="h-5 w-5" />
          ) : (
            <PanelRightOpen className="h-5 w-5" />
          )}
        </button>
      </div>

      <aside
        aria-label={ariaLabel}
        aria-hidden={!expanded}
        inert={!expanded}
        data-testid={testId}
        data-expanded={expanded ? "true" : "false"}
        className="right-floating-panel pointer-events-auto absolute bottom-4 right-4 top-3 z-30 flex flex-col overflow-hidden rounded-2xl text-sm hud-surface"
        style={{ width: `${widthPx}px` }}
      >
        {onWidthChange && (
          <hr
            tabIndex={0}
            aria-orientation="vertical"
            aria-label="Redimensionar largura do painel de inspeção"
            aria-valuemin={MIN_INSPECTOR_WIDTH}
            aria-valuemax={MAX_INSPECTOR_WIDTH}
            aria-valuenow={widthPx}
            data-testid="inspector-horizontal-resizer"
            onPointerDown={(e) => {
              e.preventDefault();
              startHorizontalResize(e.clientX);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft") {
                e.preventDefault();
                onWidthChange(Math.min(MAX_INSPECTOR_WIDTH, widthPx + 16));
              } else if (e.key === "ArrowRight") {
                e.preventDefault();
                onWidthChange(Math.max(MIN_INSPECTOR_WIDTH, widthPx - 16));
              }
            }}
            className="resize-handle-x absolute bottom-0 left-0 top-0 z-20 m-0 h-auto w-2 cursor-col-resize border-0 focus:outline-none"
          />
        )}

        <div
          className="flex items-start justify-between gap-2 border-b py-3.5 pl-4 pr-12"
          style={{ borderColor: "var(--color-border)" }}
        >
          <div className="min-w-0">
            <div
              className="flex items-center gap-1.5 truncate text-xs font-semibold uppercase tracking-wider"
              style={{ color: cssVarForToken(accentToken) }}
            >
              {kicker}
            </div>
            <h2 className="mt-0.5 truncate text-base font-semibold">{title}</h2>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {headerActions}
            <button
              type="button"
              aria-label={closeAriaLabel}
              onClick={onClose}
              className="btn-tactile cursor-pointer rounded-md p-1.5 hover:opacity-80"
              style={{ color: "var(--color-muted-foreground)" }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4 text-sm">
          {children}
        </div>
      </aside>
    </>
  );
}
