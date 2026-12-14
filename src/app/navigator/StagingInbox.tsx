import { ChevronRight, FolderOpen, Image as ImageIcon } from "lucide-react";
import { memo, useCallback, useMemo, useState } from "react";
import { normalizeSearchText } from "../../packages/anatomy-vocabulary/index";
import { getFormatBadge } from "../../packages/annotation-schema/formats";
import type { StagingEntry } from "../../packages/annotation-schema/index";
import type { DragSource } from "../../packages/atlas-hierarchy/index";

interface StagingInboxProps {
  staging: StagingEntry[];
  onIngestFolder: () => void;
  onIngestImages: () => void;
  onDragStartSource: (source: DragSource) => void;
  onDragEnd: () => void;
  onPreviewStagingFile: (entry: StagingEntry) => void;
}

function filterStagingTree(
  entries: StagingEntry[],
  normQuery: string,
): StagingEntry[] {
  if (!normQuery) return entries;
  const out: StagingEntry[] = [];
  for (const entry of entries) {
    if (entry.kind === "file") {
      if (
        normalizeSearchText(entry.name).includes(normQuery) ||
        normalizeSearchText(entry.relativePath).includes(normQuery)
      ) {
        out.push(entry);
      }
    } else {
      const dirMatch = normalizeSearchText(entry.name).includes(normQuery);
      const filteredChildren = dirMatch
        ? entry.children
        : filterStagingTree(entry.children, normQuery);
      if (dirMatch || filteredChildren.length > 0) {
        out.push({ ...entry, children: filteredChildren });
      }
    }
  }
  return out;
}

function countStagingFiles(entries: StagingEntry[]): number {
  let count = 0;
  for (const e of entries) {
    if (e.kind === "file") count += 1;
    else count += countStagingFiles(e.children);
  }
  return count;
}

function findFirstStagingImage(entry: StagingEntry): StagingEntry | null {
  if (entry.kind === "file") return entry;
  for (const child of entry.children) {
    const found = findFirstStagingImage(child);
    if (found) return found;
  }
  return null;
}

