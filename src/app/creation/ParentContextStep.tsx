import { ArrowRight, Check, Search } from "lucide-react";
import { useMemo, useState } from "react";
import {
  getSystemById,
  getSystemPathLabels,
  searchSystems,
} from "../../packages/anatomy-vocabulary/index";
import type { AtlasDerivedIndexes } from "../../packages/annotation-schema/index";
import {
  type CreationContextDraft,
  type CreationFlowEvent,
  type CreationTargetKind,
  isParentContextReady,
} from "../../packages/atlas-state/index";

interface ParentContextStepProps {
  targetKind: CreationTargetKind;
  context: CreationContextDraft;
  indexes: AtlasDerivedIndexes;
  onDispatch: (event: CreationFlowEvent) => void;
  onQuickCreateRegion: (
    systemId: string,
    name: string,
  ) => Promise<string | null>;
  onQuickCreateSpecimen: (
    regionId: string,
    name: string,
  ) => Promise<string | null>;
}

export function ParentContextStep({
  targetKind,
  context,
  indexes,
  onDispatch,
  onQuickCreateRegion,
  onQuickCreateSpecimen,
}: ParentContextStepProps) {
  const [sysQuery, setSysQuery] = useState("");
  const [inlineRegName, setInlineRegName] = useState("");
  const [inlineSpecName, setInlineSpecName] = useState("");

  const leafSystems = useMemo(
    () => searchSystems(sysQuery, { leavesOnly: true }),
    [sysQuery],
  );

  const availableRegions = context.systemId
    ? (indexes.regionsBySystemId.get(context.systemId) ?? [])
    : [];
  const availableSpecimens = context.regionId
    ? (indexes.specimensByRegionId.get(context.regionId) ?? [])
    : [];

  const resolvedSystem = getSystemById(context.systemId);
  const resolvedRegion = context.regionId
    ? indexes.regionsById.get(context.regionId)
    : undefined;

  return (
    <div className="space-y-4 text-sm">
      <p
        className="rounded-lg px-3 py-2 text-xs"
        style={{
          backgroundColor: "var(--color-interest-soft)",
          color: "var(--color-interest)",
          border: "1px solid var(--color-interest-border)",
        }}
      >
        Selecione primeiro o contexto hierárquico obrigatório (
        {targetKind === "region"
          ? "Sistema folha"
          : targetKind === "specimen"
            ? "Sistema folha e Região"
            : "Sistema folha, Região e Peça"}
        ) para continuar.
      </p>

      <div className="space-y-1.5">
        <div className="block text-xs font-semibold">
          1. Sistema anatômico (folha)
        </div>
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
            style={{ color: "var(--color-muted-foreground)" }}
          />
          <input
            type="text"
            aria-label="Buscar sistema"
            value={sysQuery}
            onChange={(e) => setSysQuery(e.target.value)}
            placeholder="Buscar sistema (ex.: sistema reprodutor, SNC)..."
            className="w-full rounded-lg py-2 pl-9 pr-3 text-sm focus:outline-none"
            style={{
              backgroundColor: "var(--color-muted)",
              color: "var(--color-foreground)",
              border: "1px solid var(--color-border)",
            }}
          />
        </div>
        <div
          className="max-h-40 space-y-1 overflow-y-auto rounded-lg border p-1.5"
          style={{ borderColor: "var(--color-border)" }}
        >
          {leafSystems.map((sys) => {
            const active = context.systemId === sys.id;
            const path = getSystemPathLabels(sys.id).join(" › ");
            return (
              <button
                key={sys.id}
                type="button"
                onClick={() =>
                  onDispatch({ type: "SET_SYSTEM", systemId: sys.id })
                }
                className="btn-tactile flex w-full cursor-pointer items-center justify-between rounded-md px-2.5 py-2 text-left text-sm"
                style={{
                  backgroundColor: active
                    ? "var(--color-interest-soft)"
                    : "transparent",
                  color: active
                    ? "var(--color-interest)"
                    : "var(--color-foreground)",
                }}
              >
                <span>{path}</span>
                {active && <Check className="h-4 w-4" />}
              </button>
            );
          })}
        </div>
      </div>

      {targetKind !== "region" && context.systemId && (
        <div className="space-y-1.5">
          <div className="block text-xs font-semibold">
            2. Região em {resolvedSystem?.label}
          </div>
          {availableRegions.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {availableRegions.map((reg) => {
                const active = context.regionId === reg.id;
                return (
                  <button
                    key={reg.id}
                    type="button"
                    onClick={() =>
                      onDispatch({ type: "SET_REGION", regionId: reg.id })
                    }
                    className="btn-tactile cursor-pointer rounded-lg px-2.5 py-1.5 font-medium"
                    style={{
                      backgroundColor: active
                        ? "var(--color-interest)"
                        : "var(--color-muted)",
                      color: active
                        ? "var(--color-interest-foreground)"
                        : "var(--color-foreground)",
                      border: "1px solid var(--color-border)",
                    }}
                  >
                    {reg.name}
                  </button>
                );
              })}
            </div>
          )}
          <div className="flex gap-1.5">
            <input
              type="text"
              aria-label="Criar região rápida"
              value={inlineRegName}
              onChange={(e) => setInlineRegName(e.target.value)}
              placeholder="Ou criar nova região..."
              className="flex-1 rounded-lg px-3 py-2 text-sm focus:outline-none"
              style={{
                backgroundColor: "var(--color-muted)",
                color: "var(--color-foreground)",
                border: "1px solid var(--color-border)",
              }}
            />
            <button
              type="button"
              disabled={!inlineRegName.trim()}
              onClick={async () => {
                if (!context.systemId || !inlineRegName.trim()) return;
                const id = await onQuickCreateRegion(
                  context.systemId,
                  inlineRegName.trim(),
                );
                if (id) {
                  setInlineRegName("");
                  onDispatch({ type: "SET_REGION", regionId: id });
                }
              }}
              className="btn-tactile cursor-pointer rounded-lg px-3.5 py-2 text-sm font-medium disabled:opacity-40"
              style={{
                backgroundColor: "var(--color-interest-soft)",
                color: "var(--color-interest)",
                border: "1px solid var(--color-interest-border)",
              }}
            >
              Criar região
            </button>
          </div>
        </div>
      )}

      {targetKind === "view" && context.regionId && (
        <div className="space-y-1.5">
          <div className="block text-xs font-semibold">
            3. Peça em {resolvedRegion?.name}
          </div>
          {availableSpecimens.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {availableSpecimens.map((spec) => {
                const active = context.specimenId === spec.id;
                return (
                  <button
                    key={spec.id}
                    type="button"
                    onClick={() =>
                      onDispatch({ type: "SET_SPECIMEN", specimenId: spec.id })
                    }
                    className="btn-tactile cursor-pointer rounded-lg px-2.5 py-1.5 font-medium"
                    style={{
                      backgroundColor: active
                        ? "var(--color-interest)"
                        : "var(--color-muted)",
                      color: active
                        ? "var(--color-interest-foreground)"
                        : "var(--color-foreground)",
                      border: "1px solid var(--color-border)",
                    }}
                  >
                    {spec.name}
                  </button>
                );
              })}
            </div>
          )}
          <div className="flex gap-1.5">
            <input
              type="text"
              aria-label="Criar peça rápida"
              value={inlineSpecName}
              onChange={(e) => setInlineSpecName(e.target.value)}
              placeholder="Ou criar nova peça..."
              className="flex-1 rounded-lg px-3 py-2 text-sm focus:outline-none"
              style={{
                backgroundColor: "var(--color-muted)",
                color: "var(--color-foreground)",
                border: "1px solid var(--color-border)",
              }}
            />
            <button
              type="button"
              disabled={!inlineSpecName.trim()}
              onClick={async () => {
                if (!context.regionId || !inlineSpecName.trim()) return;
                const id = await onQuickCreateSpecimen(
                  context.regionId,
                  inlineSpecName.trim(),
                );
                if (id) {
                  setInlineSpecName("");
                  onDispatch({ type: "SET_SPECIMEN", specimenId: id });
                }
              }}
              className="btn-tactile cursor-pointer rounded-lg px-3.5 py-2 text-sm font-medium disabled:opacity-40"
              style={{
                backgroundColor: "var(--color-interest-soft)",
                color: "var(--color-interest)",
                border: "1px solid var(--color-interest-border)",
              }}
            >
              Criar peça
            </button>
          </div>
        </div>
      )}

      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={() => onDispatch({ type: "CLOSE" })}
          className="btn-tactile cursor-pointer rounded-lg px-3.5 py-2 text-sm font-medium"
          style={{
            backgroundColor: "var(--color-muted)",
            color: "var(--color-foreground)",
          }}
        >
          Cancelar
        </button>
        <button
          type="button"
          disabled={!isParentContextReady(targetKind, context)}
          onClick={() => onDispatch({ type: "CONTINUE_TO_DETAILS" })}
          className="btn-tactile inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40"
          style={{
            backgroundColor: "var(--color-interest)",
            color: "var(--color-interest-foreground)",
          }}
        >
          <span>Continuar</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
