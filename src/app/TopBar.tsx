import { Save } from "lucide-react";
import type {
  AtlasDerivedIndexes,
  AtlasDocumentV2,
} from "../packages/annotation-schema/index";
import type { CanvasMode } from "../packages/atlas-canvas/index";
import type { ThemeId } from "../packages/design-tokens/index";
import { AsclepiusLogo } from "./AsclepiusLogo";
import { ThemeSwitch } from "./ThemeSwitch";
import { FileMenuDropdown } from "./topbar/FileMenuDropdown";
import {
  GlobalSearchBar,
  type GlobalSearchResult,
} from "./topbar/GlobalSearchBar";

export type { GlobalSearchResult };

interface TopBarProps {
  mode: CanvasMode;
  onModeChange: (mode: CanvasMode) => void;
  hasWorkspace: boolean;
  isSaving: boolean;
  atlas: AtlasDocumentV2 | null;
  indexes: AtlasDerivedIndexes | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectSearchResult: (result: GlobalSearchResult) => void;
  onOpenWorkspace: () => void;
  onGoHome: () => void;
  onSaveManifest: () => void;
  onExportSiteZip: () => void;
  theme: ThemeId;
  onToggleTheme: () => void;
}

export function TopBar({
  mode,
  onModeChange,
  hasWorkspace,
  isSaving,
  atlas,
  indexes,
  searchQuery,
  onSearchChange,
  onSelectSearchResult,
  onOpenWorkspace,
  onGoHome,
  onSaveManifest,
  onExportSiteZip,
  theme,
  onToggleTheme,
}: TopBarProps) {
  return (
    <header
      className="relative z-40 flex shrink-0 items-center justify-between gap-3 border-b px-3"
      style={{
        height: "var(--topbar-height)",
        backgroundColor: "var(--color-background)",
        borderColor: "var(--color-border)",
      }}
    >
      <div className="flex items-center gap-2.5">
        <div
          data-testid="brand-capsule"
          role="img"
          aria-label="Anato Mapping"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
          style={{
            backgroundColor: "var(--color-interest-soft)",
            color: "var(--color-interest)",
            border: "1px solid var(--color-interest-border)",
          }}
        >
          <AsclepiusLogo className="h-5 w-5" />
        </div>

        <FileMenuDropdown
          hasWorkspace={hasWorkspace}
          onOpenWorkspace={onOpenWorkspace}
          onSaveManifest={onSaveManifest}
          onExportSiteZip={onExportSiteZip}
          onGoHome={onGoHome}
        />

        {hasWorkspace && (
          <div
            className="relative grid grid-cols-2 rounded-lg p-0.5"
            style={{
              backgroundColor: "var(--color-muted)",
              border: "1px solid var(--color-border)",
            }}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0.5 left-0.5 top-0.5 w-[calc(50%-2px)] rounded-md transition-transform duration-200 ease-out"
              style={{
                backgroundColor: "var(--color-interest)",
                transform:
                  mode === "visualize" ? "translateX(100%)" : "translateX(0%)",
              }}
            />
            <button
              type="button"
              onClick={() => onModeChange("author")}
              className="relative z-10 cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium transition-colors duration-150"
              style={{
                color:
                  mode === "author"
                    ? "var(--color-interest-foreground)"
                    : "var(--color-muted-foreground)",
              }}
            >
              Mapeamento
            </button>
            <button
              type="button"
              onClick={() => onModeChange("visualize")}
              className="relative z-10 cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium transition-colors duration-150"
              style={{
                color:
                  mode === "visualize"
                    ? "var(--color-interest-foreground)"
                    : "var(--color-muted-foreground)",
              }}
            >
              Visualização
            </button>
          </div>
        )}
      </div>

      {hasWorkspace && (
        <GlobalSearchBar
          atlas={atlas}
          indexes={indexes}
          searchQuery={searchQuery}
          onSearchChange={onSearchChange}
          onSelectSearchResult={onSelectSearchResult}
        />
      )}

      <div className="flex items-center gap-2.5">
        {hasWorkspace && atlas && (
          <>
            <span
              className="hidden items-center gap-1.5 font-mono text-xs md:inline-flex"
              style={{ color: "var(--color-muted-foreground)" }}
            >
              <strong style={{ color: "var(--color-foreground)" }}>
                {atlas.views.length}
              </strong>{" "}
              vistas ·{" "}
              <strong style={{ color: "var(--color-foreground)" }}>
                {atlas.pins.length}
              </strong>{" "}
              pins
            </span>

            <button
              type="button"
              onClick={onSaveManifest}
              disabled={isSaving}
              title="Salvar atlas.json (Ctrl+S)"
              className="btn-tactile inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-sm font-medium hover:opacity-90 disabled:opacity-60"
              style={{
                backgroundColor: "var(--color-interest)",
                color: "var(--color-interest-foreground)",
              }}
            >
              <Save className="h-4 w-4" />
              {isSaving ? "Salvando..." : "Salvar"}
            </button>
          </>
        )}

        <ThemeSwitch theme={theme} onToggle={onToggleTheme} />
      </div>
    </header>
  );
}
