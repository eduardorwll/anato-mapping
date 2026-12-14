import { X } from "lucide-react";
import { useMemo } from "react";
import {
  getSystemById,
  getSystemPathLabels,
  getViewTypeById,
} from "../packages/anatomy-vocabulary/index";
import type {
  AtlasDerivedIndexes,
  AtlasDocumentV2,
  StagingEntry,
} from "../packages/annotation-schema/index";
import type {
  CreationFlowEvent,
  CreationFlowState,
} from "../packages/atlas-state/index";
import type { WorkspaceGateway } from "../packages/workspace-gateway/index";
import { EntityNameStep } from "./creation/EntityNameStep";
import { ParentContextStep } from "./creation/ParentContextStep";
import { useStagingPreviewUrl } from "./creation/useStagingPreviewUrl";
import {
  type FlatStagingFile,
  ViewSelectionStep,
} from "./creation/ViewSelectionStep";

interface CreationModalProps {
  flow: CreationFlowState;
  atlas: AtlasDocumentV2;
  indexes: AtlasDerivedIndexes;
  staging: StagingEntry[];
  workspaceRoot: string;
  gateway: WorkspaceGateway;
  onDispatch: (event: CreationFlowEvent) => void;
  onConfirm: () => void;
  onQuickCreateRegion: (
    systemId: string,
    name: string,
  ) => Promise<string | null>;
  onQuickCreateSpecimen: (
    regionId: string,
    name: string,
  ) => Promise<string | null>;
}

function flattenStagingFiles(entries: StagingEntry[]): FlatStagingFile[] {
  const out: FlatStagingFile[] = [];
  for (const e of entries) {
    if (e.kind === "file") {
      out.push({
        relativePath: e.relativePath,
        name: e.name,
        mimeType: e.mimeType ?? "image/png",
      });
    } else {
      out.push(...flattenStagingFiles(e.children));
    }
  }
  return out;
}

const CREATION_MODAL_TITLES = {
  region: "Adicionar região",
  specimen: "Adicionar peça",
  view: "Adicionar vista",
} as const;

function buildCreationBreadcrumb(
  flow: Exclude<CreationFlowState, { kind: "closed" }>,
  indexes: AtlasDerivedIndexes,
): string {
  const sys = getSystemById(flow.context.systemId);
  const reg = flow.context.regionId
    ? indexes.regionsById.get(flow.context.regionId)
    : undefined;
  const spec = flow.context.specimenId
    ? indexes.specimensById.get(flow.context.specimenId)
    : undefined;
  return [
    ...(sys ? getSystemPathLabels(sys.id) : []),
    ...(reg ? [reg.name] : []),
    ...(spec ? [spec.name] : []),
  ].join(" › ");
}

function getSelectedStagingPath(flow: CreationFlowState): string | null {
  if (
    flow.kind === "filling-details" ||
    flow.kind === "committing" ||
    flow.kind === "failed"
  ) {
    return flow.selectedStagingPath;
  }
  return flow.kind === "needs-parent-context"
    ? flow.preselectedStagingPath
    : null;
}

function isCreationSubmitDisabled(
  flow: Extract<
    CreationFlowState,
    { kind: "filling-details" | "committing" | "failed" }
  >,
): boolean {
  if (flow.kind === "committing") return true;
  if (flow.targetKind !== "view") return !flow.nameDraft.trim();
  return !flow.viewTypeId || !flow.selectedStagingPath;
}

