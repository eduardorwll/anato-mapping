import type { VocabularySearchable } from "./types";

/** Normalizes text for accent-insensitive, case-insensitive vocabulary search. */
export function normalizeSearchText(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export interface ParsedVocabularyLine {
  label: string;
  displayLabel: string;
  aliases: readonly string[];
  searchTokens: readonly string[];
}

export interface BuildSearchableOptions {
  readonly prefixWord?: "sistema" | "vista";
  readonly extraAliases?: readonly string[];
}

/**
 * Builds a unified searchable entry from a canonical label and synonym aliases.
 * Reused across controlled vocabularies (Systems, Views) and curator Pins.
 */
export function buildSearchableEntry(
  canonicalLabel: string,
  aliases: readonly string[],
  options?: BuildSearchableOptions,
): VocabularySearchable {
  const label = canonicalLabel
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const cleanAliases: string[] = [];
  const tokenSet = new Set<string>();

  const normLabel = normalizeSearchText(label);
  if (normLabel) tokenSet.add(normLabel);

  const prefix = options?.prefixWord;
  const hasPrefix = prefix ? normLabel.startsWith(`${prefix} `) : false;

  for (const rawAlias of [...aliases, ...(options?.extraAliases ?? [])]) {
    const cleaned = rawAlias
      .replace(/\u00a0/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!cleaned) continue;
    if (!cleanAliases.includes(cleaned)) {
      cleanAliases.push(cleaned);
    }
    const normAlias = normalizeSearchText(cleaned);
    if (!normAlias) continue;
    tokenSet.add(normAlias);
    if (prefix && hasPrefix && !normAlias.startsWith(`${prefix} `)) {
      tokenSet.add(`${prefix} ${normAlias}`);
    }
  }

  return {
    label,
    displayLabel: label,
    aliases: Object.freeze(cleanAliases),
    searchTokens: Object.freeze(Array.from(tokenSet)),
  };
}

/**
 * Parses a controlled vocabulary line following `docs/obsidian/Vocabulário/Indexação.md`:
 * extracts parenthesized synonyms (split by `;`) into `aliases` and `searchTokens`,
 * while keeping `label` strictly free of parentheses for clean UI rendering.
 */
export function parseVocabularyLine(
  raw: string,
  extraAliases: readonly string[] = [],
): ParsedVocabularyLine {
  const cleanedRaw = raw
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const aliases: string[] = [];

  for (const match of cleanedRaw.matchAll(/\(([^)]+)\)/g)) {
    const parts = match[1]
      .split(";")
      .map((s) => s.trim())
      .filter(Boolean);
    aliases.push(...parts);
  }

  const label = cleanedRaw
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/\s+/g, " ")
    .trim();

  const normLabel = normalizeSearchText(label);
  const prefixWord = normLabel.startsWith("sistema ")
    ? "sistema"
    : normLabel.startsWith("vista ")
      ? "vista"
      : undefined;

  const entry = buildSearchableEntry(label, aliases, {
    prefixWord,
    extraAliases,
  });

  const tokenSet = new Set(entry.searchTokens);
  tokenSet.add(normalizeSearchText(cleanedRaw));

  return {
    label: entry.label,
    displayLabel: entry.label,
    aliases: entry.aliases,
    searchTokens: Object.freeze(Array.from(tokenSet)),
  };
}

function scoreVocabularyItem(
  item: VocabularySearchable,
  normQuery: string,
): number {
  const normLabel = normalizeSearchText(item.label);

  if (normLabel === normQuery) return 400;
  if (item.searchTokens.some((t) => t === normQuery)) return 350;
  if (normLabel.startsWith(normQuery)) return 300;
  if (item.aliases.some((a) => normalizeSearchText(a).startsWith(normQuery))) {
    return 250;
  }
  if (item.searchTokens.some((t) => t.startsWith(normQuery))) return 220;

  const queryWords = normQuery.split(" ").filter(Boolean);
  if (
    queryWords.length > 0 &&
    queryWords.every((word) => item.searchTokens.some((t) => t.includes(word)))
  ) {
    return 150;
  }

  return 0;
}

/** Returns true if `query` matches either the canonical label or any synonym/alias. */
export function matchesIndexedQuery(
  item: VocabularySearchable,
  query: string,
): boolean {
  const normQuery = normalizeSearchText(query);
  if (!normQuery) return true;
  return scoreVocabularyItem(item, normQuery) > 0;
}

/** Filters and ranks indexed entries by relevance (canonical exact > alias > substring). */
export function searchIndexedEntries<T extends VocabularySearchable>(
  items: readonly T[],
  query: string,
): T[] {
  const normQuery = normalizeSearchText(query);
  if (!normQuery) return [...items];

  return items
    .map((item, idx) => ({
      item,
      idx,
      score: scoreVocabularyItem(item, normQuery),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.idx - b.idx)
    .map((entry) => entry.item);
}

/** Backwards-compatible alias for `searchIndexedEntries`. */
export const searchVocabulary = searchIndexedEntries;
