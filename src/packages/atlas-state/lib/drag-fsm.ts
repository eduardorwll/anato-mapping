import type { AtlasDocumentV2 } from "../../annotation-schema/index";
import {
  canReparent,
  type DragSource,
  type DropTarget,
  type ReparentCheck,
} from "../../atlas-hierarchy/index";

export type DragMoveState =
  | { kind: "idle" }
  | { kind: "dragging"; source: DragSource }
  | {
      kind: "hovering-target";
      source: DragSource;
      target: DropTarget;
      check: ReparentCheck;
    }
  | {
      kind: "committing-move";
      source: DragSource;
      target: DropTarget;
    };

export type DragMoveEvent =
  | { type: "DRAG_START"; source: DragSource }
  | { type: "DRAG_OVER"; target: DropTarget; atlas: AtlasDocumentV2 }
  | { type: "DRAG_LEAVE" }
  | { type: "DROP"; target: DropTarget; atlas: AtlasDocumentV2 }
  | { type: "COMMIT_DONE" }
  | { type: "CANCEL" };

export function reduceDragMove(
  state: DragMoveState,
  event: DragMoveEvent,
): DragMoveState {
  switch (event.type) {
    case "DRAG_START":
      return { kind: "dragging", source: event.source };
    case "DRAG_OVER": {
      if (state.kind === "idle" || state.kind === "committing-move") {
        return state;
      }
      const check = canReparent(state.source, event.target, event.atlas);
      return {
        kind: "hovering-target",
        source: state.source,
        target: event.target,
        check,
      };
    }
    case "DRAG_LEAVE":
      if (state.kind === "hovering-target") {
        return { kind: "dragging", source: state.source };
      }
      return state;
    case "DROP": {
      if (state.kind !== "dragging" && state.kind !== "hovering-target") {
        return state;
      }
      const check = canReparent(state.source, event.target, event.atlas);
      if (!check.valid) {
        return { kind: "idle" };
      }
      return {
        kind: "committing-move",
        source: state.source,
        target: event.target,
      };
    }
    case "COMMIT_DONE":
    case "CANCEL":
      return { kind: "idle" };
  }
}
