// The card's own helpers. Home Assistant's types and the helpers every
// GizmoGoody card uses come from the GizmoGoody card package.
import type { HassEntity } from "@gizmogoody/card-package";

/** Whether an entity is missing or unavailable: its controls are grayed out. */
export const unavailable = (stateObj?: HassEntity): boolean => !stateObj || stateObj.state === "unavailable";

/** Help for a menu, as the Prusa Connect card's: what it is for, then what the choice made does. */
export const choiceHelp = (lead: string, chosen: unknown, help: Record<string, string>): string =>
  [lead, help[String(chosen)]].filter(Boolean).join(" ");
