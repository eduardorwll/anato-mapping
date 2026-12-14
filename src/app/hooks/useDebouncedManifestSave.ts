import { useCallback, useEffect, useRef } from "react";
import {
  type AtlasDocumentV2,
  serializeAtlasDocument,
} from "../../packages/annotation-schema/index";
import type { WorkspaceGateway } from "../../packages/workspace-gateway/index";
import { UI_LIMITS } from "../config/ui-config";

/**
 * Coalesces rapid text edits (e.g. typing Pin description/etymology/synonyms)
 * into a single atomic `atlas.json` write, while offering `flushNow()` for
 * explicit saves, exports, or exiting to the Home menu.
 */
export function useDebouncedManifestSave(
  gateway: WorkspaceGateway,
  delayMs = UI_LIMITS.manifestSaveDebounceMs,
) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRef = useRef<{ root: string; atlas: AtlasDocumentV2 } | null>(
    null,
  );

  const flushNow = useCallback(async () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const pending = pendingRef.current;
    if (!pending) return;
    pendingRef.current = null;
    await gateway.saveManifest(
      pending.root,
      serializeAtlasDocument(pending.atlas),
    );
  }, [gateway]);

  const scheduleSave = useCallback(
    (root: string, atlas: AtlasDocumentV2) => {
      pendingRef.current = { root, atlas };
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        void flushNow();
      }, delayMs);
    },
    [delayMs, flushNow],
  );

  const cancelPending = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    pendingRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return { scheduleSave, flushNow, cancelPending };
}
