// The card's pure parts (tests/SPEC.md, U-1 to U-7)
import { describe, expect, it } from "vitest";
import { convert } from "../../src/card/convert";
import { checkCard, innerTileConfig, mainConfig, memberConfig, minimal, newMember, togglesMembers } from "../../src/card/options";
import { fromGestures, gestureMenus, menuName, toGestures, withGestures } from "../../src/editor/gestures";
import { DARK_TEXT, LIGHT_TEXT, textOnRgb } from "../../src/subwoofer/colors";
import { connectionOf, connectionTargets } from "../../src/subwoofer/connection";
import { shortNames, standbyLabel } from "../../src/subwoofer/device";
import { presetDefaults, presetStyleOf } from "../../src/subwoofer/presets";
import { standbyIcon } from "../../src/features/standby";
import { levelOf, sliderRange, thresholdColor, thresholdsOf, valueAt, volumeConfig } from "../../src/subwoofer/volume";

const THRESHOLDS = [{ color: "red" }, { below: -15, color: "yellow" }, { below: -30, color: "green" }];

describe("U-1 slider range", () => {
  it("is -60 to 0 dB unless Slider from and Slider to", () => {
    expect(sliderRange({})).toEqual({ min: -60, max: 0, step: 1 });
    expect(sliderRange({ min: -30, max: -5 })).toEqual({ min: -30, max: -5, step: 1 });
  });
  it("swaps ends given the other way round, and uses the whole range for equal ends", () => {
    expect(sliderRange({ min: -5, max: -30 })).toMatchObject({ min: -30, max: -5 });
    expect(sliderRange({ min: -20, max: -20 })).toMatchObject({ min: -60, max: 0 });
  });
  it("keeps the ends within the entity's own range and step", () => {
    expect(sliderRange({ min: -90, max: 10 }, { min: -50, max: 0, step: 0.5 })).toEqual({ min: -50, max: 0, step: 0.5 });
  });
  it("converts positions and values both ways, within the range", () => {
    const range = sliderRange({ min: -40, max: 0 });
    expect(levelOf(-20, range)).toBe(0.5);
    expect(levelOf(-80, range)).toBe(0);
    expect(levelOf(5, range)).toBe(1);
    expect(valueAt(0.5, range)).toBe(-20);
    expect(valueAt(1.4, range)).toBe(0);
    expect(valueAt(-1, range)).toBe(-40);
  });
});

describe("U-2 thresholds", () => {
  it("orders the ranges, lowest first, with the open one last", () => {
    expect(thresholdsOf({ volume_thresholds: THRESHOLDS }).map((t) => t.color)).toEqual(["green", "yellow", "red"]);
    expect(thresholdsOf({})).toEqual([]);
  });
  it("gives the color of the range a volume falls in", () => {
    const t = thresholdsOf({ volume_thresholds: THRESHOLDS });
    expect([-40, -30, -20, -15, -12].map((v) => thresholdColor(t, v))).toEqual(["green", "yellow", "yellow", "red", "red"]);
    expect(thresholdColor([], -20)).toBeUndefined();
  });
});

describe("U-3 short names", () => {
  it("leaves out the words the member subwoofers share", () => {
    expect(shortNames(["Subwoofer Left", "Subwoofer Right"])).toEqual(["Left", "Right"]);
    expect(shortNames(["Den Sub Front", "Den Sub Back"])).toEqual(["Front", "Back"]);
  });
  it("never leaves a name empty, and keeps a single name whole", () => {
    expect(shortNames(["Subwoofer", "Subwoofer Two"])).toEqual(["Subwoofer", "Subwoofer Two"]);
    expect(shortNames(["Subwoofer Left"])).toEqual(["Subwoofer Left"]);
  });
  it("writes the standby modes Auto, Trigger and On", () => {
    expect(["Auto ON", "Trigger", "ON"].map(standbyLabel)).toEqual(["Auto", "Trigger", "On"]);
  });
});

