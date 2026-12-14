import { ImagePlus, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  getSystemPathLabels,
  getViewTypeById,
} from "../../packages/anatomy-vocabulary/index";
import {
  type AtlasDerivedIndexes,
  type AtlasDocumentV2,
  MAX_VIEWS_PER_SPECIMEN,
} from "../../packages/annotation-schema/index";
import type { CanvasMode } from "../../packages/atlas-canvas/index";
import type { InspectorSelection } from "../../packages/atlas-state/index";
import { InspectorShell } from "./InspectorShell";

interface SpecimenInspectorProps {
  specimenId: string;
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
  onStartCreation: (kind: "region" | "specimen" | "view") => void;
  onRenameSpecimen: (specimenId: string, name: string) => void;
  onMoveSpecimen: (specimenId: string, targetRegionId: string) => void;
  onDeleteSpecimen: (specimenId: string) => void;
}

export function SpecimenInspector({
  specimenId,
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
  onStartCreation,
  onRenameSpecimen,
  onMoveSpecimen,
  onDeleteSpecimen,
}: SpecimenInspectorProps) {
  const specimen = indexes.specimensById.get(specimenId);
  const [nameDraft, setNameDraft] = useState(specimen?.name ?? "");

  if (!specimen) return null;
  const region = indexes.regionsById.get(specimen.regionId);
  const views = indexes.viewsBySpecimenId.get(specimen.id) ?? [];

  return (
    <InspectorShell
      expanded={expanded}
      onToggleExpanded={onToggleExpanded}
      widthPx={widthPx}
      onWidthChange={onWidthChange}
      onClose={onClose}
      accentToken={accentToken}
      ariaLabel="Painel da peça"
      testId="inspector-specimen-card"
      kicker={`Peça · ${region?.name ?? ""}`}
      title={specimen.name}
    >
      {mode === "author" && (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (nameDraft.trim()) {
                onRenameSpecimen(specimen.id, nameDraft.trim());
              }
            }}
            className="space-y-1.5"
          >
            <label className="block space-y-1">
              <span
                className="text-xs font-medium"
                style={{ color: "var(--color-muted-foreground)" }}
              >
                Nome da Peça *
              </span>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  aria-label="Nome da Peça"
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
                    !nameDraft.trim() || nameDraft.trim() === specimen.name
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

          <label className="block space-y-1">
            <span
              className="text-xs font-medium"
              style={{ color: "var(--color-muted-foreground)" }}
            >
              Mover para Região
            </span>
            <select
              aria-label="Região da peça"
              value={specimen.regionId}
              onChange={(e) => {
                if (e.target.value !== specimen.regionId) {
                  onMoveSpecimen(specimen.id, e.target.value);
                }
              }}
              className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none"
              style={{
                backgroundColor: "var(--color-muted)",
                color: "var(--color-foreground)",
                border: "1px solid var(--color-border)",
              }}
            >
              {atlas.regions.map((r) => (
                <option key={r.id} value={r.id}>
                  {getSystemPathLabels(r.systemId).join(" › ")} › {r.name}
                </option>
              ))}
            </select>
          </label>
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
            Vistas ({views.length}/{MAX_VIEWS_PER_SPECIMEN})
          </span>
          {mode === "author" && (
            <button
              type="button"
              disabled={views.length >= MAX_VIEWS_PER_SPECIMEN}
              onClick={() => onStartCreation("view")}
              className="btn-tactile inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium disabled:opacity-40"
              style={{
                backgroundColor: "var(--color-interest)",
                color: "var(--color-interest-foreground)",
              }}
            >
              <ImagePlus className="h-4 w-4" />
              Adicionar vista
            </button>
          )}
        </div>

        {views.length === 0 ? (
          <p
            className="rounded-lg p-2.5 text-xs"
            style={{
              backgroundColor: "var(--color-destructive-soft)",
              color: "var(--color-destructive)",
            }}
          >
            Esta peça precisa de pelo menos 1 vista (até 256).
          </p>
        ) : (
          <div className="space-y-1.5">
            {views.map((v) => {
              const vt = getViewTypeById(v.viewTypeId);
              const count = (indexes.placementsByViewId.get(v.id) ?? []).length;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onSelect({ kind: "view", viewId: v.id }, v.id)}
                  className="btn-tactile flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left text-sm"
                  style={{
                    backgroundColor: "var(--color-muted)",
                    color: "var(--color-foreground)",
                  }}
                >
                  <span className="truncate font-medium">
                    {vt?.label ?? v.viewTypeId}
                  </span>
                  <span
                    className="ml-2 shrink-0 font-mono text-xs"
                    style={{ color: "var(--color-muted-foreground)" }}
                  >
                    {count} pins
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {mode === "author" && (
        <div
          className="border-t pt-3.5"
          style={{ borderColor: "var(--color-border)" }}
        >
          <button
            type="button"
            onClick={() => onDeleteSpecimen(specimen.id)}
            className="btn-tactile inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium"
            style={{
              backgroundColor: "var(--color-destructive-soft)",
              color: "var(--color-destructive)",
            }}
          >
            <Trash2 className="h-4 w-4" />
            Excluir peça
          </button>
        </div>
      )}
    </InspectorShell>
  );
}
