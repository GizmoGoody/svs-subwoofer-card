// The card's own options: their checks, their defaults as the editor
// writes them, and the tile card's options as the card passes
// them on. Pure, so the unit tests can check them.
import {
  cardLoadOption, checkGroup, INTERACTIONS as INTERACTION_KEYS, checkInteractions, checkOptions, connectionBadgeOption, doesAny, featuresIn, featuresStyleOption, groupOf,
  isGroup as isOptionGroup, minimalGroup, minimalInteractions, minimalOptions, minimalTile, optionsOf, VIEW_ACTIONS, VIEW_DEFAULTS, withCardActions,
  type CardAction, type Config, type HomeAssistant, type Interactions, type OptionGroup, type OptionGroups, type View,
} from "@gizmogoody/card-package";
import { DEFAULT_PATTERN, FINISHES, PRESETS_TYPE, VOLUME_TYPE } from "../const";
import { checkFeature, minimalFeature } from "../features/defaults";
import { isGroup, subwoofers, svsVolumes } from "../subwoofer/device";

// The options of the member subwoofers, kept out of the main subwoofer's tile
export const MEMBERS_KEYS = ["members"];

// The features' place unless set: inline, at the section's full width (see
// the custom card standard's default layout)
export const FEATURES_POSITION = "inline";
const TILE_DEFAULTS: Config = { features_position: FEATURES_POSITION };
const inline = (c: Config): boolean => (c.features_position ?? FEATURES_POSITION) === "inline" && !c.vertical;
/** Whether the features of the main subwoofer, or of a member subwoofer, are inline: the card's choices for them do something. */
export const anyInline = (c: Config): boolean => [c, ...membersOf(c)].some(inline);

const hasFinish = (c: Config): boolean => (groupOf(c, "style").finish ?? "none") !== "none";
// The card's options in groups, described once: those with an equivalent on
// the Prusa Connect card are in the same groups there. The pattern and the
// features style do nothing without a finish, and the other features options
// nothing without inline features
export const GROUPS: OptionGroups = {
  style: { finish: { choices: FINISHES, default: "none" }, pattern: { type: "number", default: DEFAULT_PATTERN, needs: hasFinish } },
  features_options: {
    title_row: { type: "boolean", default: false, needs: anyInline },
    last_full_width: { type: "boolean", default: true, needs: anyInline },
    style: { ...featuresStyleOption, needs: hasFinish },
  },
  badges: { connection: connectionBadgeOption, standby: { type: "boolean", default: false } },
  views: { card_load: cardLoadOption },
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
/** The features' places as chosen: the first beside the name, and a last one alone in its row across both columns. */
export const placesOf = (config?: Config): { title_row: boolean; last_full_width: boolean } => {
  const { title_row, last_full_width } = optionsOf(config, "features_options", GROUPS);
  return { title_row, last_full_width };
};
/** Whether a subwoofer's first feature is beside its name: Features in title row, while its features are inline. */
export const titleRowOf = (config: Config): boolean => inline(config) && placesOf(config).title_row;
/** How a subwoofer's tile places the features below its name: in two columns while they are inline, the last one wide or not. */
export const columnsOf = (config: Config): { two: boolean; lastWide: boolean } => ({ two: inline(config), lastWide: placesOf(config).last_full_width });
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
    checkInteractions(card, card === config ? INTERACTIONS : MEMBER_INTERACTIONS, where);
    // A member subwoofer has no view of its own
    if (card !== config) {
      const view = INTERACTION_KEYS.find((i) => (card[i]?.action ?? "") in VIEW_ACTIONS);
      if (view) throw new Error(`Unknown ${where}.${view}.action: ${card[view].action}. Use ${CONNECTION_TOGGLE}, or a Home Assistant action`);
    }
    if (Array.isArray(card.features)) card.features.forEach((f: Config, i: number) => checkFeature(f, `${where ? `${where}.` : ""}features[${i}]`));
  }
}

/** The tile card's own options (as its editor shows them): the card's left out, the driver as the picture, the features inline unless set. */
export function tileConfig(config: Config): Config {
  const tile: Config = { features_position: FEATURES_POSITION, ...config, type: "tile", show_entity_picture: true };
  for (const key of [...OWN_KEYS, ...MEMBERS_KEYS]) delete tile[key];
  return tile;
}

// The card's own actions for the interactions, by the names they are saved
// under (tap_action: { action: view-compact }): toggle the connection, and
// the views. A member subwoofer has only Toggle connection: it has no view
// of its own. The tile toggles the connection, the card changes its view
// (see their ll-custom handlers).
export const CONNECTION_TOGGLE = "toggle-connection";
/** The subwoofers a tap on the driver connects or disconnects: the card's own, or a group's member subwoofers. */
export type Connects = "subwoofer" | "members";
const CONNECTION_HELP: Record<Connects, string> = {
  subwoofer: "Disconnects a connected subwoofer, and reconnects one that is not connected.",
  members: "Disconnects the member subwoofers when all are connected, and otherwise reconnects those that are not.",
};
const toggleConnection = (connects?: Connects): CardAction => ({
  label: "Toggle connection", help: CONNECTION_HELP[connects ?? "subwoofer"], ...(connects ? {} : { hidden: true }),
});
const ICON_TAP = { icon_tap_action: CONNECTION_TOGGLE };

