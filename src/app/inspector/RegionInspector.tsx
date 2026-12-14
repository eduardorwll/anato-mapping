import { PackagePlus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import {
  getSystemPathLabels,
  searchSystems,
} from "../../packages/anatomy-vocabulary/index";
import type { AtlasDerivedIndexes } from "../../packages/annotation-schema/index";
import type { CanvasMode } from "../../packages/atlas-canvas/index";
import type { InspectorSelection } from "../../packages/atlas-state/index";
import { InspectorShell } from "./InspectorShell";

interface RegionInspectorProps {
  regionId: string;
  mode: CanvasMode;
  expanded: boolean;
  onToggleExpanded: () => void;
  widthPx?: number;
  onWidthChange?: (nextWidth: number) => void;
  onClose: () => void;
  accentToken: string;
  indexes: AtlasDerivedIndexes;
  onSelect: (sel: InspectorSelection, viewIdToActivate?: string) => void;
  onStartCreation: (kind: "region" | "specimen" | "view") => void;
  onRenameRegion: (regionId: string, name: string) => void;
  onMoveRegion: (regionId: string, targetSystemId: string) => void;
  onDeleteRegion: (regionId: string) => void;
}

export function RegionInspector({
  regionId,
  mode,
  expanded,
  onToggleExpanded,
  widthPx,
  onWidthChange,
  onClose,
  accentToken,
  indexes,
  onSelect,
  onStartCreation,
  onRenameRegion,
  onMoveRegion,
  onDeleteRegion,
}: RegionInspectorProps) {
  const region = indexes.regionsById.get(regionId);
  const [nameDraft, setNameDraft] = useState(region?.name ?? "");
  const [systemMoveQuery, setSystemMoveQuery] = useState("");

  const leafSystems = useMemo(
    () => searchSystems(systemMoveQuery, { leavesOnly: true }),
    [systemMoveQuery],
  );

  if (!region) return null;
  const specimens = indexes.specimensByRegionId.get(region.id) ?? [];
  const sysPath = getSystemPathLabels(region.systemId).join(" › ");

  return (
    <InspectorShell
      expanded={expanded}
      onToggleExpanded={onToggleExpanded}
      widthPx={widthPx}
      onWidthChange={onWidthChange}
      onClose={onClose}
      accentToken={accentToken}
      ariaLabel="Painel da região"
      testId="inspector-region-card"
      kicker={`Região · ${sysPath}`}
      title={region.name}
    >
      {mode === "author" && (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (nameDraft.trim()) {
                onRenameRegion(region.id, nameDraft.trim());
              }
            }}
            className="space-y-1.5"
          >
            <label className="block space-y-1">
              <span
                className="text-xs font-medium"
                style={{ color: "var(--color-muted-foreground)" }}
              >
                Nome da Região *
              </span>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  aria-label="Nome da Região"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  className="flex-1 rounded-lg px-3 py-2 text-sm focus:outline-none"
                  style={{
                    backgroundColor: "var(--color-muted)",
                    color: "var(--color-foreground)",
                    border: "1px solid var(--color-border)",
                  }}
                />
                <button
                  type="submit"
                  disabled={
                    !nameDraft.trim() || nameDraft.trim() === region.name
                  }
                  className="btn-tactile cursor-pointer rounded-lg px-3 py-2 text-sm font-medium disabled:opacity-40"
                  style={{
                    backgroundColor: "var(--color-interest)",
                    color: "var(--color-interest-foreground)",
                  }}
                >
                  Aplicar
                </button>
              </div>
            </label>
          </form>

          <div className="space-y-1.5">
            <span
              className="text-xs font-medium"
              style={{ color: "var(--color-muted-foreground)" }}
            >
              Mover para Sistema folha
            </span>
            <input
              type="text"
              aria-label="Filtrar sistema destino"
              value={systemMoveQuery}
              onChange={(e) => setSystemMoveQuery(e.target.value)}
              placeholder="Filtrar sistema (ex.: reprodutor, SNC)..."
              className="w-full rounded-lg px-3 py-1.5 text-sm focus:outline-none"
              style={{
                backgroundColor: "var(--color-muted)",
                color: "var(--color-foreground)",
                border: "1px solid var(--color-border)",
              }}
            />
            <select
              aria-label="Sistema da região"
              value={region.systemId}
              onChange={(e) => {
                if (e.target.value !== region.systemId) {
                  onMoveRegion(region.id, e.target.value);
                }
              }}
              className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none"
              style={{
                backgroundColor: "var(--color-muted)",
                color: "var(--color-foreground)",
                border: "1px solid var(--color-border)",
              }}
            >
              {leafSystems.map((s) => (
                <option key={s.id} value={s.id}>
                  {getSystemPathLabels(s.id).join(" › ")}
                </option>
              ))}
            </select>
          </div>
        </>
      )}

      <div
        className="space-y-2 border-t pt-3.5"
        style={{ borderColor: "var(--color-border)" }}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className="text-xs font-semibold uppercase tracking-wider"
            style={{ color: "var(--color-muted-foreground)" }}
          >
            Peças ({specimens.length})
          </span>
          {mode === "author" && (
            <button
              type="button"
              onClick={() => onStartCreation("specimen")}
              className="btn-tactile inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium"
              style={{
                backgroundColor: "var(--color-interest)",
                color: "var(--color-interest-foreground)",
              }}
            >
              <PackagePlus className="h-4 w-4" />
              Adicionar peça
            </button>
          )}
        </div>

        {specimens.map((spec) => (
          <button
            key={spec.id}
            type="button"
            onClick={() => onSelect({ kind: "specimen", specimenId: spec.id })}
            className="btn-tactile flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left text-sm"
            style={{
              backgroundColor: "var(--color-muted)",
              color: "var(--color-foreground)",
            }}
          >
            <span className="font-medium">{spec.name}</span>
            <span
              className="font-mono text-xs"
              style={{ color: "var(--color-muted-foreground)" }}
            >
              {(indexes.viewsBySpecimenId.get(spec.id) ?? []).length} vistas
            </span>
          </button>
        ))}
      </div>

      {mode === "author" && (
        <div
          className="border-t pt-3.5"
          style={{ borderColor: "var(--color-border)" }}
        >
          <button
            type="button"
            onClick={() => onDeleteRegion(region.id)}
            className="btn-tactile inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium"
            style={{
              backgroundColor: "var(--color-destructive-soft)",
              color: "var(--color-destructive)",
            }}
          >
            <Trash2 className="h-4 w-4" />
            Excluir região
          </button>
        </div>
      )}
    </InspectorShell>
  );
}
