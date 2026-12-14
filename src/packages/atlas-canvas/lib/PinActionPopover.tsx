import { ArrowLeft, Link2, MapPinPlus, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  buildSearchableEntry,
  matchesIndexedQuery,
} from "../../anatomy-vocabulary/index";
import type { PinReuseScope } from "../../atlas-state/index";
import type { Point2D } from "../../viewport-math/index";
import type { ReusablePinCandidate } from "./types";

interface PinActionPopoverProps {
  anchorClient: Point2D;
  containerSize: { width: number; height: number };
  percent: Point2D;
  panel: "menu" | "new-form" | "reuse-picker";
  scope: PinReuseScope;
  query: string;
  currentSpecimenId: string;
  reusableCandidates: ReadonlyArray<ReusablePinCandidate>;
  onOpenNewForm: () => void;
  onOpenReusePicker: () => void;
  onBackToMenu: () => void;
  onChangeScope: (scope: PinReuseScope) => void;
  onChangeQuery: (query: string) => void;
  onConfirmNewPin: (name: string) => void;
  onSelectReusePin: (pinId: string) => void;
  onClose: () => void;
}

export function PinActionPopover({
  anchorClient,
  containerSize,
  percent,
  panel,
  scope,
  query,
  currentSpecimenId,
  reusableCandidates,
  onOpenNewForm,
  onOpenReusePicker,
  onBackToMenu,
  onChangeScope,
  onChangeQuery,
  onConfirmNewPin,
  onSelectReusePin,
  onClose,
}: PinActionPopoverProps) {
  const [nameDraft, setNameDraft] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const newNameInputRef = useRef<HTMLInputElement>(null);
  const reuseSearchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (panel === "new-form") {
      newNameInputRef.current?.focus();
    } else if (panel === "reuse-picker") {
      reuseSearchInputRef.current?.focus();
    }
  }, [panel]);

  const width = panel === "menu" ? 260 : 320;
  const maxHeight = panel === "reuse-picker" ? 340 : 220;
  const left = Math.max(
    12,
    Math.min(
      anchorClient.x + 10,
      Math.max(12, containerSize.width - width - 12),
    ),
  );
  const top = Math.max(
    12,
    Math.min(
      anchorClient.y + 10,
      Math.max(12, containerSize.height - maxHeight - 12),
    ),
  );

  const filteredCandidates = useMemo(() => {
    const trimmed = query.trim();
    return reusableCandidates.filter((cand) => {
      if (
        scope === "specimen" &&
        !cand.specimenIds.includes(currentSpecimenId)
      ) {
        return false;
      }
      if (!trimmed) return true;
      return matchesIndexedQuery(
        buildSearchableEntry(cand.name, cand.synonyms),
        trimmed,
      );
    });
  }, [currentSpecimenId, query, reusableCandidates, scope]);

  const submitNewPin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameDraft.trim();
    if (!cleaned) {
      setValidationError("O nome do pin é obrigatório.");
      return;
    }
    setValidationError(null);
    onConfirmNewPin(cleaned);
  };

  return (
    <div
      role="dialog"
      aria-label="Ações de marcação"
      data-testid="pin-action-popover"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape") onClose();
      }}
      className="animate-popover-down pointer-events-auto absolute z-40 rounded-xl p-3 text-sm hud-surface"
      style={{
        left: `${left}px`,
        top: `${top}px`,
        width: `${width}px`,
        color: "var(--color-foreground)",
      }}
    >
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {panel !== "menu" && (
            <button
              type="button"
              aria-label="Voltar"
              onClick={onBackToMenu}
              className="btn-tactile cursor-pointer rounded p-1 hover:opacity-80"
              style={{ color: "var(--color-muted-foreground)" }}
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <span
            className="font-mono text-xs"
            style={{ color: "var(--color-muted-foreground)" }}
          >
            {percent.x.toFixed(1)}%, {percent.y.toFixed(1)}%
          </span>
        </div>
        <button
          type="button"
          aria-label="Fechar menu de pin"
          onClick={onClose}
          className="btn-tactile cursor-pointer rounded p-1 hover:opacity-80"
          style={{ color: "var(--color-muted-foreground)" }}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {panel === "menu" && (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onOpenNewForm}
            className="btn-tactile flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left font-medium"
            style={{
              backgroundColor: "var(--color-interest)",
              color: "var(--color-interest-foreground)",
            }}
          >
            <MapPinPlus className="h-4 w-4 shrink-0" />
            <span>Novo pin</span>
          </button>

          <button
            type="button"
            disabled={reusableCandidates.length === 0}
            onClick={onOpenReusePicker}
            className="btn-tactile flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-left font-medium disabled:cursor-not-allowed disabled:opacity-45"
            style={{
              backgroundColor: "var(--color-muted)",
              color: "var(--color-foreground)",
              border: "1px solid var(--color-border)",
            }}
          >
            <span className="flex items-center gap-2">
              <Link2 className="h-4 w-4 shrink-0" />
              <span>Reutilizar pin existente</span>
            </span>
            <span
              className="font-mono text-xs"
              style={{ color: "var(--color-muted-foreground)" }}
            >
              {reusableCandidates.length}
            </span>
          </button>
        </div>
      )}

      {panel === "new-form" && (
        <form onSubmit={submitNewPin} className="flex flex-col gap-2.5">
          <label className="block space-y-1">
            <span className="text-xs font-medium">
              Nome <span style={{ color: "var(--color-destructive)" }}>*</span>
            </span>
            <input
              ref={newNameInputRef}
              type="text"
              aria-label="Nome do novo pin"
              value={nameDraft}
              onChange={(e) => {
                setNameDraft(e.target.value);
                if (validationError) setValidationError(null);
              }}
              placeholder="Ex.: Tubérculo maior"
              className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none"
              style={{
                backgroundColor: "var(--color-muted)",
                color: "var(--color-foreground)",
                border: validationError
                  ? "1px solid var(--color-destructive)"
                  : "1px solid var(--color-border)",
              }}
            />
          </label>
          {validationError && (
            <p
              role="alert"
              className="text-xs"
              style={{ color: "var(--color-destructive)" }}
            >
              {validationError}
            </p>
          )}
          <button
            type="submit"
            className="btn-tactile w-full cursor-pointer rounded-lg px-3 py-2 text-sm font-medium"
            style={{
              backgroundColor: "var(--color-interest)",
              color: "var(--color-interest-foreground)",
            }}
          >
            Criar pin
          </button>
        </form>
      )}

      {panel === "reuse-picker" && (
        <div className="flex flex-col gap-2">
          <div
            className="grid grid-cols-2 gap-1 rounded-lg p-0.5"
            style={{ backgroundColor: "var(--color-muted)" }}
          >
            <button
              type="button"
              onClick={() => onChangeScope("specimen")}
              className="btn-tactile cursor-pointer rounded-md px-2.5 py-1.5 text-xs font-medium"
              style={{
                backgroundColor:
                  scope === "specimen"
                    ? "var(--color-interest)"
                    : "transparent",
                color:
                  scope === "specimen"
                    ? "var(--color-interest-foreground)"
                    : "var(--color-muted-foreground)",
              }}
            >
              Desta peça
            </button>
            <button
              type="button"
              onClick={() => onChangeScope("atlas")}
              className="btn-tactile cursor-pointer rounded-md px-2.5 py-1.5 text-xs font-medium"
              style={{
                backgroundColor:
                  scope === "atlas" ? "var(--color-interest)" : "transparent",
                color:
                  scope === "atlas"
                    ? "var(--color-interest-foreground)"
                    : "var(--color-muted-foreground)",
              }}
            >
              Todo o Atlas
            </button>
          </div>

          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: "var(--color-muted-foreground)" }}
            />
            <input
              ref={reuseSearchInputRef}
              type="text"
              aria-label="Buscar pin para reutilizar"
              value={query}
              onChange={(e) => onChangeQuery(e.target.value)}
              placeholder="Buscar nome ou sinônimo..."
              className="w-full rounded-lg py-1.5 pl-8 pr-2.5 text-sm focus:outline-none"
              style={{
                backgroundColor: "var(--color-muted)",
                color: "var(--color-foreground)",
                border: "1px solid var(--color-border)",
              }}
            />
          </div>

          <div className="max-h-48 space-y-1 overflow-y-auto pr-0.5">
            {filteredCandidates.length === 0 ? (
              <p
                className="py-3 text-center text-xs"
                style={{ color: "var(--color-muted-foreground)" }}
              >
                Nenhum pin encontrado neste escopo.
              </p>
            ) : (
              filteredCandidates.map((cand) => (
                <button
                  key={cand.pinId}
                  type="button"
                  disabled={cand.alreadyInCurrentView}
                  onClick={() => onSelectReusePin(cand.pinId)}
                  className="btn-tactile flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left disabled:cursor-not-allowed disabled:opacity-50"
                  style={{
                    backgroundColor: "var(--color-muted)",
                    color: "var(--color-foreground)",
                  }}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {cand.name}
                    </span>
                    {cand.synonyms.length > 0 && (
                      <span
                        className="block truncate text-xs"
                        style={{ color: "var(--color-muted-foreground)" }}
                      >
                        {cand.synonyms.join(", ")}
                      </span>
                    )}
                  </span>
                  <span
                    className="shrink-0 rounded px-1.5 py-0.5 font-mono text-xs"
                    style={{
                      backgroundColor: "var(--color-background)",
                      color: cand.alreadyInCurrentView
                        ? "var(--color-muted-foreground)"
                        : "var(--color-interest)",
                    }}
                  >
                    {cand.alreadyInCurrentView
                      ? "Já nesta vista"
                      : `${cand.viewCount}v`}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
