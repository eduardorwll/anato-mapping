import { Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  getSystemPathLabels,
  getViewTypeById,
  matchesIndexedQuery,
  normalizeSearchText,
  searchSystems,
  searchViewTypes,
} from "../../packages/anatomy-vocabulary/index";
import {
  type AtlasDerivedIndexes,
  type AtlasDocumentV2,
  searchPins,
} from "../../packages/annotation-schema/index";
import type { InspectorSelection } from "../../packages/atlas-state/index";

export interface GlobalSearchResult {
  key: string;
  label: string;
  badge: string;
  selection: InspectorSelection;
  viewIdToActivate?: string;
}

interface GlobalSearchBarProps {
  atlas: AtlasDocumentV2 | null;
  indexes: AtlasDerivedIndexes | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectSearchResult: (result: GlobalSearchResult) => void;
}

function collectPinAndEntityResults(
  atlas: AtlasDocumentV2,
  indexes: AtlasDerivedIndexes,
  q: string,
  normQ: string,
): GlobalSearchResult[] {
  const results: GlobalSearchResult[] = [];
  for (const pin of searchPins(atlas, q, { kind: "atlas" }, indexes)) {
    const placements = indexes.placementsByPinId.get(pin.id) ?? [];
    const firstPl = placements[0];
    if (!firstPl) continue;
    results.push({
      key: `pin-${pin.id}`,
      label: pin.name,
      badge: `Pin · ${placements.length}v`,
      selection: {
        kind: "pin",
        viewId: firstPl.viewId,
        placementId: firstPl.id,
        pinId: pin.id,
      },
      viewIdToActivate: firstPl.viewId,
    });
  }
  for (const spec of atlas.specimens) {
    if (normalizeSearchText(spec.name).includes(normQ)) {
      results.push({
        key: `spec-${spec.id}`,
        label: spec.name,
        badge: "Peça",
        selection: { kind: "specimen", specimenId: spec.id },
      });
    }
  }
  for (const reg of atlas.regions) {
    if (normalizeSearchText(reg.name).includes(normQ)) {
      results.push({
        key: `reg-${reg.id}`,
        label: reg.name,
        badge: "Região",
        selection: { kind: "region", regionId: reg.id },
      });
    }
  }
  return results;
}

function buildSearchResults(
  atlas: AtlasDocumentV2,
  indexes: AtlasDerivedIndexes,
  rawQuery: string,
): GlobalSearchResult[] {
  const q = rawQuery.trim();
  if (!q) return [];
  const normQ = normalizeSearchText(q);
  const results = collectPinAndEntityResults(atlas, indexes, q, normQ);

  const matchingViewIds = new Set(searchViewTypes(q).map((v) => v.id));
  for (const view of atlas.views) {
    const vt = getViewTypeById(view.viewTypeId);
    const matched =
      matchingViewIds.has(view.viewTypeId) ||
      Boolean(vt && matchesIndexedQuery(vt, q));
    if (!matched) continue;
    const spec = indexes.specimensById.get(view.specimenId);
    results.push({
      key: `view-${view.id}`,
      label: `${spec?.name ?? "Peça"} · ${vt?.label ?? view.viewTypeId}`,
      badge: "Vista",
      selection: { kind: "view", viewId: view.id },
      viewIdToActivate: view.id,
    });
  }

  for (const sys of searchSystems(q)) {
    results.push({
      key: `sys-${sys.id}`,
      label: getSystemPathLabels(sys.id).join(" › "),
      badge: "Sistema",
      selection: { kind: "system", systemId: sys.id },
    });
  }

  return results.slice(0, 10);
}

export function GlobalSearchBar({
  atlas,
  indexes,
  searchQuery,
  onSearchChange,
  onSelectSearchResult,
}: GlobalSearchBarProps) {
  const [searchFocused, setSearchFocused] = useState(false);
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
    };
  }, []);

  const searchResults = useMemo(() => {
    if (!atlas || !indexes) return [];
    return buildSearchResults(atlas, indexes, searchQuery);
  }, [atlas, indexes, searchQuery]);

  return (
    <div className="relative max-w-md flex-1">
      <Search
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
        style={{ color: "var(--color-muted-foreground)" }}
      />
      <input
        type="text"
        value={searchQuery}
        onFocus={() => {
          if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
          setSearchFocused(true);
        }}
        onBlur={() => {
          if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
          blurTimerRef.current = setTimeout(() => setSearchFocused(false), 150);
        }}
        onChange={(e) => onSearchChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && searchResults[0]) {
            onSelectSearchResult(searchResults[0]);
            setSearchFocused(false);
          }
        }}
        placeholder="Buscar pins, sinônimos, vistas, sistemas..."
        aria-label="Pesquisa global no Atlas"
        className="h-9 w-full rounded-lg pl-9 pr-8 text-sm focus:outline-none"
        style={{
          backgroundColor: "var(--color-muted)",
          color: "var(--color-foreground)",
          border: "1px solid var(--color-border)",
        }}
      />
      {searchQuery && (
        <button
          type="button"
          aria-label="Limpar busca"
          onClick={() => onSearchChange("")}
          className="btn-tactile absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer"
          style={{ color: "var(--color-muted-foreground)" }}
        >
          <X className="h-4 w-4" />
        </button>
      )}

      {searchFocused && searchResults.length > 0 && (
        <div
          data-testid="global-search-results"
          className="animate-popover-down absolute left-0 right-0 top-full mt-1.5 overflow-hidden rounded-xl p-1.5 text-sm hud-surface"
        >
          {searchResults.map((res) => (
            <button
              key={res.key}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onSelectSearchResult(res);
                setSearchFocused(false);
              }}
              className="btn-tactile flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-left hover:opacity-90"
              style={{ color: "var(--color-foreground)" }}
            >
              <span className="truncate font-medium">{res.label}</span>
              <span
                className="shrink-0 rounded px-2 py-0.5 font-mono text-xs"
                style={{
                  backgroundColor: "var(--color-muted)",
                  color: "var(--color-interest)",
                }}
              >
                {res.badge}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
