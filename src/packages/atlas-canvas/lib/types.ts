import type { Point2D, Size2D } from "../../viewport-math/index";

export type CanvasMode = "author" | "visualize";
export type CanvasBackdrop = "theme" | "dark" | "checker" | "light";

export interface CanvasLayerState {
  showLabels: boolean;
  showNumbers: boolean;
  backdrop: CanvasBackdrop;
}

export interface CanvasFocusRequest {
  placementId: string;
  nonce: number;
}

export interface CanvasPinItem {
  placementId: string;
  pinId: string;
  name: string;
  synonyms: readonly string[];
  x: number;
  y: number;
  colorToken: string;
  viewCount: number;
}

export interface ReusablePinCandidate {
  pinId: string;
  name: string;
  synonyms: readonly string[];
  specimenIds: readonly string[];
  viewCount: number;
  alreadyInCurrentView: boolean;
}

export interface AtlasCanvasProps {
  imageUrl: string;
  imageAlt: string;
  pins: ReadonlyArray<CanvasPinItem>;
  visiblePlacementIds: ReadonlySet<string>;
  reusableCandidates: ReadonlyArray<ReusablePinCandidate>;
  currentSpecimenId: string;
  mode: CanvasMode;
  selectedPlacementId: string | null;
  focusRequest: CanvasFocusRequest | null;
  leftInsetPx?: number;
  rightInsetPx?: number;
  onImageNaturalSize?: (size: Size2D) => void;
  onSelectPlacement: (placementId: string | null) => void;
  onCreateNewPin?: (percent: Point2D, name: string) => void;
  onReuseExistingPin?: (pinId: string, percent: Point2D) => void;
  onMovePlacement?: (placementId: string, percent: Point2D) => void;
}
