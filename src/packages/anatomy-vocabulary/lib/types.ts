export interface VocabularySearchable {
  readonly label: string;
  readonly displayLabel: string;
  readonly aliases: readonly string[];
  readonly searchTokens: readonly string[];
}

export interface SystemVocabularyNode extends VocabularySearchable {
  readonly id: string;
  readonly parentSystemId: string | null;
  readonly isLeaf: boolean;
  readonly colorToken: string;
}

export interface ViewVocabularyItem extends VocabularySearchable {
  readonly id: string;
}
