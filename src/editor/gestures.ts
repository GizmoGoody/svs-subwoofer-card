// The card's menu for each gesture in the tile card's Interactions, as the
// Prusa Connect card has them: the card's own actions (Toggle
// connection, and with member subwoofers, Expanded view) and Home Assistant action, which shows Home Assistant's own
// action picker below it. Tap behavior and Icon tap behavior show at once,
// the others under Add interaction, where Home Assistant puts them. Pure,
// so the unit tests can check it.
import { cardActionOf, CONNECTION_TOGGLE, defaultAction, GESTURES, isCardAction, EXPANDED_VIEW } from "../card/options";
import { select, type Config } from "@gizmogoody/card-package";

/** The subwoofers a tap on the driver connects or disconnects: the card's own, or a group's member subwoofers. */
export type Connects = "subwoofer" | "members";

/** What the menus offer: the connection to toggle, if any, and whether the card has member subwoofers. */
export type Offers = { connects?: Connects; members: boolean };

/** A gesture's menu's name in the tile editor's form (never saved). */
export const menuName = (gesture: string): string => `svs_${gesture}`;

// Each gesture's menu label, and the label of Home Assistant's picker below it
const LABELS: Record<string, [string, string]> = {
  tap_action: ["Tap behavior", "Home Assistant tap action"],
  icon_tap_action: ["Icon tap behavior", "Home Assistant icon tap action"],
  hold_action: ["Hold behavior", "Home Assistant hold action"],
  icon_hold_action: ["Icon hold behavior", "Home Assistant icon hold action"],
  double_tap_action: ["Double tap behavior", "Home Assistant double tap action"],
  icon_double_tap_action: ["Icon double tap behavior", "Home Assistant icon double tap action"],
};
// Home Assistant's own default for a gesture the card has its own default
// for: saved for Home Assistant action with nothing chosen, as leaving it
// out would mean the card's default (none: a volume's icon does nothing)
const HA_DEFAULTS: Record<string, string> = { tap_action: "more-info", icon_tap_action: "none" };
// A menu's choices, by the action each saves
const CHOICES: Record<string, string> = { [CONNECTION_TOGGLE]: "connection", [EXPANDED_VIEW]: "expanded" };
const SAVED: Record<string, string> = { connection: CONNECTION_TOGGLE, expanded: EXPANDED_VIEW };

const CONNECTION_HELP: Record<Connects, string> = {
  subwoofer: "Disconnects a connected subwoofer, and reconnects one that is not connected.",
  members: "Disconnects the member subwoofers when all are connected, and otherwise reconnects those that are not.",
};

/** Whether the menus show: only when the card has an action of its own to offer. */
export const showsMenus = (offers: Offers): boolean => !!offers.connects || offers.members;

/** Each gesture's menu choice: one of the card's actions, or action. */
export function gestureMenus(config: Config, members: boolean): Record<string, string> {
  return Object.fromEntries(GESTURES.map((g) => {
    const action = cardActionOf(config, g, members);
    return [g, action ? CHOICES[action] : "action"];
  }));
}

function choicesFor(offers: Offers, chosen: string): [string, string][] {
  return [
    ...(offers.connects || chosen === "connection" ? [["connection", "Toggle connection"] as [string, string]] : []),
    ...(offers.members || chosen === "expanded" ? [["expanded", "Expanded view"] as [string, string]] : []),
    ["action", "Home Assistant action"],
  ];
}

function helpFor(chosen: string, offers: Offers): string {
  if (chosen === "connection") return CONNECTION_HELP[offers.connects ?? "subwoofer"];
  if (chosen === "expanded") return "Shows the member subwoofers, or collapses the card from the expanded view.";
  return "Runs the Home Assistant action chosen below.";
}

/** A gesture's menu, and Home Assistant's picker for it only for Home Assistant action. */
function gestureItems(picker: Config, offers: Offers, menus: Record<string, string>): Config[] {
  const gesture = picker.name, chosen = menus[gesture];
  return [
    { name: menuName(gesture), label: LABELS[gesture][0], helper: helpFor(chosen, offers), required: true, selector: select(choicesFor(offers, chosen)) },
    ...(chosen === "action" ? [{ ...picker, label: LABELS[gesture][1] }] : []),
  ];
}

/**
 * The tile editor's form with the menus in place of Home Assistant's
 * pickers. Under Add interaction, each gesture is one item named as its
 * action (as Add interaction finds it): its menu, and its picker.
 */
export function withGestures(schema: Config[], offers: Offers, menus: Record<string, string>): Config[] {
  return schema.flatMap((item) => {
    if (item.type === "optional_actions" && Array.isArray(item.schema)) {
      return [{
        ...item,
        schema: item.schema.map((s: Config) => (s.name in LABELS
          ? { name: s.name, label: LABELS[s.name][0], type: "grid", flatten: true, column_min_width: "100%", schema: gestureItems(s, offers, menus) }
          : s)),
      }];
    }
    if (Array.isArray(item.schema)) return [{ ...item, schema: withGestures(item.schema, offers, menus) }];
    return item.name in LABELS ? gestureItems(item, offers, menus) : [item];
  });
}

/**
 * The tile editor's configuration: without the card's own actions, which
 * the tile card does not know, and with each menu's choice when they show.
 * A gesture under Add interaction set to one of the card's actions keeps
 * its name, so Add interaction shows it.
 */
export function toGestures(config: Config, offers: Offers): { tile: Config; form?: Config } {
  const tile = { ...config };
  const custom = GESTURES.filter((g) => isCardAction(tile[g]));
  for (const g of custom) delete tile[g];
  if (!showsMenus(offers)) return { tile };
  const menus = gestureMenus(config, offers.members);
  const form: Config = { ...tile, ...Object.fromEntries(custom.map((g) => [g, undefined])) };
  for (const g of GESTURES) form[menuName(g)] = menus[g];
  return { tile, form };
}

/**
 * The configuration to save, from the tile editor's. A card's action that
 * is the gesture's default is left out. Home Assistant action with nothing
 * chosen, for a gesture with a default of the card's, is saved as Home
 * Assistant's default. Without the menus, the card's own actions stay as
 * they were written.
 */
export function fromGestures(config: Config, before: Config, members: boolean): Config {
  const next = { ...config };
  for (const g of GESTURES) {
    const menu = next[menuName(g)];
    delete next[menuName(g)];
    if (menu === undefined) {
      if (isCardAction(before[g])) next[g] ??= before[g];
    } else if (menu !== "action") {
      if (SAVED[menu] === defaultAction(g, members)) delete next[g];
      else next[g] = { action: SAVED[menu] };
    } else if (next[g] === undefined && defaultAction(g, members)) {
      next[g] = { action: HA_DEFAULTS[g] };
    } else if (next[g] === undefined) {
      delete next[g];
    }
  }
  return next;
}
