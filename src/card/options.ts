// The card's own options: their checks, their defaults as the editor
// writes them, and the tile card's options as the card passes
// them on. Pure, so the unit tests can check them.
import {
  checkGroup, checkOptions, connectionBadgeOption, groupOf, isGroup as isOptionGroup, minimalGroup, minimalOptions, minimalTile, optionsOf, same,
  type Config, type HomeAssistant, type OptionGroup, type OptionGroups,
} from "@gizmogoody/card-package";
import { DEFAULT_PATTERN, FEATURES_STYLES, FINISHES, PRESETS_TYPE, VOLUME_TYPE } from "../const";
import { checkFeature, minimalFeature } from "../features/defaults";
import { isGroup, subwoofers, svsVolumes } from "../subwoofer/device";

// The options of the member subwoofers, kept out of the main subwoofer's tile
export const MEMBERS_KEYS = ["members"];

const hasFinish = (c: Config): boolean => (groupOf(c, "style").finish ?? "none") !== "none";
// The card's options in groups, described once: those with an equivalent on
// the Prusa Connect card are in the same groups there. The pattern and the
// features style do nothing without a finish, and when the card loads does
// nothing without an interaction that shows or hides the member subwoofers
export const GROUPS: OptionGroups = {
  style: { finish: { choices: FINISHES, default: "none" }, pattern: { type: "number", default: DEFAULT_PATTERN, needs: hasFinish } },
  features_options: { style: { choices: FEATURES_STYLES, default: "match", needs: hasFinish } },
  badges: { connection: connectionBadgeOption, standby: { type: "boolean", default: false } },
  views: { card_load: { choices: [["collapsed", "Collapsed"], ["expanded", "Expanded"]], default: "expanded", needs: (c) => togglesMembers(c) } },
};
// A member subwoofer's own groups: it has no view of its own
const MEMBER_GROUPS: OptionGroups = { style: GROUPS.style, features_options: GROUPS.features_options, badges: GROUPS.badges };
// The card's options outside the groups
const OWN: OptionGroup = { vibration: { type: "boolean", default: true }, driver_ring: { type: "boolean", default: true } };
export const OWN_KEYS = [...Object.keys(GROUPS), ...Object.keys(OWN)];
// Option names in this card's own namespace: one that is not a current
// option is a mistake (a typo, or an option that was renamed), so the card
// says so
const OWN_PREFIXES = ["member", "style", "finish", "pattern", "features_options", "features_style", "badge", "bluetooth", "standby", "vibration", "driver", "view", "_"];

const ownOf = (config: Config): Config => Object.fromEntries(Object.keys(OWN).filter((k) => k in config).map((k) => [k, config[k]]));

/** The card's finish, its grain or reflections pattern, its features style and its badges: as set, or their defaults. */
export const finishOf = (config?: Config): string => optionsOf(config, "style", GROUPS).finish;
export const patternOf = (config?: Config): number => optionsOf(config, "style", GROUPS).pattern;
export const featuresStyleOf = (config?: Config): string => optionsOf(config, "features_options", GROUPS).style;
export const badgesOf = (config?: Config): { connection: boolean | "disconnected"; standby: boolean } => {
  const { connection, standby } = optionsOf(config, "badges", GROUPS);
  return { connection, standby };
};

/** Check the card's options, on its member subwoofers and in its features too; a wrong one throws, naming what it can be. */
export function checkCard(config: Config): void {
  if (!config?.entity) throw new Error("Choose an SVS Subwoofer entity");
  if (config.members !== undefined && (!Array.isArray(config.members)
    || config.members.some((m: unknown) => !isOptionGroup(m) || !(m as Config).entity))) {
    throw new Error("members must be a list of card settings, each with an entity");
  }
  const cards: [Config, string, OptionGroups][] = [
    [config, "", GROUPS],
    ...(config.members ?? []).map((m: Config, i: number): [Config, string, OptionGroups] => [m, `members[${i}]`, MEMBER_GROUPS]),
  ];
  for (const [card, where, groups] of cards) {
    checkOptions(card, groups, { where, prefixes: OWN_PREFIXES, known: [...Object.keys(OWN), ...(card === config ? MEMBERS_KEYS : [])] });
    checkGroup(ownOf(card), OWN, where);
    if (Array.isArray(card.features)) card.features.forEach((f: Config, i: number) => checkFeature(f, `${where ? `${where}.` : ""}features[${i}]`));
  }
}

/** The tile card's own options (as its editor shows them): the card's left out, the driver as the picture. */
export function tileConfig(config: Config): Config {
  const tile: Config = { ...config, type: "tile", show_entity_picture: true };
  for (const key of [...OWN_KEYS, ...MEMBERS_KEYS]) delete tile[key];
  return tile;
}

// The card's own actions, by the names a gesture saves them under (its
// action, as tap_action: { action: view-expanded }), and the event the
// inner tile card fires for each: the tile handles a connection, the card
// its member subwoofers (see their ll-custom handlers)
export const CONNECTION_TOGGLE = "toggle-connection";
export const EXPANDED_VIEW = "view-expanded";
export const CARD_ACTIONS: Record<string, Config> = {
  [CONNECTION_TOGGLE]: { action: "fire-dom-event", svs_subwoofer: "connection" },
  [EXPANDED_VIEW]: { action: "fire-dom-event", svs_subwoofer: "members" },
};
// The tile card's gestures, in the order its editor shows them
export const GESTURES = ["tap_action", "icon_tap_action", "hold_action", "icon_hold_action", "double_tap_action", "icon_double_tap_action"];