/** The card's interactions: Toggle connection only when there is a connection to toggle (the editor's menus hide it otherwise). */
export const cardInteractions = (connects: Connects | undefined, members: boolean): Interactions => ({
  actions: {
    [CONNECTION_TOGGLE]: toggleConnection(connects),
    ...VIEW_ACTIONS,
    ...(members ? { "view-expanded": { ...VIEW_ACTIONS["view-expanded"], help: "Shows every feature and the member subwoofers, or collapses the card from the expanded view." } } : {}),
  },
  defaults: { ...VIEW_DEFAULTS, ...ICON_TAP },
});
/** A member subwoofer's interactions. */
export const memberInteractions = (connects: Connects | undefined): Interactions => ({
  actions: { [CONNECTION_TOGGLE]: toggleConnection(connects) },
  defaults: ICON_TAP,
});
export const INTERACTIONS = cardInteractions("subwoofer", false);
export const MEMBER_INTERACTIONS = memberInteractions("subwoofer");

/** Whether anything can change the card's view: only an interaction (no view changes by itself). */
export const viewChanges = (config?: Config): boolean => doesAny(config, Object.keys(VIEW_ACTIONS), INTERACTIONS);
/** Whether something opens the compact view: when the card loads, or an interaction. */
export const opensCompact = (config: Config): boolean => cardLoadOf(config) === "compact" || doesAny(config, ["view-compact", "view-cycle"], INTERACTIONS);

/** A subwoofer's settings with its default interactions written in, for its tile (see innerTileConfig). */
function withInteractionDefaults(config: Config, spec: Interactions): Config {
  const out = { ...config };
  for (const [i, action] of Object.entries(spec.defaults)) if (!out[i]) out[i] = { action };
  return out;
}

/**
 * The tile card inside a subwoofer's tile: the card's own actions as the
 * events the tile card fires, and the features the view shows. With the
 * features inline, only Features in title row puts the first of them beside
 * the name, also in the collapsed view. (Each feature a subwoofer can have
 * is one row, so it fits there.) Otherwise all are below it, where the card
 * places them in two columns (see placeFeatures).
 */
export function innerTileConfig(config: Config, view: View = "expanded"): Config {
  const tile = withCardActions(tileConfig(config), config, { ...INTERACTIONS, defaults: {} });
  const titleRow = titleRowOf(config);
  const features = view === "collapsed" && titleRow ? featuresIn("expanded", config.features).slice(0, 1) : featuresIn(view, config.features);
  if (inline(config) && !titleRow) tile.features_position = "bottom";
  if (features.length) tile.features = features;
  else delete tile.features;
  return tile;
}

// The view the first time the card loads in a browser (after that, as it was left)
export const cardLoadOf = (config?: Config): View => optionsOf(config, "views", GROUPS).card_load;

/**
 * The configuration as the editor saves it: the card's options at their
 * defaults left out (the card applies them), and those that do nothing
 * left out too: the pattern and features style without a finish, and the
 * features' places without inline features. The
 * interactions at their defaults are left out. The tile card's own defaults that Home Assistant's form adds
 * are left out, and the features' settings at their defaults, on every
 * subwoofer, as their own settings leave them out. A member subwoofer's
 * own badges are kept: they say what differs from the card's.
 */
export function minimal(config: Config): Config {
  const tile: Config = minimalTile({ ...minimalOptions(config, GROUPS), ...ownOf(config) }, TILE_DEFAULTS);
  for (const key of Object.keys(OWN)) delete tile[key];
  const c = minimalInteractions({ ...tile, ...minimalGroup(ownOf(config), OWN) }, INTERACTIONS);
  const features = (list: unknown) => (Array.isArray(list) ? list.map((f: Config) => minimalFeature(f)) : list);
  if (Array.isArray(c.features)) c.features = features(c.features);
  if (Array.isArray(c.members)) {
    c.members = c.members.map((m: Config) => {
      if (!isOptionGroup(m)) return m;
      const member = minimalInteractions(minimalTile(m, TILE_DEFAULTS), MEMBER_INTERACTIONS);
      // The compact view's switch does nothing on a member subwoofer's features
      if (Array.isArray(member.features)) member.features = (features(member.features) as Config[]).map(({ views: _views, ...f }) => f);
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
    ...(group ? { members: subwoofers(hass).map(([id]) => newMember(id)) } : {}),
  };
}

/** The member subwoofers' settings: each with an entity. */
export const membersOf = (config?: Config): Config[] =>
  (Array.isArray(config?.members) ? config!.members : []).filter((m: unknown) => !!m && typeof m === "object" && !!(m as Config).entity);

/** The main subwoofer's tile: the card's options, with its default interactions. */
export function mainConfig(config: Config): Config {
  const main: Config = withInteractionDefaults(config, INTERACTIONS);
  for (const key of MEMBERS_KEYS) delete main[key];
  return main;
}

/** A member subwoofer's tile: its own settings, with the card's look, features options and badges. */
export function memberConfig(config: Config, member: Config, name: string): Config {
  return {
    vibration: config.vibration !== false,
    driver_ring: config.driver_ring !== false,
    ...withInteractionDefaults(member, MEMBER_INTERACTIONS),
    name: member.name || name,
    badges: { ...badgesOf(config), ...groupOf(member, "badges") },
    style: { finish: finishOf(config), pattern: patternOf(config) },
    features_options: { ...placesOf(config), style: featuresStyleOf(config) },
  };
}
