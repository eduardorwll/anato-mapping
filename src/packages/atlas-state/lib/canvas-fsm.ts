import type { Point2D } from "../../viewport-math/index";

export type PinReuseScope = "specimen" | "atlas";

export type CanvasInteractionState =
  | { kind: "idle" }
  | {
      kind: "panning";
      pointerId: number;
      startX: number;
      startY: number;
      origOffsetX: number;
      origOffsetY: number;
      moved: boolean;
    }
  | {
      kind: "pin-dragging";
      placementId: string;
      pinId: string;
      pointerId: number;
      startX: number;
      startY: number;
      latestPercent: Point2D;
      moved: boolean;
    }
  | {
      kind: "picking-pin-action";
      percent: Point2D;
      anchorClient: Point2D;
      panel: "menu" | "new-form" | "reuse-picker";
      scope: PinReuseScope;
      query: string;
    }
  | {
      kind: "camera-gliding";
      targetPinId?: string;
    };

export type CanvasInteractionEvent =
  | {
      type: "START_PAN";
      pointerId: number;
      startX: number;
      startY: number;
      origOffsetX: number;
      origOffsetY: number;
    }
  | { type: "MARK_PAN_MOVED" }
  | {
      type: "START_PIN_DRAG";
      placementId: string;
      pinId: string;
      pointerId: number;
      startX: number;
      startY: number;
      initialPercent: Point2D;
    }
  | { type: "UPDATE_PIN_DRAG"; latestPercent: Point2D; moved: boolean }
  | { type: "END_POINTER" }
  | {
      type: "OPEN_PIN_ACTION_MENU";
      percent: Point2D;
      anchorClient: Point2D;
    }
  | { type: "OPEN_NEW_PIN_FORM" }
  | { type: "OPEN_REUSE_PICKER" }
  | { type: "BACK_TO_ACTION_MENU" }
  | { type: "SET_REUSE_SCOPE"; scope: PinReuseScope }
  | { type: "SET_REUSE_QUERY"; query: string }
  | { type: "CLOSE_PIN_ACTION_MENU" }
  | { type: "START_CAMERA_GLIDE"; targetPinId?: string }
  | { type: "END_CAMERA_GLIDE" };

function reducePinActionMenu(
  state: Extract<CanvasInteractionState, { kind: "picking-pin-action" }>,
  event: CanvasInteractionEvent,
): CanvasInteractionState {
  switch (event.type) {
    case "OPEN_NEW_PIN_FORM":
      return { ...state, panel: "new-form" };
    case "OPEN_REUSE_PICKER":
      return { ...state, panel: "reuse-picker", scope: "specimen", query: "" };
    case "BACK_TO_ACTION_MENU":
      return { ...state, panel: "menu", query: "" };
    case "SET_REUSE_SCOPE":
      return { ...state, scope: event.scope };
    case "SET_REUSE_QUERY":
      return { ...state, query: event.query };
    case "CLOSE_PIN_ACTION_MENU":
      return { kind: "idle" };
    default:
      return state;
  }
}

export function reduceCanvasInteraction(
  state: CanvasInteractionState,
  event: CanvasInteractionEvent,
): CanvasInteractionState {
  if (event.type === "START_PAN") {
    return {
      kind: "panning",
      pointerId: event.pointerId,
      startX: event.startX,
      startY: event.startY,
      origOffsetX: event.origOffsetX,
      origOffsetY: event.origOffsetY,
      moved: false,
    };
  }
  if (event.type === "START_PIN_DRAG") {
    return {
      kind: "pin-dragging",
      placementId: event.placementId,
      pinId: event.pinId,
      pointerId: event.pointerId,
      startX: event.startX,
      startY: event.startY,
      latestPercent: event.initialPercent,
      moved: false,
    };
  }
  if (event.type === "OPEN_PIN_ACTION_MENU") {
    return {
      kind: "picking-pin-action",
      percent: event.percent,
      anchorClient: event.anchorClient,
      panel: "menu",
      scope: "specimen",
      query: "",
    };
  }
  if (event.type === "START_CAMERA_GLIDE") {
    return { kind: "camera-gliding", targetPinId: event.targetPinId };
  }
  if (state.kind === "picking-pin-action") {
    return reducePinActionMenu(state, event);
  }
  if (event.type === "MARK_PAN_MOVED" && state.kind === "panning") {
    return { ...state, moved: true };
  }
  if (event.type === "UPDATE_PIN_DRAG" && state.kind === "pin-dragging") {
    return {
      ...state,
      latestPercent: event.latestPercent,
      moved: state.moved || event.moved,
    };
  }
  if (
    event.type === "END_POINTER" &&
    (state.kind === "panning" || state.kind === "pin-dragging")
  ) {
    return { kind: "idle" };
  }
  if (event.type === "END_CAMERA_GLIDE" && state.kind === "camera-gliding") {
    return { kind: "idle" };
  }
  return state;
}
