// Icon tap behavior (under Interactions) in the tile card's editor: a menu
// with the card's own action, Connect or disconnect, and Home Assistant
// action, which shows Home Assistant's own action picker below it. As the
// Prusa Connect card's menus for its views. Pure, so the unit tests can check it.
import { isConnection } from "../card/options";
import { select, type Config } from "../ha";

const ACTION = "icon_tap_action";
// The menu's name in the tile editor's form (never saved)
export const ICON_TAP_MENU = "svs_icon_tap";

/** The subwoofers a tap on the driver connects or disconnects: the card's own, or in the panel card, a group's member subwoofers. */
export type Connects = "subwoofer" | "members";

const CHOICES: [string, string][] = [["connection", "Connect or disconnect"], ["action", "Home Assistant action"]];
const CONNECTION_HELP: Record<Connects, string> = {
  subwoofer: "Disconnects a connected subwoofer, and reconnects one that is not connected.",
  members: "Disconnects the member subwoofers when all are connected, and otherwise reconnects those that are not.",
};

/** The menu's choice for a configuration. */
export const iconTapMenu = (config: Config): string => (isConnection(config[ACTION]) ? "connection" : "action");

/** The tile editor's form with the menu, and Home Assistant's picker only for Home Assistant action. */
export function withIconTap(schema: Config[], connects: Connects, menu: string): Config[] {
  return schema.flatMap((item) => {
    if (Array.isArray(item.schema)) return [{ ...item, schema: withIconTap(item.schema, connects, menu) }];
    if (item.name !== ACTION) return [item];
    return [
      {
        name: ICON_TAP_MENU, label: "Icon tap behavior", required: true, selector: select(CHOICES),
        helper: menu === "action" ? "Runs the Home Assistant action chosen below." : CONNECTION_HELP[connects],
      },
      ...(menu === "action" ? [{ ...item, label: "Home Assistant icon tap action" }] : []),
    ];
  });
}

/** The tile editor's configuration: without the card's own action, which the tile card does not know, and with the menu's choice when it shows. */
export function toIconTap(config: Config, connects?: Connects): { tile: Config; menu?: string } {
  const tile = { ...config };
  if (isConnection(tile[ACTION])) delete tile[ACTION];
  return { tile, menu: connects && iconTapMenu(config) };
}

/**
 * The configuration to save, from the tile editor's. Connect or disconnect
 * is the card's default, so it is left out. Home Assistant action with none
 * chosen is saved as Home Assistant's own default for a volume (none), as
 * leaving it out would mean the card's default.
 */
export function fromIconTap(config: Config, before: Config): Config {
  const { [ICON_TAP_MENU]: menu, ...next } = config;
  if (menu === "connection") delete next[ACTION];
  else if (menu === "action") next[ACTION] ??= { action: "none" };
  // No menu (a group with no subwoofers to connect): the card's own action stays as it was written
  else if (before[ACTION] && isConnection(before[ACTION])) next[ACTION] ??= before[ACTION];
  return next;
}
