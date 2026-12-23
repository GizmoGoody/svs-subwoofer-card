// The card's own options: their checks, their defaults as the editor
// writes them, and the tile card's options as the card passes
// them on. Pure, so the unit tests can check them.
import { CONNECTION_BADGE, DEFAULT_PATTERN, FEATURES_STYLES, FINISHES, PRESETS_TYPE, VOLUME_TYPE } from "../const";
import type { Config, HomeAssistant } from "../ha";
import { isGroup, subwoofers, svsVolumes } from "../subwoofer/device";

// The options of the member subwoofers, kept out of the main subwoofer's tile
export const MEMBERS_KEYS = ["members", "members_open", "members_toggle"];
// Options this card adds to the tile card's: those with an equivalent on the
// Prusa Connect card are in the same groups there
const GROUPS: Record<string, string[]> = {
  style: ["finish", "pattern"],
  features_options: ["style"],
  badges: ["connection", "standby"],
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
export const badgesOf = (config?: Config): { connection: string; standby: boolean } => {
  const badges = groupOf(config, "badges");
  return { connection: badges.connection ?? "show", standby: !!badges.standby };
};

// Option names in this card's own namespace: one that is not a current
// option is a mistake (a typo, or an option that was renamed), so the card
// says so
const OWN_PREFIXES = ["member", "style", "finish", "pattern", "features_options", "features_style", "badge", "bluetooth", "standby", "vibration", "driver", "_"];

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
  if (config.members !== undefined && (!Array.isArray(config.members)
    || config.members.some((m: unknown) => !m || typeof m !== "object" || !(m as Config).entity))) {
    throw new Error("members must be a list of card settings, each with an entity");
  }
  for (const member of membersOf(config)) checkOptions(member, OWN_KEYS);
}

/** The tile card's own options (as its editor shows them): the card's left out, the driver as the picture. */
export function tileConfig(config: Config): Config {
  const tile: Config = { ...config, type: "tile", show_entity_picture: true };
  for (const key of [...OWN_KEYS, ...MEMBERS_KEYS]) delete tile[key];
  return tile;
}

// A tap on the driver connects or disconnects (see the card's ll-custom handler)
export const CONNECTION_ACTION = { action: "fire-dom-event", svs_subwoofer: "connection" };
// The card's own name for it in icon_tap_action; the default, so the editor leaves it out
export const CONNECTION_TOGGLE = "toggle-connection";

/** Whether an Icon tap behavior is the card's own: not set, or named. */
export const isConnection = (action?: Config): boolean => !action || action.action === CONNECTION_TOGGLE;

/** The tile card inside the card: unless the card sets its own Icon tap behavior, a tap on the driver connects or disconnects. */
export function innerTileConfig(config: Config): Config {
  const tile = tileConfig(config);
  if (isConnection(tile.icon_tap_action)) tile.icon_tap_action = CONNECTION_ACTION;
  return tile;
}

const oneOf = (options: [string, string][], value: unknown, fallback: string): string =>
  (options.some(([id]) => id === value) ? (value as string) : fallback);

/**
 * The configuration as the editor saves it: the card's options written
 * out, and the pattern and features style only with a finish.
 */
export function explicit(config: Config): Config {
  const c: Config = { ...config };
  const finish = oneOf(FINISHES, finishOf(c), "none");
  const badges = badgesOf(c);
  c.style = finish === "none" ? { finish } : { finish, pattern: patternOf(c) };
  if (finish === "none") delete c.features_options;
  else c.features_options = { style: oneOf(FEATURES_STYLES, featuresStyleOf(c), "match") };
  c.badges = { connection: oneOf(CONNECTION_BADGE, badges.connection, "show"), standby: badges.standby };
  c.vibration = c.vibration !== false;
  c.driver_ring = c.driver_ring !== false;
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
    style: { finish: "none" },
    vibration: true,
    features: [{ type: `custom:${PRESETS_TYPE}` }, { type: `custom:${VOLUME_TYPE}` }],
    features_position: "bottom",
    ...(group ? { members: subwoofers(hass).map(([id]) => newMember(id)) } : {}),
  };
}

/** The member subwoofers' settings: each with an entity. */
export const membersOf = (config?: Config): Config[] =>
  (Array.isArray(config?.members) ? config!.members : []).filter((m: unknown) => !!m && typeof m === "object" && !!(m as Config).entity);

// A tap on the main subwoofer's tile shows or hides its member subwoofers
export const TOGGLE_ACTION = { action: "fire-dom-event", svs_subwoofer: "members" };

/** The main subwoofer's tile: the card's options; with member subwoofers, a tap shows or hides them (with Tap the card to show or hide). */
export function mainConfig(config: Config): Config {
  const main: Config = { ...config };
  for (const key of MEMBERS_KEYS) delete main[key];
  if (config.members_toggle !== false && membersOf(config).length) main.tap_action = TOGGLE_ACTION;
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
