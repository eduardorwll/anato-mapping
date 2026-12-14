import { FolderPlus } from "lucide-react";
import {
  getChildSystems,
  getSystemById,
} from "../../packages/anatomy-vocabulary/index";
import type { AtlasDerivedIndexes } from "../../packages/annotation-schema/index";
import type { CanvasMode } from "../../packages/atlas-canvas/index";
import type { InspectorSelection } from "../../packages/atlas-state/index";
import { InspectorShell } from "./InspectorShell";

interface SystemInspectorProps {
  systemId: string;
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
}

export function SystemInspector({
  systemId,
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
}: SystemInspectorProps) {
  const sys = getSystemById(systemId);
  if (!sys) return null;

  const childSystems = sys.isLeaf ? [] : getChildSystems(sys.id);
  const regions = sys.isLeaf
    ? (indexes.regionsBySystemId.get(sys.id) ?? [])
    : [];

  return (
    <InspectorShell
      expanded={expanded}
      onToggleExpanded={onToggleExpanded}
      widthPx={widthPx}
      onWidthChange={onWidthChange}
      onClose={onClose}
      accentToken={accentToken}
      ariaLabel="Painel do sistema"
      testId="inspector-system-card"
      kicker={`Sistema ${sys.isLeaf ? "· Folha" : "· Agrupador"}`}
      title={sys.label}
    >
      {!sys.isLeaf ? (
        <div className="space-y-2">
          <div
            className="text-xs font-semibold uppercase tracking-wider"
            style={{ color: "var(--color-muted-foreground)" }}
          >
            Subsistemas ({childSystems.length})
          </div>
          <p
            className="text-xs"
            style={{ color: "var(--color-muted-foreground)" }}
          >
            Selecione um subsistema folha para criar ou organizar regiões:
          </p>
          {childSystems.map((child) => (
            <button
              key={child.id}
              type="button"
              onClick={() => onSelect({ kind: "system", systemId: child.id })}
              className="btn-tactile flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-medium"
              style={{
                backgroundColor: "var(--color-muted)",
                color: "var(--color-foreground)",
              }}
            >
              <span>{child.label}</span>
              <span
                className="font-mono text-xs"
                style={{ color: "var(--color-muted-foreground)" }}
              >
                {(indexes.regionsBySystemId.get(child.id) ?? []).length} regiões
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span
              className="text-xs font-semibold uppercase tracking-wider"
              style={{ color: "var(--color-muted-foreground)" }}
            >
              Regiões ({regions.length})
            </span>
            {mode === "author" && (
              <button
                type="button"
                onClick={() => onStartCreation("region")}
                className="btn-tactile inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium"
                style={{
                  backgroundColor: "var(--color-interest)",
                  color: "var(--color-interest-foreground)",
                }}
              >
                <FolderPlus className="h-4 w-4" />
                Adicionar região
              </button>
            )}
          </div>
          {regions.length === 0 ? (
            <p
              className="text-xs"
              style={{ color: "var(--color-muted-foreground)" }}
            >
              Nenhuma região criada neste sistema.
            </p>
          ) : (
            <div className="space-y-1.5">
              {regions.map((reg) => (
                <button
                  key={reg.id}
                  type="button"
                  onClick={() => onSelect({ kind: "region", regionId: reg.id })}
                  className="btn-tactile flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left text-sm"
                  style={{
                    backgroundColor: "var(--color-muted)",
                    color: "var(--color-foreground)",
                  }}
                >
                  <span className="font-medium">{reg.name}</span>
                  <span
                    className="font-mono text-xs"
                    style={{ color: "var(--color-muted-foreground)" }}
                  >
                    {(indexes.specimensByRegionId.get(reg.id) ?? []).length}{" "}
                    peças
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </InspectorShell>
  );
}
