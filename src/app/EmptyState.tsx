import { Clock, FolderOpen, History, Layers, Trash2 } from "lucide-react";
import type { RecentWorkspaceEntry } from "../packages/annotation-schema/index";

interface EmptyStateProps {
  isDragging: boolean;
  recentWorkspaces: ReadonlyArray<RecentWorkspaceEntry>;
  onOpenWorkspace: () => void;
  onOpenRecentWorkspace: (entry: RecentWorkspaceEntry) => void;
  onRemoveRecentWorkspace: (workspaceRoot: string) => void;
}

export function EmptyState({
  isDragging,
  recentWorkspaces,
  onOpenWorkspace,
  onOpenRecentWorkspace,
  onRemoveRecentWorkspace,
}: EmptyStateProps) {
  return (
    <div
      className="flex h-full w-full items-center justify-center p-6"
      style={{ backgroundColor: "var(--color-canvas)" }}
    >
      <div
        className="flex w-full max-w-lg flex-col gap-5 rounded-2xl border-2 border-dashed p-7 transition-colors"
        style={{
          backgroundColor: isDragging
            ? "var(--color-interest-soft)"
            : "var(--color-card)",
          borderColor: isDragging
            ? "var(--color-interest)"
            : "var(--color-border-strong)",
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-xl"
            style={{
              backgroundColor: "var(--color-interest-soft)",
              color: "var(--color-interest)",
              border: "1px solid var(--color-interest-border)",
            }}
          >
            <Layers className="h-6 w-6" />
          </div>

          <button
            type="button"
            onClick={onOpenWorkspace}
            className="btn-tactile flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-3 text-base font-medium"
            style={{
              backgroundColor: "var(--color-interest)",
              color: "var(--color-interest-foreground)",
            }}
          >
            <FolderOpen className="h-5 w-5" />
            Abrir / Criar Workspace
          </button>
        </div>

        <div
          className="space-y-2.5 border-t pt-4"
          style={{ borderColor: "var(--color-border)" }}
        >
          <div
            className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider"
            style={{ color: "var(--color-muted-foreground)" }}
          >
            <History className="h-4 w-4" />
            <span>Workspaces recentes</span>
          </div>

          {recentWorkspaces.length === 0 ? (
            <p
              className="rounded-lg px-3 py-4 text-center text-sm"
              style={{
                backgroundColor: "var(--color-muted)",
                color: "var(--color-muted-foreground)",
              }}
            >
              Nenhum workspace recente no histórico.
            </p>
          ) : (
            <div
              data-testid="recent-workspaces-list"
              className="max-h-64 space-y-2 overflow-y-auto pr-0.5"
            >
              {recentWorkspaces.map((entry) => (
                <div
                  key={entry.workspaceRoot}
                  className="flex items-center justify-between gap-2.5 rounded-xl border p-3"
                  style={{
                    backgroundColor: "var(--color-muted)",
                    borderColor: "var(--color-border)",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => onOpenRecentWorkspace(entry)}
                    className="btn-tactile min-w-0 flex-1 cursor-pointer text-left hover:opacity-85"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold">
                        {entry.workspaceName}
                      </span>
                      <span
                        className="shrink-0 font-mono text-xs"
                        style={{ color: "var(--color-interest)" }}
                      >
                        {entry.viewCount} vistas · {entry.pinCount} pins
                      </span>
                    </div>
                    <div
                      className="mt-1 flex items-center gap-2 text-xs"
                      style={{ color: "var(--color-muted-foreground)" }}
                    >
                      <span className="truncate font-mono">
                        {entry.workspaceRoot}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {new Date(entry.lastOpenedAt).toLocaleDateString(
                          "pt-BR",
                        )}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    aria-label={`Remover ${entry.workspaceName} do histórico`}
                    title="Remover do histórico"
                    onClick={() => onRemoveRecentWorkspace(entry.workspaceRoot)}
                    className="btn-tactile flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg hover:opacity-80"
                    style={{
                      backgroundColor: "var(--color-destructive-soft)",
                      color: "var(--color-destructive)",
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