describe("U-4 saved config", () => {
  it("leaves out the card's options at their defaults", () => {
    const defaults = {
      type: "custom:svs-subwoofer-card", entity: "number.a", style: { finish: "none", pattern: 4242 }, features_options: { style: "match" },
      badges: { connection: true, standby: false }, vibration: true, driver_ring: true, icon_tap_action: { action: "toggle-connection" },
    };
    expect(minimal(defaults)).toEqual({ type: "custom:svs-subwoofer-card", entity: "number.a" });
    // The tile card's own defaults, which Home Assistant's form sends with any change, on the card and its member subwoofers
    expect(minimal({ entity: "number.a", vertical: false, features_position: "bottom", features: [], members: [{ entity: "number.l", vertical: false, features_position: "inline", badges: { standby: false } }] }))
      .toEqual({ entity: "number.a", members: [{ entity: "number.l", features_position: "inline", badges: { standby: false } }] });
    expect(minimal({ entity: "number.a", badges: { connection: "disconnected", standby: false }, vibration: false })).toEqual({ entity: "number.a", badges: { connection: "disconnected" }, vibration: false });
  });
  it("leaves out the features' settings at their defaults, on every subwoofer", () => {
    const presets = { type: "custom:svs-subwoofer-presets", style: "cycle", show: "both", presets: { MEDIUM: { color: "yellow", icon: "mdi:star" }, Default: { icon: "mdi:restore" } }, presets_shown: ["LOW"] };
    expect(minimal({ entity: "number.a", features: [presets, { type: "custom:svs-subwoofer-volume", min: -60, max: 0 }], members: [{ entity: "number.l", features: [{ type: "custom:svs-subwoofer-standby", show: "icons" }] }] })).toEqual({
      entity: "number.a",
      features: [{ type: "custom:svs-subwoofer-presets", style: "cycle", presets: { MEDIUM: { icon: "mdi:star" } }, presets_shown: ["LOW"] }, { type: "custom:svs-subwoofer-volume" }],
      members: [{ entity: "number.l", features: [{ type: "custom:svs-subwoofer-standby", show: "icons" }] }],
    });
    const names = { type: "custom:svs-subwoofer-presets", show: "names" };
    expect(minimal({ entity: "number.a", features: [names, { type: "custom:svs-subwoofer-presets", style: "cycle", show: "icons" }] }).features)
      .toEqual([names, { type: "custom:svs-subwoofer-presets", style: "cycle", show: "icons" }]);
  });
  it("keeps the pattern and features style only with a finish", () => {
    expect(minimal({ entity: "number.a", style: { finish: "black_ash", pattern: 7 }, features_options: { style: "flat" } }))
      .toEqual({ entity: "number.a", style: { finish: "black_ash", pattern: 7 }, features_options: { style: "flat" } });
    expect(minimal({ entity: "number.a", style: { finish: "none", pattern: 7 }, features_options: { style: "flat" } })).toEqual({ entity: "number.a" });
  });
  it("keeps When the card loads only when a gesture shows or hides the member subwoofers", () => {
    const members = [{ entity: "number.l" }];
    expect(minimal({ entity: "number.a", members, views: { card_load: "collapsed" }, tap_action: { action: "view-expanded" } })).toEqual({ entity: "number.a", members, views: { card_load: "collapsed" } });
    expect(minimal({ entity: "number.a", members, views: { card_load: "expanded" } })).toEqual({ entity: "number.a", members });
    expect(minimal({ entity: "number.a", members, views: { card_load: "collapsed" }, tap_action: { action: "more-info" } })).toEqual({ entity: "number.a", members, tap_action: { action: "more-info" } });
  });
  it("saves the volume's settings that differ from the defaults; an emptied field stays out", () => {
    const type = "custom:svs-subwoofer-volume";
    expect(volumeConfig({ type }, { min: -60, max: 0, colored: false })).toEqual({ config: { type }, note: "" });
    expect(volumeConfig({ type, min: -40 }, { min: undefined, max: 0 }).config).toEqual({ type, min: -40 });
    expect(volumeConfig({ type }, { min: -10, max: -40 })).toEqual({
      config: { type, min: -40, max: -10 }, note: "Slider from and Slider to were the other way round, so they were swapped.",
    });
    expect(volumeConfig({ type }, { colored: true }).config.volume_thresholds).toEqual(
      [{ below: -30, color: "green" }, { below: -15, color: "yellow" }, { color: "red" }]);
  });
  it("keeps the member subwoofers' options out of the tile card, and connects on a tap of the driver", () => {
    const tile = innerTileConfig({ entity: "number.a", style: { finish: "fabric" }, members: [], views: { card_load: "collapsed" } });
    expect(tile).toEqual({
      entity: "number.a", type: "tile", show_entity_picture: true, icon_tap_action: { action: "fire-dom-event", svs_subwoofer: "connection" },
    });
    expect(innerTileConfig({ entity: "number.a", icon_tap_action: { action: "none" } }).icon_tap_action).toEqual({ action: "none" });
  });
  it("gives member subwoofers the card's look and badges, and their own name", () => {
    const member = memberConfig({ style: { finish: "black_oak" }, badges: { connection: false, standby: true } }, newMember("number.l"), "Left");
    expect(member).toMatchObject({ entity: "number.l", name: "Left", style: { finish: "black_oak" }, badges: { connection: false, standby: true }, features_options: { style: "console" } });
  });
});

