import { Check, Copy, Crosshair, Link2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  getSystemById,
  getViewTypeById,
} from "../../packages/anatomy-vocabulary/index";
import type {
  AtlasDerivedIndexes,
  PinDefinition,
  PinPlacement,
  ViewRecord,
} from "../../packages/annotation-schema/index";
import type { InspectorSelection } from "../../packages/atlas-state/index";
import { cssVarForToken } from "../../packages/design-tokens/index";
import { computePinCropProjection } from "../../packages/viewport-math/index";
import { InspectorShell } from "./InspectorShell";

interface PinVisualizeInspectorProps {
  pin: PinDefinition;
  placement: PinPlacement;
  view: ViewRecord;
  sharedPlacements: readonly PinPlacement[];
  activeImageUrl: string | null;
  expanded: boolean;
  onToggleExpanded: () => void;
  widthPx?: number;
  onWidthChange?: (nextWidth: number) => void;
  onClose: () => void;
  accentToken: string;
  indexes: AtlasDerivedIndexes;
  onSelect: (sel: InspectorSelection, viewIdToActivate?: string) => void;
  onFocusPlacement: (placementId: string) => void;
}

export function PinVisualizeInspector({
  pin,
  placement,
  view,
  sharedPlacements,
  activeImageUrl,
  expanded,
  onToggleExpanded,
  widthPx,
  onWidthChange,
  onClose,
  accentToken,
  indexes,
  onSelect,
  onFocusPlacement,
}: PinVisualizeInspectorProps) {
  const [copiedKey, setCopiedKey] = useState<"citation" | "json" | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const copyText = async (key: "citation" | "json", text: string) => {
    try {
      await navigator.clipboard?.writeText(text);
    } catch {
      // Clipboard unavailable in headless test env.
    }
    setCopiedKey(key);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(
      () => setCopiedKey((cur) => (cur === key ? null : cur)),
      1400,
    );
  };

  const specimen = indexes.specimensById.get(view.specimenId);
  const region = specimen
    ? indexes.regionsById.get(specimen.regionId)
    : undefined;
  const sys = region ? getSystemById(region.systemId) : undefined;
  const viewVocab = getViewTypeById(view.viewTypeId);

  const otherPlacements = sharedPlacements.filter(
    (pl) => pl.id !== placement.id,
  );
  const siblingViews = specimen
    ? (indexes.viewsBySpecimenId.get(specimen.id) ?? []).filter(
        (v) => v.id !== view.id,
      )
    : [];

  const crop = computePinCropProjection(
    { x: placement.x, y: placement.y },
    2.2,
    view.width > 0 && view.height > 0
      ? { width: view.width, height: view.height }
      : undefined,
  );

  const citationText = [
    pin.name,
    specimen?.name,
    viewVocab?.label ?? view.viewTypeId,
  ]
    .filter(Boolean)
    .join(" — ");

  return (
    <InspectorShell
      expanded={expanded}
      onToggleExpanded={onToggleExpanded}
      widthPx={widthPx}
      onWidthChange={onWidthChange}
      onClose={onClose}
      closeAriaLabel="Fechar detalhes"
      accentToken={accentToken}
      ariaLabel="Detalhes do pin"
      testId="visualization-detail-card"
      kicker={
        <>
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: cssVarForToken(accentToken) }}
          />
          <span className="truncate">
            {sys?.label} › {region?.name} › {specimen?.name}
          </span>
        </>
      }
      title={pin.name}
    >
      {activeImageUrl && (
        <div
          data-testid="pin-crop-preview"
          className="relative h-44 w-full overflow-hidden rounded-xl border"
          style={{
            backgroundColor: "var(--color-canvas)",
            borderColor: "var(--color-border)",
          }}
        >
          <img
            src={activeImageUrl}
            alt={pin.name}
            draggable={false}
            className="pointer-events-none absolute left-1/2 top-1/2 block h-auto max-w-none select-none"
            style={{
              width: `${crop.widthPercent}%`,
              transform: `translate(${crop.translateXPercent}%, ${crop.translateYPercent}%)`,
            }}
          />
          <span
            className="pointer-events-none absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              backgroundColor: cssVarForToken(accentToken),
              border: "2px solid var(--pin-ring-color)",
              boxShadow: "0 0 0 3px var(--pin-selected-halo)",
            }}
          />
        </div>
      )}

      {pin.description && (
        <div>
          <div
            className="mb-1 text-xs font-semibold uppercase tracking-wider"
            style={{ color: "var(--color-muted-foreground)" }}
          >
            Descrição
          </div>
          <p className="leading-relaxed">{pin.description}</p>
        </div>
      )}

      {pin.etymology && (
        <div>
          <div
            className="mb-1 text-xs font-semibold uppercase tracking-wider"
            style={{ color: "var(--color-muted-foreground)" }}
          >
            Etimologia
          </div>
          <p className="italic leading-relaxed">{pin.etymology}</p>
        </div>
      )}

      {pin.synonyms.length > 0 && (
        <div>
          <div
            className="mb-1.5 text-xs font-semibold uppercase tracking-wider"
            style={{ color: "var(--color-muted-foreground)" }}
          >
            Sinônimos
          </div>
          <div className="flex flex-wrap gap-1.5">
            {pin.synonyms.map((syn) => (
              <span
                key={syn}
                className="rounded-md px-2.5 py-1 text-xs"
                style={{
                  backgroundColor: "var(--color-muted)",
                  color: "var(--color-muted-foreground)",
                }}
              >
                {syn}
              </span>
            ))}
          </div>
        </div>
      )}

      <dl
        className="grid grid-cols-[90px_1fr] gap-y-1.5 border-t pt-3.5 text-sm"
        style={{ borderColor: "var(--color-border)" }}
      >
        <dt style={{ color: "var(--color-muted-foreground)" }}>Sistema</dt>
        <dd className="truncate">{sys?.label}</dd>
        <dt style={{ color: "var(--color-muted-foreground)" }}>Região</dt>
        <dd className="truncate">{region?.name}</dd>
        <dt style={{ color: "var(--color-muted-foreground)" }}>Peça</dt>
        <dd className="truncate">{specimen?.name}</dd>
        <dt style={{ color: "var(--color-muted-foreground)" }}>Vista</dt>
        <dd className="truncate">{viewVocab?.label}</dd>
        <dt style={{ color: "var(--color-muted-foreground)" }}>Posição</dt>
        <dd className="font-mono text-xs">
          X {placement.x.toFixed(2)}% · Y {placement.y.toFixed(2)}%
        </dd>
      </dl>

      <div className="flex flex-wrap gap-2 pt-1">
        <button
          type="button"
          onClick={() => copyText("citation", citationText)}
          className="btn-tactile inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium"
          style={{
            backgroundColor: "var(--color-muted)",
            color: "var(--color-foreground)",
            border: "1px solid var(--color-border)",
          }}
        >
          {copiedKey === "citation" ? (
            <Check
              className="h-4 w-4"
              style={{ color: "var(--color-interest)" }}
            />
          ) : (
            <Copy className="h-4 w-4" />
          )}
          Citação
        </button>
        <button
          type="button"
          onClick={() =>
            copyText("json", JSON.stringify({ pin, placement }, null, 2))
          }
          className="btn-tactile inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium"
          style={{
            backgroundColor: "var(--color-muted)",
            color: "var(--color-foreground)",
            border: "1px solid var(--color-border)",
          }}
        >
          {copiedKey === "json" ? (
            <Check
              className="h-4 w-4"
              style={{ color: "var(--color-interest)" }}
            />
          ) : (
            <Copy className="h-4 w-4" />
          )}
          JSON
        </button>
        <button
          type="button"
          onClick={() => onFocusPlacement(placement.id)}
          className="btn-tactile inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium"
          style={{
            backgroundColor: "var(--color-interest-soft)",
            color: "var(--color-interest)",
            border: "1px solid var(--color-interest-border)",
          }}
        >
          <Crosshair className="h-4 w-4" />
          Focar
        </button>
      </div>

      {otherPlacements.length > 0 && (
        <div
          className="border-t pt-3.5"
          style={{ borderColor: "var(--color-border)" }}
        >
          <div
            className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider"
            style={{ color: "var(--color-muted-foreground)" }}
          >
            <Link2 className="h-3.5 w-3.5" />
            <span>Outras vistas com este pin ({otherPlacements.length})</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {otherPlacements.map((other) => {
              const ov = indexes.viewsById.get(other.viewId);
              if (!ov) return null;
              const os = indexes.specimensById.get(ov.specimenId);
              const ovLabel =
                getViewTypeById(ov.viewTypeId)?.label ?? ov.viewTypeId;
              return (
                <button
                  key={other.id}
                  type="button"
                  onClick={() =>
                    onSelect(
                      {
                        kind: "pin",
                        viewId: ov.id,
                        placementId: other.id,
                        pinId: pin.id,
                      },
                      ov.id,
                    )
                  }
                  className="btn-tactile max-w-full cursor-pointer truncate rounded-lg px-2.5 py-1.5 text-xs font-medium"
                  style={{
                    backgroundColor: "var(--color-interest-soft)",
                    color: "var(--color-interest)",
                    border: "1px solid var(--color-interest-border)",
                  }}
                >
                  {os?.name} · {ovLabel}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {siblingViews.length > 0 && (
        <div
          className="border-t pt-3.5"
          style={{ borderColor: "var(--color-border)" }}
        >
          <div
            className="mb-2 text-xs font-semibold uppercase tracking-wider"
            style={{ color: "var(--color-muted-foreground)" }}
          >
            Outras vistas desta peça
          </div>
          <div className="flex flex-wrap gap-1.5">
            {siblingViews.slice(0, 8).map((sv) => (
              <button
                key={sv.id}
                type="button"
                onClick={() => onSelect({ kind: "view", viewId: sv.id }, sv.id)}
                className="btn-tactile max-w-full cursor-pointer truncate rounded-lg px-2.5 py-1.5 text-xs font-medium"
                style={{
                  backgroundColor: "var(--color-muted)",
                  color: "var(--color-foreground)",
                  border: "1px solid var(--color-border)",
                }}
              >
                {getViewTypeById(sv.viewTypeId)?.label ?? sv.viewTypeId}
              </button>
            ))}
          </div>
        </div>
      )}
    </InspectorShell>
  );
}