/** Whether a gesture's action is one of the card's own. */
export const isCardAction = (action?: Config): boolean => !!action && action.action in CARD_ACTIONS;

/**
 * The card's own action a gesture does when it is not set: a tap on the
 * driver connects or disconnects, and with member subwoofers, a tap on the
 * card shows or hides them. Other gestures do the tile card's default.
 */
export const defaultAction = (gesture: string, members: boolean): string | undefined =>
  (gesture === "icon_tap_action" ? CONNECTION_TOGGLE : gesture === "tap_action" && members ? EXPANDED_VIEW : undefined);

/** The card's own action a gesture does, if any: as set, or by default. */
export const cardActionOf = (config: Config, gesture: string, members: boolean): string | undefined =>
  (config[gesture] ? (isCardAction(config[gesture]) ? config[gesture].action : undefined) : defaultAction(gesture, members));

/** Whether any gesture shows or hides the member subwoofers. */
export const togglesMembers = (config: Config): boolean => {
  const members = membersOf(config).length > 0;
  return members && GESTURES.some((g) => cardActionOf(config, g, members) === EXPANDED_VIEW);
};

/** A tile with the card's own actions as the events the tile card fires. */
function withCardActions(tile: Config, members: boolean): Config {
  for (const g of GESTURES) {
    const action = cardActionOf(tile, g, members);
    if (action) tile[g] = CARD_ACTIONS[action];
  }
  return tile;
}

/** The tile card inside the card, with the card's own actions. */
export function innerTileConfig(config: Config): Config {
  return withCardActions(tileConfig(config), false);
}

// The member subwoofers when the card loads, the first time in a browser (after that, as they were left)
export const CARD_LOADS = GROUPS.views.card_load.choices as [string, string][];
export const cardLoadOf = (config?: Config): string => optionsOf(config, "views", GROUPS).card_load;

/**
 * The configuration as the editor saves it: the card's options at their
 * defaults left out (the card applies them), and those that do nothing
 * left out too: the pattern and features style without a finish, and when
 * the card loads without an interaction that shows or hides the member
 * subwoofers. The tile card's own defaults that Home Assistant's form adds
 * are left out, and the features' settings at their defaults, on every
 * subwoofer, as their own settings leave them out. A member subwoofer's
 * own badges are kept: they say what differs from the card's.
 */
export function minimal(config: Config): Config {
  const c: Config = minimalTile({ ...minimalOptions(config, GROUPS), ...ownOf(config) });
  for (const key of Object.keys(OWN)) delete c[key];
  Object.assign(c, minimalGroup(ownOf(config), OWN));
  const members = membersOf(c).length > 0;
  for (const g of GESTURES) if (c[g] && same(c[g], { action: defaultAction(g, members) })) delete c[g];
  const features = (list: unknown) => (Array.isArray(list) ? list.map((f: Config) => minimalFeature(f)) : list);
  if (Array.isArray(c.features)) c.features = features(c.features);
  if (Array.isArray(c.members)) {
    c.members = c.members.map((m: Config) => {
      if (!isOptionGroup(m)) return m;
      const member = minimalTile(m);
      if (Array.isArray(member.features)) member.features = features(member.features);
      return member;
    });
  }
  return c;
}

/** A new member subwoofer: its volume, with its state and a slider beside its name. */
export const newMember = (entity: string): Config => ({
  entity,
  state_content: ["state", "preset", "standby_mode"],
  features: [{ type: `custom:${VOLUME_TYPE}` }],
  features_position: "inline",
});

/**
 * A new card: the group, with every subwoofer below it, alphabetical by
 * name; without a group, the first subwoofer alone.
 */
export function cardStub(hass: HomeAssistant): Config {
  const volumes = svsVolumes(hass);
  const group = volumes.find((id) => isGroup(hass, id));
  return {
    entity: group ?? volumes[0] ?? "",
    features: [{ type: `custom:${PRESETS_TYPE}` }, { type: `custom:${VOLUME_TYPE}` }],
    features_position: "bottom",
    ...(group ? { members: subwoofers(hass).map(([id]) => newMember(id)) } : {}),
  };
}

/** The member subwoofers' settings: each with an entity. */
export const membersOf = (config?: Config): Config[] =>
  (Array.isArray(config?.members) ? config!.members : []).filter((m: unknown) => !!m && typeof m === "object" && !!(m as Config).entity);

/** The main subwoofer's tile: the card's options; with member subwoofers, a tap on it shows or hides them unless Tap behavior says otherwise. */
export function mainConfig(config: Config): Config {
  const main: Config = { ...config };
  for (const key of MEMBERS_KEYS) delete main[key];
  if (!main.tap_action && membersOf(config).length) main.tap_action = { action: EXPANDED_VIEW };
  return main;
}

/** A member subwoofer's tile: its own settings, with the card's look and badges. */
export function memberConfig(config: Config, member: Config, name: string): Config {
  return {
    vibration: config.vibration !== false,
    driver_ring: config.driver_ring !== false,
    ...member,
    name: member.name || name,
    badges: { ...badgesOf(config), ...groupOf(member, "badges") },
    style: { finish: finishOf(config), pattern: patternOf(config) },
    features_options: { style: featuresStyleOf(config) },
  };
}