describe("U-8 wrong options", () => {
  const wrong = (config: Record<string, unknown>) => () => checkCard({ entity: "number.a", ...config });
  it("refuses an unknown option, on the card and on a member subwoofer", () => {
    expect(wrong({ finish_area: "card" })).toThrow("Unknown option: finish_area. Use style, features_options, badges, views, vibration, driver_ring or members");
    expect(wrong({ members: [{ entity: "number.l", members: [] }] })).toThrow("Unknown option: members[0].members. Use style, features_options, badges, vibration or driver_ring");
    expect(wrong({ members: [{ entity: "number.l", views: { card_load: "expanded" } }] })).toThrow("Unknown option: members[0].views");
  });
  it("refuses an unknown option in a group, and a group that is not one", () => {
    expect(wrong({ badges: { bluetooth: "off" } })).toThrow("Unknown option: badges.bluetooth. Use connection or standby");
    expect(wrong({ style: "fabric" })).toThrow("style must be a group with finish or pattern");
    expect(wrong({ features_style: "flat" })).toThrow("Unknown option: features_style");
  });
  it("accepts the card's options, and a member subwoofer's own badges", () => {
    expect(wrong({ style: { finish: "fabric" }, views: { card_load: "collapsed" }, members: [{ entity: "number.l", badges: { standby: true } }] })).not.toThrow();
  });
  it("refuses an unknown value for the connection badge or When the card loads", () => {
    expect(wrong({ badges: { connection: "show" } })).toThrow("Unknown badges.connection: show. Use true, disconnected or false");
    expect(wrong({ members: [{ entity: "number.l", badges: { connection: "yes" } }] })).toThrow("Unknown members[0].badges.connection: yes. Use true, disconnected or false");
    expect(wrong({ views: { card_load: "compact" } })).toThrow("Unknown views.card_load: compact. Use collapsed or expanded");
    expect(wrong({ features_options: { style: "flatt" } })).toThrow("Unknown features_options.style: flatt. Use match, flat or console");
  });
  it("names the allowed values for the finish, the options outside the groups and the features' settings", () => {
    expect(wrong({ style: { finish: "walnut" } })).toThrow("Unknown style.finish: walnut. Use none, black_ash, black_oak, gloss_black, gloss_white, fabric or grille");
    expect(wrong({ style: { finish: "fabric", pattern: "a" } })).toThrow("Unknown style.pattern: a. Use a number");
    expect(wrong({ vibration: "yes" })).toThrow("Unknown vibration: yes. Use true or false");
    expect(wrong({ features: [{ type: "custom:svs-subwoofer-presets", show: "words" }] })).toThrow("Unknown features[0].show: words. Use icons, names or both");
    expect(wrong({ features: [{ type: "custom:svs-subwoofer-presets", style: "presets_cycle" }] })).not.toThrow();
    expect(wrong({ members: [{ entity: "number.l", features: [{ type: "custom:svs-subwoofer-volume", min: "low" }] }] })).toThrow("Unknown members[0].features[0].min: low. Use a number");
    expect(wrong({ features: [{ type: "custom:svs-subwoofer-standby", colour: "red" }] })).toThrow("Unknown option: features[0].colour. Use show");
  });
});

