/**
 * Centralized UI storage keys and layout/performance bounds for `src/app/`.
 */
export const UI_STORAGE_KEYS = {
  theme: "anato-mapping.theme",
  recentWorkspaces: "anato-mapping.recent-workspaces",
  sidebarWidth: "anato-mapping.sidebar.width",
  sidebarSplitRatio: "anato-mapping.sidebar.split-ratio",
  inspectorWidth: "anato-mapping.inspector.width",
} as const;

export const UI_LIMITS = {
  sidebarWidth: { default: 352, min: 260, max: 560 },
  sidebarSplit: { default: 56, min: 20, max: 80 },
  inspectorWidth: { default: 384, min: 300, max: 580 },
  manifestSaveDebounceMs: 300,
  imageCacheMaxEntries: 32,
} as const;
