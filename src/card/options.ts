// The card's own options: their checks, their defaults as the editor
// writes them, and the tile card's options as the card passes
// them on. Pure, so the unit tests can check them.
import { CONNECTION_BADGE, DEFAULT_PATTERN, FEATURES_STYLES, FINISHES, PRESETS_TYPE, VOLUME_TYPE } from "../const";
import { same, type Config, type HomeAssistant } from "@gizmogoody/card-package";
import { minimalFeature } from "../features/defaults";
import { isGroup, subwoofers, svsVolumes } from "../subwoofer/device";

// The options of the member subwoofers, kept out of the main subwoofer's tile
export const MEMBERS_KEYS = ["members"];
// Options this card adds to the tile card's: those with an equivalent on the
// Prusa Connect card are in the same groups there
const GROUPS: Record<string, string[]> = {
  style: ["finish", "pattern"],
  features_options: ["style"],
  badges: ["connection", "standby"],
  views: ["card_load"],
};
export const OWN_KEYS = [...Object.keys(GROUPS), "vibration", "driver_ring"];

const isGroupOf = (v: unknown): v is Config => !!v && typeof v === "object" && !Array.isArray(v);
const groupOf = (config: Config | undefined, key: string): Config => (isGroupOf(config?.[key]) ? config![key] : {});

/** The card's finish, its grain or reflections pattern, its features style and its badges: as set, or their defaults. */
export const finishOf = (config?: Config): string => groupOf(config, "style").finish ?? "none";
export const patternOf = (config?: Config): number => {
  const pattern = groupOf(config, "style").pattern;
  return Number.isFinite(pattern) ? pattern : DEFAULT_PATTERN;
};
export const featuresStyleOf = (config?: Config): string => groupOf(config, "features_options").style ?? "match";
export const badgesOf = (config?: Config): { connection: boolean | "disconnected"; standby: boolean } => {
  const badges = groupOf(config, "badges");
  return { connection: badges.connection ?? true, standby: !!badges.standby };
};

// Option names in this card's own namespace: one that is not a current
// option is a mistake (a typo, or an option that was renamed), so the card
// says so
const OWN_PREFIXES = ["member", "style", "finish", "pattern", "features_options", "features_style", "badge", "bluetooth", "standby", "vibration", "driver", "view", "_"];

function checkOptions(config: Config, known: string[]): void {
  const unknown = Object.keys(config).filter((k) => OWN_PREFIXES.some((p) => k.startsWith(p)) && !known.includes(k));
  for (const [group, names] of Object.entries(GROUPS)) {
    if (config[group] === undefined) continue;
    if (!isGroupOf(config[group])) throw new Error(`${group} must be a group of options: ${names.join(", ")}`);
    unknown.push(...Object.keys(config[group]).filter((k) => !names.includes(k)).map((k) => `${group}.${k}`));
  }
  if (unknown.length) throw new Error(`Unknown option${unknown.length > 1 ? "s" : ""}: ${unknown.join(", ")}`);
}

/** Check the card's options; a wrong one throws, with what is wrong. */
export function checkCard(config: Config): void {
  if (!config?.entity) throw new Error("Choose an SVS Subwoofer entity");
  checkOptions(config, [...OWN_KEYS, ...MEMBERS_KEYS]);
  const finish = finishOf(config);
  if (!FINISHES.some(([id]) => id === finish)) throw new Error(`Unknown finish: ${finish}`);
  const load = cardLoadOf(config);
  if (!CARD_LOADS.some(([id]) => id === load)) throw new Error(`Unknown views.card_load: ${load} (collapsed or expanded)`);
  if (config.members !== undefined && (!Array.isArray(config.members)
    || config.members.some((m: unknown) => !m || typeof m !== "object" || !(m as Config).entity))) {
    throw new Error("members must be a list of card settings, each with an entity");
  }
  for (const card of [config, ...membersOf(config)]) {
    if (card !== config) checkOptions(card, OWN_KEYS);
    const style = featuresStyleOf(card);
    if (!FEATURES_STYLES.some(([id]) => id === style)) throw new Error(`Unknown features_options.style: ${style} (match, flat or console)`);
    const connection = badgesOf(card).connection;
    if (!CONNECTION_BADGE.some(([id]) => id === connection)) throw new Error(`Unknown badges.connection: ${connection} (true, false or disconnected)`);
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
export const CARD_LOADS: [string, string][] = [["collapsed", "Collapsed"], ["expanded", "Expanded"]];
export const cardLoadOf = (config?: Config): string => groupOf(config, "views").card_load ?? "expanded";

const DEFAULTS: Record<string, Config> = {
  style: { finish: "none", pattern: DEFAULT_PATTERN },
  features_options: { style: "match" },
  badges: { connection: true, standby: false },
  views: { card_load: "expanded" },
};

/** A group without the options at their defaults, or undefined when none is left. */
function withoutDefaults(group: Config, defaults: Config): Config | undefined {
  const out = Object.fromEntries(Object.entries(group).filter(([key, value]) => !same(value, defaults[key])));
  return Object.keys(out).length ? out : undefined;
}

/**
 * The configuration as the editor saves it: the card's options at their
 * defaults left out (the card applies them), and those that do nothing
 * left out too: the pattern and features style without a finish, and when
 * the card loads without a gesture that shows or hides the member subwoofers.
 * The features' settings at their defaults are left out too, on every
 * subwoofer, as their own settings leave them out.
 */
export function minimal(config: Config): Config {
  const c: Config = { ...config };
  const finish = finishOf(c);
  const groups: Config = {
    style: groupOf(c, "style"),
    features_options: finish === "none" ? {} : groupOf(c, "features_options"),
    badges: groupOf(c, "badges"),
    views: togglesMembers(c) ? groupOf(c, "views") : {},
  };
  if (finish === "none") groups.style = { ...groups.style, pattern: DEFAULT_PATTERN };
  for (const [key, group] of Object.entries(groups)) {
    const kept = withoutDefaults(group, DEFAULTS[key]);
    if (kept) c[key] = kept;
    else delete c[key];
  }
  for (const key of ["vibration", "driver_ring"]) if (c[key] === true) delete c[key];
  const members = membersOf(c).length > 0;
  for (const g of GESTURES) if (c[g] && same(c[g], { action: defaultAction(g, members) })) delete c[g];
  // The features' settings too, on the main subwoofer and its member subwoofers
  if (Array.isArray(c.features)) c.features = c.features.map((f: Config) => minimalFeature(f));
  if (Array.isArray(c.members)) {
    c.members = c.members.map((m: Config) => (Array.isArray(m?.features) ? { ...m, features: m.features.map((f: Config) => minimalFeature(f)) } : m));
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
