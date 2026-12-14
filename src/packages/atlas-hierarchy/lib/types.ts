export type DragSource =
  | {
      kind: "staging-file";
      relativePath: string;
      fileName: string;
      mimeType: string;
    }
  | {
      kind: "staging-directory";
      relativePath: string;
      name: string;
      firstImagePath: string | null;
    }
  | { kind: "view"; viewId: string }
  | { kind: "specimen"; specimenId: string }
  | { kind: "region"; regionId: string };

export type DropTarget =
  | { kind: "system"; systemId: string }
  | { kind: "region"; regionId: string }
  | { kind: "specimen"; specimenId: string };

export type ReparentAction =
  | "promote-staging"
  | "guide-create-from-staging"
  | "move-view"
  | "move-specimen"
  | "move-region";

export type ReparentCheck =
  { valid: true; action: ReparentAction } | { valid: false; reason: string };

export interface FilesystemMovePlan {
  fromRelPath: string;
  toRelPath: string;
  isDirectory: boolean;
}
