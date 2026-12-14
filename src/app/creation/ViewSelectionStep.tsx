import { Check, FolderOpen, Image as ImageIcon } from "lucide-react";
import { useMemo, useState } from "react";
import {
  normalizeSearchText,
  searchViewTypes,
} from "../../packages/anatomy-vocabulary/index";
import { STAGING_DIR_NAME } from "../../packages/annotation-schema/index";
import { computeViewRelPath } from "../../packages/atlas-hierarchy/index";
import type { CreationFlowEvent } from "../../packages/atlas-state/index";

export interface FlatStagingFile {
  relativePath: string;
  name: string;
  mimeType: string;
}

interface ViewSelectionStepProps {
  viewTypeId: string | null;
  selectedStagingPath: string | null;
  flatStaging: FlatStagingFile[];
  previewUrl: string | null;
  systemId: string | undefined;
  regionFolderSlug: string | undefined;
  specimenFolderSlug: string | undefined;
  onDispatch: (event: CreationFlowEvent) => void;
}

export function ViewSelectionStep({
  viewTypeId,
  selectedStagingPath,
  flatStaging,
  previewUrl,
  systemId,
  regionFolderSlug,
  specimenFolderSlug,
  onDispatch,
}: ViewSelectionStepProps) {
  const [viewQuery, setViewQuery] = useState("");
  const [stagingQuery, setStagingQuery] = useState("");

  const matchingViewTypes = useMemo(
    () => searchViewTypes(viewQuery),
    [viewQuery],
  );
  const matchingStagingFiles = useMemo(() => {
    const q = normalizeSearchText(stagingQuery);
    if (!q) return flatStaging;
    return flatStaging.filter(
      (f) =>
        normalizeSearchText(f.name).includes(q) ||
        normalizeSearchText(f.relativePath).includes(q),
    );
  }, [flatStaging, stagingQuery]);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="space-y-2">
        <div className="block text-xs font-semibold">
          Tipo de Vista (Vistas.md) *
        </div>
        <input
          type="text"
          aria-label="Buscar tipo de vista"
          value={viewQuery}
          onChange={(e) => setViewQuery(e.target.value)}
          placeholder="Buscar vista (ex.: ventral, interna)..."
          className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none"
          style={{
            backgroundColor: "var(--color-muted)",
            color: "var(--color-foreground)",
            border: "1px solid var(--color-border)",
          }}
        />
        <div
          className="max-h-56 space-y-0.5 overflow-y-auto rounded-lg border p-1.5"
          style={{ borderColor: "var(--color-border)" }}
        >
          {matchingViewTypes.map((vt) => {
            const active = viewTypeId === vt.id;
            return (
              <button
                key={vt.id}
                type="button"
                onClick={() =>
                  onDispatch({ type: "SET_VIEW_TYPE", viewTypeId: vt.id })
                }
                className="btn-tactile flex w-full cursor-pointer items-center justify-between rounded-md px-2.5 py-1.5 text-left text-sm"
                style={{
                  backgroundColor: active
                    ? "var(--color-interest-soft)"
                    : "transparent",
                  color: active
                    ? "var(--color-interest)"
                    : "var(--color-foreground)",
                }}
              >
                <span className="truncate">{vt.label}</span>
                {active && <Check className="h-4 w-4 shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <div className="block text-xs font-semibold">
          Imagem da Pasta de origem *
        </div>
        <input
          type="text"
          aria-label="Buscar foto na pasta de origem"
          value={stagingQuery}
          onChange={(e) => setStagingQuery(e.target.value)}
          placeholder="Filtrar fotos na pasta de origem..."
          className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none"
          style={{
            backgroundColor: "var(--color-muted)",
            color: "var(--color-foreground)",
            border: "1px solid var(--color-border)",
          }}
        />
        <div
          className="max-h-32 space-y-0.5 overflow-y-auto rounded-lg border p-1.5"
          style={{ borderColor: "var(--color-border)" }}
        >
          {matchingStagingFiles.length === 0 ? (
            <p
              className="p-2 text-center text-xs"
              style={{ color: "var(--color-muted-foreground)" }}
            >
              Nenhuma foto disponível na Pasta de origem.
            </p>
          ) : (
            matchingStagingFiles.map((file) => {
              const active = selectedStagingPath === file.relativePath;
              return (
                <button
                  key={file.relativePath}
                  type="button"
                  onClick={() =>
                    onDispatch({
                      type: "SET_STAGING_PATH",
                      path: file.relativePath,
                    })
                  }
                  className="btn-tactile flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-sm"
                  style={{
                    backgroundColor: active
                      ? "var(--color-interest-soft)"
                      : "transparent",
                    color: active
                      ? "var(--color-interest)"
                      : "var(--color-foreground)",
                  }}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <FolderOpen className="h-4 w-4 shrink-0" />
                    <span className="truncate">
                      {file.relativePath.replace(`${STAGING_DIR_NAME}/`, "")}
                    </span>
                  </span>
                  {active && <Check className="h-4 w-4 shrink-0" />}
                </button>
              );
            })
          )}
        </div>

        <div
          data-testid="creation-view-preview"
          className="flex h-32 items-center justify-center overflow-hidden rounded-lg border"
          style={{
            backgroundColor: "var(--color-canvas)",
            borderColor: "var(--color-border)",
          }}
        >
          {previewUrl ? (
            <img
              src={previewUrl}
              alt="Pré-visualização da vista"
              className="h-full w-full object-contain"
            />
          ) : (
            <span
              className="flex items-center gap-2 text-xs"
              style={{ color: "var(--color-muted-foreground)" }}
            >
              <ImageIcon className="h-4 w-4" />
              Selecione uma imagem para pré-visualizar
            </span>
          )}
        </div>

        {selectedStagingPath &&
          systemId &&
          regionFolderSlug &&
          specimenFolderSlug && (
            <p
              className="truncate font-mono text-xs"
              style={{ color: "var(--color-muted-foreground)" }}
            >
              Mover para:{" "}
              {computeViewRelPath(
                systemId,
                regionFolderSlug,
                specimenFolderSlug,
                selectedStagingPath.split("/").pop() ?? "foto",
              )}
            </p>
          )}
      </div>
    </div>
  );
}