// Temporary, see src/card/convert.ts
describe("U-9 old options", () => {
  it("moves them into their groups, on the card and on its member subwoofers", () => {
    expect(convert({ entity: "number.a", finish: "fabric", pattern: 7, features_style: "flat", bluetooth: "off", standby_badge: true, driver_ring: false, members: [{ entity: "number.l", standby_badge: false }] })).toEqual({
      entity: "number.a", style: { finish: "fabric", pattern: 7 }, features_options: { style: "flat" }, badges: { connection: false, standby: true }, driver_ring: false,
      members: [{ entity: "number.l", badges: { standby: false } }],
    });
  });
  it("reads the connection badge's old values, and keeps disconnected", () => {
    const disconnected = { entity: "number.a", badges: { connection: "disconnected" } };
    expect(convert(disconnected)).toBe(disconnected);
    expect(convert({ badges: { connection: "show", standby: true }, members: [{ entity: "number.l", badges: { connection: "off" } }] })).toEqual({
      badges: { connection: true, standby: true }, members: [{ entity: "number.l", badges: { connection: false } }],
    });
  });
  it("leaves a card saved in the groups as it is, and keeps what a group already says", () => {
    const now = { entity: "number.a", style: { finish: "fabric" }, members: [{ entity: "number.l" }] };
    expect(convert(now)).toBe(now);
    expect(convert({ finish: "grille", style: { finish: "fabric" } })).toEqual({ style: { finish: "fabric" } });
  });
  it("makes members_toggle Tap behavior, and members_open When the card loads", () => {
    const members = [{ entity: "number.l" }];
    const tap = { action: "perform-action", perform_action: "script.turn_on" };
    expect(convert({ entity: "number.a", members, members_toggle: true, members_open: false, tap_action: tap })).toEqual({ entity: "number.a", members, views: { card_load: "collapsed" } });
    expect(convert({ entity: "number.a", members, members_toggle: false, members_open: true })).toEqual({ entity: "number.a", members, tap_action: { action: "more-info" }, views: { card_load: "expanded" } });
    expect(convert({ entity: "number.a", members, members_toggle: false, tap_action: tap })).toEqual({ entity: "number.a", members, tap_action: tap });
    expect(convert({ entity: "number.a", members_toggle: true })).toEqual({ entity: "number.a" });
  });
  it("reads the presets' old style values, on the card's features and its member subwoofers'", () => {
    const volume = { type: "custom:svs-subwoofer-volume", style: "presets_cycle" };
    expect(convert({ entity: "number.a", features: [{ type: "custom:svs-subwoofer-presets", style: "presets_cycle" }, volume], members: [{ entity: "number.l", features: [{ type: "custom:svs-subwoofer-presets", style: "presets_buttons", show: "names" }] }] })).toEqual({
      entity: "number.a", features: [{ type: "custom:svs-subwoofer-presets", style: "cycle" }, volume], members: [{ entity: "number.l", features: [{ type: "custom:svs-subwoofer-presets", show: "names" }] }],
    });
    const now = { entity: "number.a", features: [{ type: "custom:svs-subwoofer-presets", style: "cycle" }] };
    expect(convert(now)).toBe(now);
    expect([presetStyleOf({ style: "presets_cycle" }), presetStyleOf({ style: "cycle" }), presetStyleOf({ style: "presets_buttons" }), presetStyleOf({})]).toEqual(["cycle", "cycle", "buttons", "buttons"]);
  });
  it("gives a card's member subwoofers its badges, except their own", () => {
    expect(memberConfig({ badges: { connection: false, standby: true } }, { entity: "number.l", badges: { standby: false } }, "Left").badges).toEqual({ connection: false, standby: false });
  });
});