export const StagingInbox = memo(function StagingInbox({
  staging,
  onIngestFolder,
  onIngestImages,
  onDragStartSource,
  onDragEnd,
  onPreviewStagingFile,
}: StagingInboxProps) {
  const [stagingQuery, setStagingQuery] = useState("");
  const [collapsedDirs, setCollapsedDirs] = useState<Set<string>>(
    () => new Set(),
  );

  const toggleDirCollapse = useCallback((id: string) => {
    setCollapsedDirs((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const filteredStaging = useMemo(
    () => filterStagingTree(staging, normalizeSearchText(stagingQuery)),
    [staging, stagingQuery],
  );
  const stagingFileCount = useMemo(() => countStagingFiles(staging), [staging]);

  const renderStagingNodes = (
    entries: StagingEntry[],
    depth: number,
  ): React.ReactNode =>
    entries.map((entry) => {
      if (entry.kind === "directory") {
        const isOpen = !collapsedDirs.has(entry.id);
        const firstImage = findFirstStagingImage(entry);
        return (
          <div key={entry.id}>
            {/* biome-ignore lint/a11y/noStaticElementInteractions: HTML5 drag-and-drop row wrapper; collapse toggle inside is a native button */}
            <div
              draggable
              data-testid={`staging-dir-${entry.relativePath}`}
              onDragStart={(e) => {
                e.stopPropagation();
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", entry.relativePath);
                onDragStartSource({
                  kind: "staging-directory",
                  relativePath: entry.relativePath,
                  name: entry.name,
                  firstImagePath: firstImage?.relativePath ?? null,
                });
              }}
              onDragEnd={onDragEnd}
              className="flex cursor-grab items-center gap-1 rounded-lg py-1.5 pr-2 text-left text-sm font-medium hover:opacity-90 active:cursor-grabbing"
              style={{
                paddingLeft: `${8 + depth * 14}px`,
                color: "var(--color-foreground)",
              }}
            >
              <button
                type="button"
                aria-label={
                  isOpen ? `Recolher ${entry.name}` : `Expandir ${entry.name}`
                }
                onClick={() => toggleDirCollapse(entry.id)}
                className="flex flex-1 cursor-pointer items-center gap-2 text-left"
              >
                <ChevronRight
                  data-open={isOpen ? "true" : "false"}
                  className="chevron-rotate h-4 w-4 shrink-0"
                />
                <FolderOpen
                  className="h-4 w-4 shrink-0"
                  style={{ color: "var(--color-interest)" }}
                />
                <span className="truncate">{entry.name}</span>
              </button>
            </div>
            {isOpen && renderStagingNodes(entry.children, depth + 1)}
          </div>
        );
      }

      return (
        // biome-ignore lint/a11y/noStaticElementInteractions: HTML5 drag-and-drop row wrapper; preview trigger inside is a native button
        <div
          key={entry.id}
          draggable
          data-testid={`staging-file-${entry.relativePath}`}
          onDragStart={(e) => {
            e.stopPropagation();
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", entry.relativePath);
            onDragStartSource({
              kind: "staging-file",
              relativePath: entry.relativePath,
              fileName: entry.name,
              mimeType: entry.mimeType ?? "image/png",
            });
          }}
          onDragEnd={onDragEnd}
          className="flex cursor-grab items-center justify-between gap-2 rounded-lg py-1.5 pr-2 text-sm active:cursor-grabbing"
          style={{
            paddingLeft: `${14 + depth * 14}px`,
            color: "var(--color-foreground)",
          }}
        >
          <button
            type="button"
            onClick={() => onPreviewStagingFile(entry)}
            className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left hover:opacity-85"
            title={`Pré-visualizar ${entry.name} (arraste para Sistema, Região ou Peça)`}
          >
            <ImageIcon
              className="h-4 w-4 shrink-0"
              style={{ color: "var(--color-muted-foreground)" }}
            />
            <span className="truncate">{entry.name}</span>
          </button>
          <span
            className="shrink-0 rounded px-1.5 py-0.5 font-mono text-xs"
            style={{
              backgroundColor: "var(--color-muted)",
              color: "var(--color-muted-foreground)",
            }}
          >
            {getFormatBadge(entry.name)}
          </span>
        </div>
      );
    });

  return (
    <section
      aria-label="Pasta de origem"
      data-testid="quadrant-staging"
      className="flex min-h-0 flex-1 flex-col"
    >
      <div
        className="flex items-center justify-between gap-2 border-b px-3 py-2"
        style={{ borderColor: "var(--color-border)" }}
      >
        <span className="flex min-w-0 items-center gap-2 text-sm font-semibold">
          <FolderOpen
            className="h-4 w-4 shrink-0"
            style={{ color: "var(--color-interest)" }}
          />
          <span className="truncate">Pasta de origem</span>
          <span
            className="font-mono text-xs font-normal"
            style={{ color: "var(--color-muted-foreground)" }}
          >
            {stagingFileCount}
          </span>
        </span>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onIngestFolder}
            className="btn-tactile cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium"
            style={{
              backgroundColor: "var(--color-muted)",
              color: "var(--color-foreground)",
              border: "1px solid var(--color-border)",
            }}
          >
            + Pasta
          </button>
          <button
            type="button"
            onClick={onIngestImages}
            className="btn-tactile cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium"
            style={{
              backgroundColor: "var(--color-muted)",
              color: "var(--color-foreground)",
              border: "1px solid var(--color-border)",
            }}
          >
            + Fotos
          </button>
        </div>
      </div>

      <div className="px-2.5 pt-2">
        <input
          type="text"
          aria-label="Filtrar pasta de origem"
          value={stagingQuery}
          onChange={(e) => setStagingQuery(e.target.value)}
          placeholder="Buscar na pasta de origem..."
          className="w-full rounded-lg px-2.5 py-1.5 text-sm focus:outline-none"
          style={{
            backgroundColor: "var(--color-muted)",
            color: "var(--color-foreground)",
            border: "1px solid var(--color-border)",
          }}
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
        {filteredStaging.length === 0 ? (
          <p
            className="px-2 py-4 text-center text-xs"
            style={{ color: "var(--color-muted-foreground)" }}
          >
            Nenhuma foto na pasta de origem. Importe uma pasta ou fotos acima.
          </p>
        ) : (
          renderStagingNodes(filteredStaging, 0)
        )}
      </div>
    </section>
  );
});