export function CreationModal({
  flow,
  atlas,
  indexes,
  staging,
  workspaceRoot,
  gateway,
  onDispatch,
  onConfirm,
  onQuickCreateRegion,
  onQuickCreateSpecimen,
}: CreationModalProps) {
  const flatStaging = useMemo(() => flattenStagingFiles(staging), [staging]);
  const selectedStagingPath = getSelectedStagingPath(flow);
  const previewUrl = useStagingPreviewUrl(
    gateway,
    workspaceRoot,
    selectedStagingPath,
    flatStaging,
  );

  if (flow.kind === "closed") return null;

  const titleByKind = CREATION_MODAL_TITLES[flow.targetKind];
  const resolvedSystem = getSystemById(flow.context.systemId);
  const resolvedRegion = flow.context.regionId
    ? indexes.regionsById.get(flow.context.regionId)
    : undefined;
  const resolvedSpecimen = flow.context.specimenId
    ? indexes.specimensById.get(flow.context.specimenId)
    : undefined;
  const breadcrumb = buildCreationBreadcrumb(flow, indexes);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={titleByKind}
      data-testid="creation-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <button
        type="button"
        aria-label="Fechar modal ao clicar fora"
        onClick={() => onDispatch({ type: "CLOSE" })}
        className="fixed inset-0 cursor-default border-0 p-0"
        style={{ backgroundColor: "rgb(0 0 0 / 0.52)" }}
      />
      <div
        className="animate-popover-down relative z-10 flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl text-sm hud-surface"
        style={{ color: "var(--color-foreground)" }}
      >
        <div
          className="flex items-center justify-between border-b px-5 py-3.5"
          style={{ borderColor: "var(--color-border)" }}
        >
          <div>
            <h2 className="text-base font-semibold">{titleByKind}</h2>
            {breadcrumb && (
              <p
                className="mt-0.5 text-xs"
                style={{ color: "var(--color-interest)" }}
              >
                {breadcrumb}
              </p>
            )}
          </div>
          <button
            type="button"
            aria-label="Fechar modal"
            onClick={() => onDispatch({ type: "CLOSE" })}
            className="btn-tactile cursor-pointer rounded-lg p-1.5 hover:opacity-80"
            style={{ color: "var(--color-muted-foreground)" }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {flow.kind === "needs-parent-context" ? (
            <ParentContextStep
              targetKind={flow.targetKind}
              context={flow.context}
              indexes={indexes}
              onDispatch={onDispatch}
              onQuickCreateRegion={onQuickCreateRegion}
              onQuickCreateSpecimen={onQuickCreateSpecimen}
            />
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onConfirm();
              }}
              className="space-y-4"
            >
              {flow.kind === "failed" && (
                <div
                  role="alert"
                  className="rounded-lg px-3 py-2 text-xs"
                  style={{
                    backgroundColor: "var(--color-destructive-soft)",
                    color: "var(--color-destructive)",
                  }}
                >
                  {flow.errorMessage}
                </div>
              )}

              {flow.targetKind !== "view" ? (
                <EntityNameStep
                  targetKind={flow.targetKind}
                  systemId={flow.context.systemId}
                  regionFolderSlug={resolvedRegion?.folderSlug}
                  nameDraft={flow.nameDraft}
                  onDispatch={onDispatch}
                />
              ) : (
                <ViewSelectionStep
                  viewTypeId={flow.viewTypeId}
                  selectedStagingPath={flow.selectedStagingPath}
                  flatStaging={flatStaging}
                  previewUrl={previewUrl}
                  systemId={resolvedSystem?.id}
                  regionFolderSlug={resolvedRegion?.folderSlug}
                  specimenFolderSlug={resolvedSpecimen?.folderSlug}
                  onDispatch={onDispatch}
                />
              )}

              <div
                className="flex items-center justify-between border-t pt-3.5"
                style={{ borderColor: "var(--color-border)" }}
              >
                <span
                  className="text-xs"
                  style={{ color: "var(--color-muted-foreground)" }}
                >
                  {flow.targetKind === "view" && flow.viewTypeId
                    ? getViewTypeById(flow.viewTypeId)?.label
                    : `Workspace: ${atlas.workspaceName}`}
                </span>
                <div className="flex gap-2">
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
                    type="submit"
                    disabled={isCreationSubmitDisabled(flow)}
                    className="btn-tactile cursor-pointer rounded-lg px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40"
                    style={{
                      backgroundColor: "var(--color-interest)",
                      color: "var(--color-interest-foreground)",
                    }}
                  >
                    {flow.kind === "committing" ? "Salvando..." : titleByKind}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