describe("U-10 feature icons", () => {
  it("gives presets their volume icon, else their slot's number; Default the restore icon", () => {
    const names = ["Movie", "LOW", "Night", "Default", "Manual"];
    expect(names.slice(0, 4).map((n) => presetDefaults(n, names).icon)).toEqual(["mdi:numeric-1-circle-outline", "mdi:volume-low", "mdi:numeric-3-circle-outline", "mdi:restore"]);
  });
  it("gives each standby mode its letter", () => {
    expect(["Auto ON", "ON", "Trigger"].map(standbyIcon)).toEqual(["mdi:alpha-a-circle-outline", "mdi:alpha-o-circle-outline", "mdi:alpha-t-circle-outline"]);
  });
});

describe("U-5 connection targets", () => {
  it("reconnects those not connected", () => {
    expect(connectionTargets([{ id: "a", connected: true }, { id: "b", connected: false }])).toEqual({ action: "reconnect", ids: ["b"] });
  });
  it("disconnects all when all are connected", () => {
    expect(connectionTargets([{ id: "a", connected: true }, { id: "b", connected: true }])).toEqual({ action: "disconnect", ids: ["a", "b"] });
  });
  it("names the badge's status", () => {
    expect([[true], [false], [true, true], [true, false], [false, false]].map((c) => connectionOf(c).label))
      .toEqual(["Connected", "Not connected", "All connected", "1 of 2 connected", "None connected"]);
  });
});

