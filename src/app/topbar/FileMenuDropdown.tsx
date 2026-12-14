import { Archive, ChevronDown, FolderOpen, Home, Save } from "lucide-react";
import { useState } from "react";

interface FileMenuDropdownProps {
  hasWorkspace: boolean;
  onOpenWorkspace: () => void;
  onSaveManifest: () => void;
  onExportSiteZip: () => void;
  onGoHome: () => void;
}

export function FileMenuDropdown({
  hasWorkspace,
  onOpenWorkspace,
  onSaveManifest,
  onExportSiteZip,
  onGoHome,
}: FileMenuDropdownProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="btn-tactile inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-sm font-medium"
        style={{
          backgroundColor: open
            ? "var(--color-interest-soft)"
            : "var(--color-muted)",
          color: open ? "var(--color-interest)" : "var(--color-foreground)",
          border: open
            ? "1px solid var(--color-interest-border)"
            : "1px solid var(--color-border)",
        }}
      >
        Arquivo
        <ChevronDown
          className="h-4 w-4 transition-transform duration-200"
          style={{
            transform: open ? "rotate(180deg)" : "rotate(0deg)",
          }}
        />
      </button>

      {open && (
        <div className="animate-popover-down absolute left-0 top-full mt-1.5 w-60 rounded-xl p-1.5 text-sm hud-surface">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onOpenWorkspace();
            }}
            className="btn-tactile flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left hover:opacity-80"
          >
            <FolderOpen className="h-4 w-4 shrink-0" />
            Abrir / Criar Workspace
          </button>

          {hasWorkspace && (
            <>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onSaveManifest();
                }}
                className="btn-tactile flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left hover:opacity-80"
              >
                <Save className="h-4 w-4 shrink-0" />
                Salvar
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onExportSiteZip();
                }}
                className="btn-tactile flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left hover:opacity-80"
              >
                <Archive className="h-4 w-4 shrink-0" />
                Exportar (.zip)
              </button>
              <div
                className="my-1 border-t"
                style={{ borderColor: "var(--color-border)" }}
              />
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onGoHome();
                }}
                className="btn-tactile flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left hover:opacity-80"
              >
                <Home className="h-4 w-4 shrink-0" />
                Menu Inicial
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
