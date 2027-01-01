// The card's pure parts (tests/SPEC.md, U-1 to U-7)
import { describe, expect, it } from "vitest";
import { convert } from "../../src/card/convert";
import { cardInteractions, checkCard, columnsOf, innerTileConfig, mainConfig, memberConfig, minimal, newMember, opensCompact, tileConfig, viewChanges } from "../../src/card/options";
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
    // The tile card's own defaults, which Home Assistant's form sends with any change, on the card and its member subwoofers:
    // the features inline is the card's default, so bottom is kept
    expect(minimal({ entity: "number.a", vertical: false, features_position: "bottom", features: [], members: [{ entity: "number.l", vertical: false, features_position: "inline", badges: { standby: false } }] }))
      .toEqual({ entity: "number.a", features_position: "bottom", members: [{ entity: "number.l", badges: { standby: false } }] });
    expect(minimal({ entity: "number.a", features_position: "inline", members: [{ entity: "number.l", features_position: "bottom" }] }))
      .toEqual({ entity: "number.a", members: [{ entity: "number.l", features_position: "bottom" }] });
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
  it("keeps When the card loads unless it is Collapsed, with or without an interaction that changes the view, and leaves out the default interactions", () => {
    const members = [{ entity: "number.l" }];
    const none = { tap_action: { action: "more-info" }, double_tap_action: { action: "none" } };
    expect(minimal({ entity: "number.a", members, views: { card_load: "expanded" }, tap_action: { action: "view-compact" }, icon_tap_action: { action: "toggle-connection" } }))
      .toEqual({ entity: "number.a", members, views: { card_load: "expanded" } });
    expect(minimal({ entity: "number.a", views: { card_load: "collapsed" } })).toEqual({ entity: "number.a" });
    expect(minimal({ entity: "number.a", views: { card_load: "expanded" }, ...none })).toEqual({ entity: "number.a", views: { card_load: "expanded" }, ...none });
    expect(minimal({ entity: "number.a", views: { card_load: "collapsed" }, ...none })).toEqual({ entity: "number.a", ...none });
    expect(minimal({ entity: "number.a", views: { card_load: "expanded" }, ...none, hold_action: { action: "view-cycle" } })).toEqual({ entity: "number.a", views: { card_load: "expanded" }, ...none, hold_action: { action: "view-cycle" } });
    expect(minimal({ entity: "number.a", members: [{ entity: "number.l", icon_tap_action: { action: "toggle-connection" }, features: [{ type: "custom:svs-subwoofer-volume", views: { compact: true } }] }] }))
      .toEqual({ entity: "number.a", members: [{ entity: "number.l", features: [{ type: "custom:svs-subwoofer-volume" }] }] });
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
  it("keeps the card's options out of the tile card, and gives it the features the view shows", () => {
    const tile = innerTileConfig(mainConfig({ entity: "number.a", style: { finish: "fabric" }, members: [], views: { card_load: "collapsed" } }));
    const event = (action: string) => ({ action: "fire-dom-event", gizmogoody_action: action });
    expect(tile).toEqual({
      entity: "number.a", type: "tile", show_entity_picture: true, features_position: "bottom",
      tap_action: event("view-compact"), double_tap_action: event("view-expanded"), icon_tap_action: event("toggle-connection"),
    });
    const features = [{ type: "custom:svs-subwoofer-presets", views: { compact: true } }, { type: "custom:svs-subwoofer-volume" }];
    expect(innerTileConfig({ entity: "number.a", features }, "collapsed").features).toBeUndefined();
    expect(innerTileConfig({ entity: "number.a", features }, "compact").features).toEqual([features[0]]);
    expect(innerTileConfig({ entity: "number.a", features }, "expanded").features).toEqual(features);
    expect(innerTileConfig(memberConfig({}, { entity: "number.l" }, "L"))).toMatchObject({ icon_tap_action: event("toggle-connection") });
    expect(innerTileConfig(memberConfig({}, { entity: "number.l" }, "L")).tap_action).toBeUndefined();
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
    expect(wrong({ views: { card_load: "compact" } })).not.toThrow();
    expect(wrong({ views: { card_load: "open" } })).toThrow("Unknown views.card_load: open. Use collapsed, compact or expanded");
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
      .toEqual(["Connected", "Not connected", "All connected", "1 of 2 connected", "Not connected"]);
  });
});

