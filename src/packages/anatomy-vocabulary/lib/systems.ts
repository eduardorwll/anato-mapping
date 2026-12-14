import { parseVocabularyLine, searchVocabulary } from "./indexer";
import type { SystemVocabularyNode } from "./types";

interface RawSystemSpec {
  id: string;
  raw: string;
  parentSystemId: string | null;
  isLeaf: boolean;
  colorToken: string;
  extraAliases?: readonly string[];
}

const RAW_SYSTEM_SPECS: readonly RawSystemSpec[] = [
  {
    id: "sistema-esqueletico",
    raw: "Sistema esquelético",
    parentSystemId: null,
    isLeaf: true,
    colorToken: "--pin-cat-skeletal",
  },
  {
    id: "sistema-articular",
    raw: "Sistema articular",
    parentSystemId: null,
    isLeaf: true,
    colorToken: "--pin-cat-articular",
  },
  {
    id: "sistema-muscular",
    raw: "Sistema muscular",
    parentSystemId: null,
    isLeaf: true,
    colorToken: "--pin-cat-muscular",
  },
  {
    id: "sistema-tegumentar",
    raw: "Sistema tegumentar",
    parentSystemId: null,
    isLeaf: true,
    colorToken: "--pin-cat-integumentary",
  },
  {
    id: "sistema-circulatorio",
    raw: "Sistema circulatório",
    parentSystemId: null,
    isLeaf: false,
    colorToken: "--pin-cat-cardiovascular",
  },
  {
    id: "sistema-cardiovascular",
    raw: "Sistema cardiovascular",
    parentSystemId: "sistema-circulatorio",
    isLeaf: true,
    colorToken: "--pin-cat-cardiovascular",
    extraAliases: ["sistema circulatorio cardiovascular"],
  },
  {
    id: "sistema-linfatico",
    raw: "Sistema linfático",
    parentSystemId: "sistema-circulatorio",
    isLeaf: true,
    colorToken: "--pin-cat-lymphatic",
    extraAliases: ["sistema circulatorio linfatico"],
  },
  {
    id: "sistema-imunologico",
    raw: "Sistema imunológico (linfoide)",
    parentSystemId: null,
    isLeaf: true,
    colorToken: "--pin-cat-lymphatic",
  },
  {
    id: "sistema-respiratorio",
    raw: "Sistema respiratório",
    parentSystemId: null,
    isLeaf: true,
    colorToken: "--pin-cat-respiratory",
  },
  {
    id: "sistema-digestorio",
    raw: "Sistema digestório",
    parentSystemId: null,
    isLeaf: true,
    colorToken: "--pin-cat-digestive",
  },
  {
    id: "sistema-urinario",
    raw: "Sistema urinário",
    parentSystemId: null,
    isLeaf: true,
    colorToken: "--pin-cat-urinary",
  },
  {
    id: "sistema-genital",
    raw: "Sistema genital (reprodutor)",
    parentSystemId: null,
    isLeaf: false,
    colorToken: "--pin-cat-reproductive",
  },
  {
    id: "sistema-genital-masculino",
    raw: "Masculino",
    parentSystemId: "sistema-genital",
    isLeaf: true,
    colorToken: "--pin-cat-reproductive",
    extraAliases: ["sistema genital masculino", "sistema reprodutor masculino"],
  },
  {
    id: "sistema-genital-feminino",
    raw: "Feminino",
    parentSystemId: "sistema-genital",
    isLeaf: true,
    colorToken: "--pin-cat-reproductive",
    extraAliases: ["sistema genital feminino", "sistema reprodutor feminino"],
  },
  {
    id: "sistema-endocrino",
    raw: "Sistema endócrino",
    parentSystemId: null,
    isLeaf: true,
    colorToken: "--pin-cat-endocrine",
  },
  {
    id: "sistema-nervoso",
    raw: "Sistema nervoso",
    parentSystemId: null,
    isLeaf: false,
    colorToken: "--pin-cat-nervous",
  },
  {
    id: "sistema-nervoso-central",
    raw: "Sistema nervoso central (SNC)",
    parentSystemId: "sistema-nervoso",
    isLeaf: true,
    colorToken: "--pin-cat-nervous",
  },
  {
    id: "sistema-nervoso-periferico",
    raw: "Sistema nervoso periférico (SNP)",
    parentSystemId: "sistema-nervoso",
    isLeaf: true,
    colorToken: "--pin-cat-nervous",
  },
  {
    id: "orgaos-dos-sentidos",
    raw: "Órgãos dos sentidos (sistema sensorial)",
    parentSystemId: null,
    isLeaf: true,
    colorToken: "--pin-cat-sistemas",
  },
];

export const SYSTEM_VOCABULARY: readonly SystemVocabularyNode[] = Object.freeze(
  RAW_SYSTEM_SPECS.map((spec) => {
    const parsed = parseVocabularyLine(spec.raw, spec.extraAliases);
    return Object.freeze({
      id: spec.id,
      parentSystemId: spec.parentSystemId,
      isLeaf: spec.isLeaf,
      colorToken: spec.colorToken,
      label: parsed.label,
      displayLabel: parsed.displayLabel,
      aliases: parsed.aliases,
      searchTokens: parsed.searchTokens,
    });
  }),
);

const SYSTEM_BY_ID = new Map(SYSTEM_VOCABULARY.map((node) => [node.id, node]));

export function getSystemById(
  id: string | null | undefined,
): SystemVocabularyNode | undefined {
  if (!id) return undefined;
  return SYSTEM_BY_ID.get(id);
}

export function getRootSystems(): SystemVocabularyNode[] {
  return SYSTEM_VOCABULARY.filter((node) => node.parentSystemId === null);
}

export function getChildSystems(
  parentSystemId: string,
): SystemVocabularyNode[] {
  return SYSTEM_VOCABULARY.filter(
    (node) => node.parentSystemId === parentSystemId,
  );
}

export function getLeafSystems(): SystemVocabularyNode[] {
  return SYSTEM_VOCABULARY.filter((node) => node.isLeaf);
}

export function isLeafSystem(id: string | null | undefined): boolean {
  return Boolean(getSystemById(id)?.isLeaf);
}

export function getSystemPathLabels(id: string | null | undefined): string[] {
  const node = getSystemById(id);
  if (!node) return [];
  if (!node.parentSystemId) return [node.label];
  const parent = getSystemById(node.parentSystemId);
  return parent ? [parent.label, node.label] : [node.label];
}

export function resolveSystemColorToken(id: string | null | undefined): string {
  return getSystemById(id)?.colorToken ?? "--pin-cat-sistemas";
}

export function searchSystems(
  query: string,
  options?: { leavesOnly?: boolean },
): SystemVocabularyNode[] {
  const source = options?.leavesOnly ? getLeafSystems() : SYSTEM_VOCABULARY;
  return searchVocabulary(source, query);
}
