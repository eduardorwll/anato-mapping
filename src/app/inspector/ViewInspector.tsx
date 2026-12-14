import { Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import {
  getViewTypeById,
  searchViewTypes,
} from "../../packages/anatomy-vocabulary/index";
import type {
  AtlasDerivedIndexes,
  AtlasDocumentV2,
} from "../../packages/annotation-schema/index";
import type { CanvasMode } from "../../packages/atlas-canvas/index";
import type { InspectorSelection } from "../../packages/atlas-state/index";
import { InspectorShell } from "./InspectorShell";

interface ViewInspectorProps {
  viewId: string;
  mode: CanvasMode;
  expanded: boolean;
  onToggleExpanded: () => void;
  widthPx?: number;
  onWidthChange?: (nextWidth: number) => void;
  onClose: () => void;
  accentToken: string;
  atlas: AtlasDocumentV2;
  indexes: AtlasDerivedIndexes;
  onSelect: (sel: InspectorSelection, viewIdToActivate?: string) => void;
  onUpdateViewType: (viewId: string, viewTypeId: string) => void;
  onMoveView: (viewId: string, targetSpecimenId: string) => void;
  onDeleteView: (viewId: string) => void;
}

export function ViewInspector({
  viewId,
  mode,
  expanded,
  onToggleExpanded,
  widthPx,
  onWidthChange,
  onClose,
  accentToken,
  atlas,
  indexes,
  onSelect,
  onUpdateViewType,
  onMoveView,
  onDeleteView,
}: ViewInspectorProps) {
  const [viewTypeQuery, setViewTypeQuery] = useState("");

  const matchingViewTypes = useMemo(
    () => searchViewTypes(viewTypeQuery),
    [viewTypeQuery],
  );

  const view = indexes.viewsById.get(viewId);
  if (!view) return null;
  const specimen = indexes.specimensById.get(view.specimenId);
  const region = specimen
    ? indexes.regionsById.get(specimen.regionId)
    : undefined;
  const viewVocab = getViewTypeById(view.viewTypeId);
  const placements = indexes.placementsByViewId.get(view.id) ?? [];

  return (
    <InspectorShell
      expanded={expanded}
      onToggleExpanded={onToggleExpanded}
      widthPx={widthPx}
      onWidthChange={onWidthChange}
      onClose={onClose}
      accentToken={accentToken}
      ariaLabel="Painel da vista"
      testId="inspector-view-card"
      kicker={`Vista · ${region?.name ?? ""} › ${specimen?.name ?? ""}`}
      title={viewVocab?.label ?? view.viewTypeId}
    >
      <dl
        className="grid grid-cols-[88px_1fr] gap-y-1.5 text-xs"
        style={{ borderColor: "var(--color-border)" }}
      >
        <dt style={{ color: "var(--color-muted-foreground)" }}>Arquivo</dt>
        <dd className="truncate font-mono">{view.imageFileName}</dd>
        <dt style={{ color: "var(--color-muted-foreground)" }}>Caminho</dt>
        <dd className="truncate font-mono">{view.relativePath}</dd>
        {view.width > 0 && (
          <>
            <dt style={{ color: "var(--color-muted-foreground)" }}>
              Dimensões
            </dt>
            <dd className="font-mono">
              {view.width}×{view.height}
            </dd>
          </>
        )}
      </dl>

      {mode === "author" && (
        <>
          <div className="space-y-1.5">
            <span
              className="text-xs font-medium"
              style={{ color: "var(--color-muted-foreground)" }}
            >
              Alterar nomenclatura da Vista
            </span>
            <input
              type="text"
              aria-label="Filtrar nomenclatura da vista"
              value={viewTypeQuery}
              onChange={(e) => setViewTypeQuery(e.target.value)}
              placeholder="Buscar (ex.: ventral, interna)..."
              className="w-full rounded-lg px-3 py-1.5 text-sm focus:outline-none"
              style={{
                backgroundColor: "var(--color-muted)",
                color: "var(--color-foreground)",
                border: "1px solid var(--color-border)",
              }}
            />
            <select
              aria-label="Tipo da vista"
              value={view.viewTypeId}
              onChange={(e) => onUpdateViewType(view.id, e.target.value)}
              className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none"
              style={{
                backgroundColor: "var(--color-muted)",
                color: "var(--color-foreground)",
                border: "1px solid var(--color-border)",
              }}
            >
              {matchingViewTypes.map((vt) => (
                <option key={vt.id} value={vt.id}>
                  {vt.label}
                </option>
              ))}
            </select>
          </div>

          <label className="block space-y-1">
            <span
              className="text-xs font-medium"
              style={{ color: "var(--color-muted-foreground)" }}
            >
              Mover vista para Peça
            </span>
            <select
              aria-label="Peça da vista"
              value={view.specimenId}
              onChange={(e) => {
                if (e.target.value !== view.specimenId) {
                  onMoveView(view.id, e.target.value);
                }
              }}
              className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none"
              style={{
                backgroundColor: "var(--color-muted)",
                color: "var(--color-foreground)",
                border: "1px solid var(--color-border)",
              }}
            >
              {atlas.specimens.map((s) => {
                const reg = indexes.regionsById.get(s.regionId);
                return (
                  <option key={s.id} value={s.id}>
                    {reg?.name} › {s.name}
                  </option>
                );
              })}
            </select>
          </label>
        </>
      )}

      <div
        className="space-y-1.5 border-t pt-3.5"
        style={{ borderColor: "var(--color-border)" }}
      >
        <div
          className="text-xs font-semibold uppercase tracking-wider"
          style={{ color: "var(--color-muted-foreground)" }}
        >
          Pins nesta vista ({placements.length})
        </div>
        {placements.length === 0 ? (
          <p
            className="text-xs"
            style={{ color: "var(--color-muted-foreground)" }}
          >
            Clique na imagem no canvas para criar ou reutilizar um pin.
          </p>
        ) : (
          placements.map((pl, idx) => {
            const pin = indexes.pinsById.get(pl.pinId);
            if (!pin) return null;
            return (
              <button
                key={pl.id}
                type="button"
                onClick={() =>
                  onSelect({
                    kind: "pin",
                    viewId: view.id,
                    placementId: pl.id,
                    pinId: pin.id,
                  })
                }
                className="btn-tactile flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left text-sm"
                style={{
                  backgroundColor: "var(--color-muted)",
                  color: "var(--color-foreground)",
                }}
              >
                <span className="truncate font-medium">
                  #{idx + 1} {pin.name}
                </span>
                <span
                  className="ml-2 font-mono text-xs"
                  style={{ color: "var(--color-muted-foreground)" }}
                >
                  {pl.x.toFixed(0)}%,{pl.y.toFixed(0)}%
                </span>
              </button>
            );
          })
        )}
      </div>

      {mode === "author" && (
        <div
          className="border-t pt-3.5"
          style={{ borderColor: "var(--color-border)" }}
        >
          <button
            type="button"
            onClick={() => onDeleteView(view.id)}
            className="btn-tactile inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium"
            style={{
              backgroundColor: "var(--color-destructive-soft)",
              color: "var(--color-destructive)",
            }}
          >
            <Trash2 className="h-4 w-4" />
            Excluir vista
          </button>
        </div>
      )}
    </InspectorShell>
  );
}