describe("U-7 interactions", () => {
  const own = { action: "perform-action", perform_action: "switch.toggle" };
  it("changes the view only by an interaction", () => {
    expect([viewChanges({}), viewChanges({ tap_action: own, double_tap_action: own }), viewChanges({ tap_action: own, double_tap_action: own, icon_hold_action: { action: "view-cycle" } })])
      .toEqual([true, false, true]);
  });
  it("offers Toggle connection only with a connection, and names what Expanded shows", () => {
    expect(cardInteractions(undefined, false).actions["toggle-connection"].hidden).toBe(true);
    expect(cardInteractions("members", true).actions["toggle-connection"].help).toBe("Disconnects the member subwoofers when all are connected, and otherwise reconnects those that are not.");
    expect(cardInteractions("subwoofer", true).actions["view-expanded"].help).toBe("Shows every feature and the member subwoofers, or collapses the card from the expanded view.");
    expect(cardInteractions("subwoofer", false).defaults).toEqual({ tap_action: "view-compact", double_tap_action: "view-expanded", icon_tap_action: "toggle-connection" });
  });
  it("refuses a misspelled action of the card, and a view on a member subwoofer", () => {
    expect(() => checkCard({ entity: "number.a", tap_action: { action: "view-compac" } })).toThrow("Unknown tap_action.action: view-compac. Use toggle-connection, view-compact, view-expanded or view-cycle, or a Home Assistant action");
    expect(() => checkCard({ entity: "number.a", members: [{ entity: "number.l", tap_action: { action: "view-expanded" } }] })).toThrow("Unknown members[0].tap_action.action: view-expanded. Use toggle-connection, or a Home Assistant action");
  });
});

describe("U-13 Features in title row, and Last feature full width", () => {
  const features = [{ type: "custom:svs-subwoofer-presets" }, { type: "custom:svs-subwoofer-volume", views: { compact: true } }];
  const on = { features_options: { title_row: true } };
  it("puts the first feature of the view beside the name, in the collapsed view too, only while the features are inline", () => {
    const tile = (view: "collapsed" | "compact" | "expanded", more = {}) => innerTileConfig({ entity: "number.a", features, ...on, ...more }, view);
    expect([tile("collapsed").features, tile("compact").features, tile("expanded").features]).toEqual([[features[0]], [features[1]], features]);
    expect(tile("expanded").features_position).toBe("inline");
    expect([tile("collapsed", { features_position: "bottom" }).features, tile("expanded", { features_position: "bottom" }).features_position]).toEqual([undefined, "bottom"]);
    expect(tile("collapsed", { vertical: true }).features).toBeUndefined();
    expect(innerTileConfig({ entity: "number.a", features }, "expanded").features_position).toBe("bottom");
  });
  it("is the card's choice for its member subwoofers too; each one's own features position stays", () => {
    const of = (member = {}) => innerTileConfig(memberConfig(on, { ...newMember("number.l"), ...member }, "Left")).features_position;
    expect([of(), of({ features_position: "bottom" })]).toEqual(["inline", "bottom"]);
    expect(columnsOf(memberConfig({ features_options: { last_full_width: false } }, newMember("number.l"), "Left"))).toEqual({ two: true, lastWide: false });
    expect(columnsOf({ entity: "number.a", features_position: "bottom" }).two).toBe(false);
  });
  it("is saved unless at the default, and only with inline features on the card or a member subwoofer", () => {
    const saved = (more: object) => minimal({ entity: "number.a", ...more }).features_options;
    expect([saved(on), saved({ features_options: { title_row: false, last_full_width: true } }), saved({ features_options: { last_full_width: false } })]).toEqual([{ title_row: true }, undefined, { last_full_width: false }]);
    expect(saved({ ...on, features_position: "bottom" })).toBeUndefined();
    expect(saved({ ...on, features_position: "bottom", members: [{ entity: "number.l" }] })).toEqual({ title_row: true });
  });
});

describe("U-12 the compact view", () => {
  it("is opened by When the card loads, or by an interaction", () => {
    const none = { tap_action: { action: "none" }, double_tap_action: { action: "none" } };
    expect(opensCompact({ entity: "number.a" })).toBe(true);
    expect(opensCompact({ entity: "number.a", ...none })).toBe(false);
    expect(opensCompact({ entity: "number.a", ...none, hold_action: { action: "view-cycle" } })).toBe(true);
    expect(opensCompact({ entity: "number.a", ...none, views: { card_load: "compact" } })).toBe(true);
  });
});

describe("U-11 default layout", () => {
  it("puts the features inline unless set, on the card and its member subwoofers", () => {
    expect(tileConfig({ entity: "number.a" }).features_position).toBe("inline");
    expect(tileConfig({ entity: "number.a", features_position: "bottom" }).features_position).toBe("bottom");
    expect(innerTileConfig({ entity: "number.a", features: [{ type: "custom:svs-subwoofer-volume" }] }).features_position).toBe("bottom");
    expect(memberConfig({}, newMember("number.l"), "Left").features_position).toBeUndefined();
    expect(innerTileConfig(memberConfig({}, newMember("number.l"), "Left")).features_position).toBe("bottom");
    expect("features_position" in newMember("number.l")).toBe(false);
  });
});
