import { Crosshair, Trash2 } from "lucide-react";
import { useState } from "react";
import { getViewTypeById } from "../../packages/anatomy-vocabulary/index";
import type {
  AtlasDerivedIndexes,
  PinDefinition,
  PinPlacement,
  UpdatePinInput,
} from "../../packages/annotation-schema/index";
import type { InspectorSelection } from "../../packages/atlas-state/index";
import { cssVarForToken } from "../../packages/design-tokens/index";
import { clampPercent } from "../../packages/viewport-math/index";
import { InspectorShell } from "./InspectorShell";

interface PinAuthorInspectorProps {
  pin: PinDefinition;
  placement: PinPlacement;
  sharedPlacements: readonly PinPlacement[];
  expanded: boolean;
  onToggleExpanded: () => void;
  widthPx?: number;
  onWidthChange?: (nextWidth: number) => void;
  onClose: () => void;
  accentToken: string;
  indexes: AtlasDerivedIndexes;
  onSelect: (sel: InspectorSelection, viewIdToActivate?: string) => void;
  onUpdatePinDef: (pinId: string, patch: UpdatePinInput) => void;
  onUpdatePlacementCoords: (
    placementId: string,
    coords: { x: number; y: number },
  ) => void;
  onFocusPlacement: (placementId: string) => void;
  onRemovePlacementFromView: (placementId: string) => void;
  onDeletePinGlobally: (pinId: string) => void;
}

