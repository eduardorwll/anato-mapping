import { useEffect, useState } from "react";
import type { WorkspaceGateway } from "../../packages/workspace-gateway/index";
import type { FlatStagingFile } from "./ViewSelectionStep";

export function useStagingPreviewUrl(
  gateway: WorkspaceGateway,
  workspaceRoot: string,
  selectedStagingPath: string | null,
  flatStaging: readonly FlatStagingFile[],
): string | null {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedStagingPath) {
      setPreviewUrl(null);
      return;
    }
    const item = flatStaging.find(
      (f) => f.relativePath === selectedStagingPath,
    );
    if (!item) {
      setPreviewUrl(null);
      return;
    }

    let cancelled = false;
    let revokeFn: (() => void) | undefined;

    gateway
      .loadImageByRelPath(workspaceRoot, item.relativePath, item.mimeType)
      .then((res) => {
        if (cancelled) {
          res.revoke();
          return;
        }
        revokeFn = res.revoke;
        setPreviewUrl(res.url);
      })
      .catch(() => {
        if (!cancelled) setPreviewUrl(null);
      });

    return () => {
      cancelled = true;
      revokeFn?.();
    };
  }, [flatStaging, gateway, selectedStagingPath, workspaceRoot]);

  return previewUrl;
}
