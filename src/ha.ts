// The card's own helpers. Home Assistant's types and the helpers every
// GizmoGoody card uses come from the GizmoGoody card package.
import type { HassEntity } from "@gizmogoody/card-package";

/** Whether an entity is missing or unavailable: its controls are grayed out. */
export const unavailable = (stateObj?: HassEntity): boolean => !stateObj || stateObj.state === "unavailable";

