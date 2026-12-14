import { useEffect, useRef } from "react";
import {
  computeRegionRelDir,
  computeSpecimenRelDir,
  slugifyFolderName,
} from "../../packages/atlas-hierarchy/index";
import type { CreationFlowEvent } from "../../packages/atlas-state/index";

interface EntityNameStepProps {
  targetKind: "region" | "specimen";
  systemId: string | null;
  regionFolderSlug: string | undefined;
  nameDraft: string;
  onDispatch: (event: CreationFlowEvent) => void;
}

export function EntityNameStep({
  targetKind,
  systemId,
  regionFolderSlug,
  nameDraft,
  onDispatch,
}: EntityNameStepProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const relDirPreview =
    targetKind === "region" && systemId
      ? computeRegionRelDir(systemId, slugifyFolderName(nameDraft || "regiao"))
      : systemId && regionFolderSlug
        ? computeSpecimenRelDir(
            systemId,
            regionFolderSlug,
            slugifyFolderName(nameDraft || "peca"),
          )
        : "";

  return (
    <div className="space-y-2">
      <label className="block space-y-1">
        <span className="font-medium">
          {targetKind === "region" ? "Nome da Região *" : "Nome da Peça *"}
        </span>
        <input
          ref={inputRef}
          type="text"
          aria-label={
            targetKind === "region" ? "Nome da Região" : "Nome da Peça"
          }
          value={nameDraft}
          onChange={(e) =>
            onDispatch({ type: "SET_NAME", name: e.target.value })
          }
          placeholder={targetKind === "region" ? "Ex.: Cabeça" : "Ex.: Crânio"}
          className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none"
          style={{
            backgroundColor: "var(--color-muted)",
            color: "var(--color-foreground)",
            border: "1px solid var(--color-border)",
          }}
        />
      </label>
      <p
        className="font-mono text-xs"
        style={{ color: "var(--color-muted-foreground)" }}
      >
        Pasta em disco: {relDirPreview}
      </p>
    </div>
  );
}
