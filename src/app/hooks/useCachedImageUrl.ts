import { useCallback, useEffect, useRef, useState } from "react";
import type {
  LoadedImageResource,
  WorkspaceGateway,
} from "../../packages/workspace-gateway/index";
import { UI_LIMITS } from "../config/ui-config";

const MAX_CACHED_IMAGES = UI_LIMITS.imageCacheMaxEntries;

/**
 * LRU Blob-URL cache for specimen views and staging previews.
 * Eliminates repeated Rust IPC reads when switching back and forth between views.
 */
export function useCachedImageUrl(
  gateway: WorkspaceGateway,
  workspaceRoot: string | null,
  relPath: string | null,
  mimeType: string,
  onError?: () => void,
) {
  const cacheRef = useRef<Map<string, LoadedImageResource>>(new Map());
  const [resolved, setResolved] = useState<{
    key: string;
    url: string;
  } | null>(null);

  const clearAll = useCallback(() => {
    for (const res of cacheRef.current.values()) {
      res.revoke();
    }
    cacheRef.current.clear();
    setResolved(null);
  }, []);

  const invalidatePrefix = useCallback((prefixRelPath: string) => {
    const clean = prefixRelPath.replace(/\/+$/, "");
    for (const [key, res] of Array.from(cacheRef.current.entries())) {
      const idx = key.indexOf("::");
      const pathPart = idx >= 0 ? key.slice(idx + 2) : key;
      if (pathPart === clean || pathPart.startsWith(`${clean}/`)) {
        res.revoke();
        cacheRef.current.delete(key);
      }
    }
  }, []);

  const prevWorkspaceRootRef = useRef<string | null>(workspaceRoot);
  useEffect(() => {
    if (prevWorkspaceRootRef.current !== workspaceRoot) {
      prevWorkspaceRootRef.current = workspaceRoot;
      clearAll();
    }
  }, [clearAll, workspaceRoot]);

  useEffect(() => {
    return () => clearAll();
  }, [clearAll]);

  const activeKey =
    workspaceRoot && relPath ? `${workspaceRoot}::${relPath}` : null;

  useEffect(() => {
    if (!workspaceRoot || !relPath || !activeKey) {
      setResolved(null);
      return;
    }

    const cached = cacheRef.current.get(activeKey);
    if (cached) {
      // Touch for LRU freshness
      cacheRef.current.delete(activeKey);
      cacheRef.current.set(activeKey, cached);
      setResolved({ key: activeKey, url: cached.url });
      return;
    }

    let cancelled = false;
    setResolved(null);
    gateway
      .loadImageByRelPath(workspaceRoot, relPath, mimeType)
      .then((res) => {
        if (cancelled) {
          res.revoke();
          return;
        }
        const map = cacheRef.current;
        if (map.size >= MAX_CACHED_IMAGES) {
          const oldestKey = map.keys().next().value;
          if (oldestKey) {
            map.get(oldestKey)?.revoke();
            map.delete(oldestKey);
          }
        }
        map.set(activeKey, res);
        setResolved({ key: activeKey, url: res.url });
      })
      .catch(() => {
        if (!cancelled) {
          setResolved(null);
          onError?.();
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeKey, gateway, mimeType, onError, relPath, workspaceRoot]);

  const activeImageUrl =
    activeKey && resolved && resolved.key === activeKey ? resolved.url : null;

  return { activeImageUrl, invalidatePrefix, clearAll };
}