export function PinAuthorInspector({
  pin,
  placement,
  sharedPlacements,
  expanded,
  onToggleExpanded,
  widthPx,
  onWidthChange,
  onClose,
  accentToken,
  indexes,
  onSelect,
  onUpdatePinDef,
  onUpdatePlacementCoords,
  onFocusPlacement,
  onRemovePlacementFromView,
  onDeletePinGlobally,
}: PinAuthorInspectorProps) {
  const [nameDraft, setNameDraft] = useState(pin.name);
  const [nameError, setNameError] = useState<string | null>(null);
  const [synonymsDraft, setSynonymsDraft] = useState(pin.synonyms.join(", "));

  return (
    <InspectorShell
      expanded={expanded}
      onToggleExpanded={onToggleExpanded}
      widthPx={widthPx}
      onWidthChange={onWidthChange}
      onClose={onClose}
      closeAriaLabel="Fechar inspetor"
      accentToken={accentToken}
      ariaLabel="Editor do pin"
      testId="authoring-inspector-card"
      kicker={
        <>
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: cssVarForToken(accentToken) }}
          />
          <span>
            Pin · {sharedPlacements.length}{" "}
            {sharedPlacements.length === 1 ? "vista" : "vistas"}
          </span>
        </>
      }
      title={pin.name}
      headerActions={
        <button
          type="button"
          aria-label="Focar pin"
          title="Focar (F)"
          onClick={() => onFocusPlacement(placement.id)}
          className="btn-tactile cursor-pointer rounded-md p-1.5 hover:opacity-80"
          style={{ color: "var(--color-interest)" }}
        >
          <Crosshair className="h-4 w-4" />
        </button>
      }
    >
      {/* 1. Nome (único campo obrigatório) */}
      <label className="block space-y-1">
        <span
          className="text-xs font-medium"
          style={{ color: "var(--color-muted-foreground)" }}
        >
          Nome <span style={{ color: "var(--color-destructive)" }}>*</span>
        </span>
        <input
          type="text"
          aria-label="Nome do pin"
          value={nameDraft}
          onChange={(e) => {
            const next = e.target.value;
            setNameDraft(next);
            if (!next.trim()) {
              setNameError("O nome do pin é obrigatório.");
            } else {
              setNameError(null);
              onUpdatePinDef(pin.id, { name: next });
            }
          }}
          placeholder="Nome obrigatório"
          className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none"
          style={{
            backgroundColor: "var(--color-muted)",
            color: "var(--color-foreground)",
            border: nameError
              ? "1px solid var(--color-destructive)"
              : "1px solid var(--color-border)",
          }}
        />
        {nameError && (
          <p
            role="alert"
            className="text-xs"
            style={{ color: "var(--color-destructive)" }}
          >
            {nameError}
          </p>
        )}
      </label>

      {/* 2. Descrição (opcional) */}
      <label className="block space-y-1">
        <span
          className="text-xs font-medium"
          style={{ color: "var(--color-muted-foreground)" }}
        >
          Descrição
        </span>
        <textarea
          aria-label="Descrição do pin"
          rows={3}
          value={pin.description ?? ""}
          onChange={(e) =>
            onUpdatePinDef(pin.id, { description: e.target.value })
          }
          placeholder="Descrição anatômica (opcional)"
          className="w-full resize-none rounded-lg px-3 py-2 text-sm focus:outline-none"
          style={{
            backgroundColor: "var(--color-muted)",
            color: "var(--color-foreground)",
            border: "1px solid var(--color-border)",
          }}
        />
      </label>

      {/* 3. Etimologia (opcional) */}
      <label className="block space-y-1">
        <span
          className="text-xs font-medium"
          style={{ color: "var(--color-muted-foreground)" }}
        >
          Etimologia
        </span>
        <input
          type="text"
          aria-label="Etimologia do pin"
          value={pin.etymology ?? ""}
          onChange={(e) =>
            onUpdatePinDef(pin.id, { etymology: e.target.value })
          }
          placeholder="Origem etimológica (opcional)"
          className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none"
          style={{
            backgroundColor: "var(--color-muted)",
            color: "var(--color-foreground)",
            border: "1px solid var(--color-border)",
          }}
        />
      </label>

      {/* 4. Sinônimos (opcional) */}
      <label className="block space-y-1">
        <span
          className="text-xs font-medium"
          style={{ color: "var(--color-muted-foreground)" }}
        >
          Sinônimos
        </span>
        <input
          type="text"
          aria-label="Sinônimos do pin"
          value={synonymsDraft}
          onChange={(e) => {
            const raw = e.target.value;
            setSynonymsDraft(raw);
            onUpdatePinDef(pin.id, {
              synonyms: raw
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean),
            });
          }}
          placeholder="sinônimo 1, sinônimo 2 (opcional)"
          className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none"
          style={{
            backgroundColor: "var(--color-muted)",
            color: "var(--color-foreground)",
            border: "1px solid var(--color-border)",
          }}
        />
      </label>

      {/* Posição nesta vista */}
      <div className="grid grid-cols-2 gap-2.5">
        <label className="block space-y-1">
          <span
            className="text-xs font-medium"
            style={{ color: "var(--color-muted-foreground)" }}
          >
            X (%)
          </span>
          <input
            type="number"
            step="0.01"
            min={0}
            max={100}
            aria-label="Coordenada X"
            value={placement.x}
            onChange={(e) =>
              onUpdatePlacementCoords(placement.id, {
                x: clampPercent(Number(e.target.value)),
                y: placement.y,
              })
            }
            className="w-full rounded-lg px-3 py-2 font-mono text-sm focus:outline-none"
            style={{
              backgroundColor: "var(--color-muted)",
              color: "var(--color-foreground)",
              border: "1px solid var(--color-border)",
            }}
          />
        </label>
        <label className="block space-y-1">
          <span
            className="text-xs font-medium"
            style={{ color: "var(--color-muted-foreground)" }}
          >
            Y (%)
          </span>
          <input
            type="number"
            step="0.01"
            min={0}
            max={100}
            aria-label="Coordenada Y"
            value={placement.y}
            onChange={(e) =>
              onUpdatePlacementCoords(placement.id, {
                x: placement.x,
                y: clampPercent(Number(e.target.value)),
              })
            }
            className="w-full rounded-lg px-3 py-2 font-mono text-sm focus:outline-none"
            style={{
              backgroundColor: "var(--color-muted)",
              color: "var(--color-foreground)",
              border: "1px solid var(--color-border)",
            }}
          />
        </label>
      </div>

      {/* Presente nas vistas */}
      <div
        className="space-y-2 border-t pt-3.5"
        style={{ borderColor: "var(--color-border)" }}
      >
        <div
          className="text-xs font-semibold uppercase tracking-wider"
          style={{ color: "var(--color-muted-foreground)" }}
        >
          Presente nas vistas ({sharedPlacements.length})
        </div>
        <div className="flex flex-wrap gap-1.5">
          {sharedPlacements.map((pl) => {
            const v = indexes.viewsById.get(pl.viewId);
            if (!v) return null;
            const sp = indexes.specimensById.get(v.specimenId);
            const vt = getViewTypeById(v.viewTypeId);
            const isCurrent = pl.id === placement.id;
            return (
              <button
                key={pl.id}
                type="button"
                onClick={() =>
                  onSelect(
                    {
                      kind: "pin",
                      viewId: v.id,
                      placementId: pl.id,
                      pinId: pin.id,
                    },
                    v.id,
                  )
                }
                className="btn-tactile max-w-full cursor-pointer truncate rounded-lg px-2.5 py-1.5 text-xs font-medium"
                style={{
                  backgroundColor: isCurrent
                    ? "var(--color-interest-soft)"
                    : "var(--color-muted)",
                  color: isCurrent
                    ? "var(--color-interest)"
                    : "var(--color-foreground)",
                  border: isCurrent
                    ? "1px solid var(--color-interest-border)"
                    : "1px solid var(--color-border)",
                }}
              >
                {sp?.name} · {vt?.label ?? v.viewTypeId}
              </button>
            );
          })}
        </div>
      </div>

      {/* Ações de exclusão explícitas */}
      <div
        className="space-y-2 border-t pt-3.5"
        style={{ borderColor: "var(--color-border)" }}
      >
        <button
          type="button"
          onClick={() => onRemovePlacementFromView(placement.id)}
          className="btn-tactile inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium"
          style={{
            backgroundColor: "var(--color-muted)",
            color: "var(--color-foreground)",
            border: "1px solid var(--color-border)",
          }}
        >
          <Trash2 className="h-4 w-4" />
          Remover desta vista (Delete)
        </button>

        <button
          type="button"
          onClick={() => onDeletePinGlobally(pin.id)}
          className="btn-tactile inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium"
          style={{
            backgroundColor: "var(--color-destructive-soft)",
            color: "var(--color-destructive)",
          }}
        >
          <Trash2 className="h-4 w-4" />
          Excluir de todas as vistas
        </button>
      </div>
    </InspectorShell>
  );
}
