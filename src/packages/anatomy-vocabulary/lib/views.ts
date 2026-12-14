import { parseVocabularyLine, searchVocabulary } from "./indexer";
import type { ViewVocabularyItem } from "./types";

const RAW_VIEW_SPECS: ReadonlyArray<{ id: string; raw: string }> = [
  { id: "vista-anterior", raw: "Vista anterior (ventral; frontal)" },
  { id: "vista-posterior", raw: "Vista posterior (dorsal)" },
  { id: "vista-superior", raw: "Vista superior (cranial)" },
  { id: "vista-inferior", raw: "Vista inferior (caudal)" },
  { id: "vista-medial", raw: "Vista medial" },
  { id: "vista-lateral", raw: "Vista lateral" },
  { id: "vista-rostral", raw: "Vista rostral" },
  { id: "vista-proximal", raw: "Vista proximal" },
  { id: "vista-distal", raw: "Vista distal" },
  { id: "vista-mesial", raw: "Vista mesial" },
  { id: "vista-anterolateral", raw: "Vista anterolateral" },
  { id: "vista-anteromedial", raw: "Vista anteromedial" },
  { id: "vista-posterolateral", raw: "Vista posterolateral" },
  { id: "vista-posteromedial", raw: "Vista posteromedial" },
  { id: "vista-superolateral", raw: "Vista superolateral" },
  { id: "vista-superomedial", raw: "Vista superomedial" },
  { id: "vista-inferolateral", raw: "Vista inferolateral" },
  { id: "vista-inferomedial", raw: "Vista inferomedial" },
  { id: "vista-anterosuperior", raw: "Vista anterosuperior" },
  { id: "vista-anteroinferior", raw: "Vista anteroinferior" },
  { id: "vista-posterosuperior", raw: "Vista posterosuperior" },
  { id: "vista-posteroinferior", raw: "Vista posteroinferior" },
  { id: "vista-obliqua", raw: "Vista oblíqua (geral)" },
  { id: "vista-anterosuperolateral", raw: "Vista anterosuperolateral" },
  { id: "vista-anterosuperomedial", raw: "Vista anterosuperomedial" },
  { id: "vista-anteroinferolateral", raw: "Vista anteroinferolateral" },
  { id: "vista-anteroinferomedial", raw: "Vista anteroinferomedial" },
  { id: "vista-posterosuperolateral", raw: "Vista posterosuperolateral" },
  { id: "vista-posterosuperomedial", raw: "Vista posterosuperomedial" },
  { id: "vista-posteroinferolateral", raw: "Vista posteroinferolateral" },
  { id: "vista-posteroinferomedial", raw: "Vista posteroinferomedial" },
  { id: "vista-palmar", raw: "Vista palmar (volar)" },
  { id: "vista-dorsal-da-mao", raw: "Vista dorsal da mão" },
  { id: "vista-plantar", raw: "Vista plantar" },
  { id: "vista-dorsal-do-pe", raw: "Vista dorsal do pé" },
  {
    id: "vista-intracraniana-endocraniana",
    raw: "Vista intracraniana endocraniana (interna; intracraniana)",
  },
  {
    id: "vista-extracraniana-exocraniana",
    raw: "Vista extracraniana exocraniana (externa)",
  },
  { id: "vista-oclusal", raw: "Vista oclusal" },
  { id: "vista-vestibular", raw: "Vista vestibular" },
  { id: "vista-lingual", raw: "Vista lingual" },
  { id: "vista-palatina", raw: "Vista palatina" },
  { id: "vista-apical", raw: "Vista apical" },
  { id: "vista-basal", raw: "Vista basal" },
];

export const VIEW_VOCABULARY: readonly ViewVocabularyItem[] = Object.freeze(
  RAW_VIEW_SPECS.map((spec) => {
    const parsed = parseVocabularyLine(spec.raw);
    return Object.freeze({
      id: spec.id,
      label: parsed.label,
      displayLabel: parsed.displayLabel,
      aliases: parsed.aliases,
      searchTokens: parsed.searchTokens,
    });
  }),
);

const VIEW_BY_ID = new Map(VIEW_VOCABULARY.map((item) => [item.id, item]));

export function getViewTypeById(
  id: string | null | undefined,
): ViewVocabularyItem | undefined {
  if (!id) return undefined;
  return VIEW_BY_ID.get(id);
}

export function searchViewTypes(query: string): ViewVocabularyItem[] {
  return searchVocabulary(VIEW_VOCABULARY, query);
}