describe("U-7 gesture menus", () => {
  const own = { action: "perform-action", perform_action: "switch.toggle" };
  const connection = { action: "fire-dom-event", svs_subwoofer: "connection" };
  const toggle = { action: "fire-dom-event", svs_subwoofer: "members" };
  const members = [{ entity: "number.l" }];
  it("connects on a tap of the driver and, with member subwoofers, shows or hides them on a tap of the card, unless set otherwise", () => {
    expect(innerTileConfig({ entity: "number.a", icon_tap_action: { action: "toggle-connection" } }).icon_tap_action).toEqual(connection);
    expect(innerTileConfig(mainConfig({ entity: "number.a", members }))).toMatchObject({ tap_action: toggle, icon_tap_action: connection });
    expect(innerTileConfig(mainConfig({ entity: "number.a" })).tap_action).toBeUndefined();
    expect(innerTileConfig(mainConfig({ entity: "number.a", members, tap_action: own, hold_action: { action: "view-expanded" } })))
      .toMatchObject({ tap_action: own, hold_action: toggle });
    expect([togglesMembers({ entity: "number.a", members }), togglesMembers({ entity: "number.a", members, tap_action: own }),
      togglesMembers({ entity: "number.a", members, tap_action: own, icon_hold_action: { action: "view-expanded" } })]).toEqual([true, false, true]);
  });
  it("chooses each menu from the action: the card's own, as set or by default, else Home Assistant action", () => {
    expect(gestureMenus({ hold_action: { action: "view-expanded" }, icon_tap_action: own }, true)).toEqual({
      tap_action: "expanded", icon_tap_action: "action", hold_action: "expanded", icon_hold_action: "action", double_tap_action: "action", icon_double_tap_action: "action",
    });
    expect(gestureMenus({}, false)).toMatchObject({ tap_action: "action", icon_tap_action: "connection" });
  });
  it("gives the tile editor only actions the tile card knows, and its form the menus", () => {
    const offers = { connects: "subwoofer" as const, members: false };
    const { tile, form } = toGestures({ entity: "number.a", icon_tap_action: { action: "toggle-connection" }, hold_action: { action: "toggle-connection" } }, offers);
    expect(tile).toEqual({ entity: "number.a" });
    expect(form).toMatchObject({ entity: "number.a", hold_action: undefined, [menuName("icon_tap_action")]: "connection", [menuName("hold_action")]: "connection" });
    expect("hold_action" in form!).toBe(true);
    expect(toGestures({ icon_tap_action: own }, { members: false })).toEqual({ tile: { icon_tap_action: own } });
  });
  it("saves nothing for a default, the card's action by name, and Home Assistant's default when no action is picked", () => {
    const menus = (values: Record<string, string>) => Object.fromEntries(Object.entries(values).map(([g, m]) => [menuName(g), m]));
    expect(fromGestures({ entity: "number.a", icon_tap_action: own, ...menus({ icon_tap_action: "connection", tap_action: "expanded" }) }, {}, true)).toEqual({ entity: "number.a" });
    expect(fromGestures({ ...menus({ tap_action: "action", icon_tap_action: "action", hold_action: "action" }) }, {}, true))
      .toEqual({ tap_action: { action: "more-info" }, icon_tap_action: { action: "none" } });
    expect(fromGestures({ hold_action: undefined, ...menus({ hold_action: "expanded", tap_action: "connection" }) }, {}, true))
      .toEqual({ hold_action: { action: "view-expanded" }, tap_action: { action: "toggle-connection" } });
    expect(fromGestures({ icon_tap_action: own, ...menus({ icon_tap_action: "action" }) }, {}, false)).toEqual({ icon_tap_action: own });
  });
  it("leaves the card's actions alone without the menus", () => {
    const named = { action: "toggle-connection" };
    expect(fromGestures({ name: "a" }, { icon_tap_action: named }, false)).toEqual({ name: "a", icon_tap_action: named });
    expect(fromGestures({ name: "a" }, { icon_tap_action: own }, false)).toEqual({ name: "a" });
  });
  it("shows Home Assistant's picker only for Home Assistant action, also under Add interaction", () => {
    const schema = [{ name: "interactions", schema: [{ name: "tap_action" }, { name: "icon_tap_action" },
      { name: "", type: "optional_actions", schema: [{ name: "hold_action" }, { name: "double_tap_action" }] }] }];
    const offers = { connects: "members" as const, members: true };
    const out = withGestures(schema, offers, gestureMenus({ hold_action: { action: "toggle-connection" } }, true))[0].schema;
    expect(out.map((s: { name: string }) => s.name)).toEqual([menuName("tap_action"), menuName("icon_tap_action"), ""]);
    const optional = out[2].schema;
    expect(optional.map((s: { name: string; label: string }) => [s.name, s.label])).toEqual([["hold_action", "Hold behavior"], ["double_tap_action", "Double tap behavior"]]);
    expect(optional.map((s: { schema: { name: string }[] }) => s.schema.map((i) => i.name))).toEqual([[menuName("hold_action")], [menuName("double_tap_action"), "double_tap_action"]]);
    const labels = (o: typeof offers) => withGestures(schema, o, gestureMenus({}, o.members))[0].schema[0].selector.select.options.map((x: { label: string }) => x.label);
    expect(labels(offers)).toEqual(["Toggle connection", "Expanded view", "Home Assistant action"]);
    expect(labels({ connects: "subwoofer", members: false })).toEqual(["Toggle connection", "Home Assistant action"]);
  });
});

describe("U-6 text on a color", () => {
  it("is dark or white, whichever contrasts more (WCAG)", () => {
    expect(textOnRgb([255, 235, 59])).toBe(DARK_TEXT);   // yellow
    expect(textOnRgb([244, 67, 54])).toBe(DARK_TEXT);    // red: dark text contrasts more (5.1 to 3.7)
    expect(textOnRgb([103, 58, 183])).toBe(LIGHT_TEXT);  // deep purple
    expect(textOnRgb([63, 81, 181])).toBe(LIGHT_TEXT);   // indigo
    expect(textOnRgb([3, 169, 244])).toBe(DARK_TEXT);    // light blue
    expect(textOnRgb([255, 255, 255])).toBe(DARK_TEXT);
    expect(textOnRgb([0, 0, 0])).toBe(LIGHT_TEXT);
  });
});
