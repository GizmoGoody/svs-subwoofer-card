// The card's pure parts (tests/SPEC.md, U-1 to U-7)
import { describe, expect, it } from "vitest";
import { convert } from "../../src/card/convert";
import { checkCard, explicit, innerTileConfig, memberConfig, newMember } from "../../src/card/options";
import { fromIconTap, ICON_TAP_MENU, iconTapMenu, toIconTap, withIconTap } from "../../src/editor/icon-tap";
import { DARK_TEXT, LIGHT_TEXT, textOnRgb } from "../../src/subwoofer/colors";
import { connectionOf, connectionTargets } from "../../src/subwoofer/connection";
import { shortNames, standbyLabel } from "../../src/subwoofer/device";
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
  it("writes the card's options out, in a stable order", () => {
    expect(explicit({ type: "custom:svs-subwoofer-card", entity: "number.a" })).toEqual({
      type: "custom:svs-subwoofer-card", entity: "number.a", style: { finish: "none" }, vibration: true, badges: { connection: true, standby: false }, driver_ring: true,
    });
    expect(Object.keys(explicit({ entity: "number.a", driver_ring: false, style: { finish: "none" } }))).toEqual(
      ["entity", "driver_ring", "style", "badges", "vibration"]);
  });
  it("keeps the pattern and features style only with a finish", () => {
    expect(explicit({ entity: "number.a", style: { finish: "black_ash" } })).toMatchObject({ style: { finish: "black_ash", pattern: 4242 }, features_options: { style: "match" } });
    const none = explicit({ entity: "number.a", style: { finish: "none", pattern: 7 }, features_options: { style: "flat" } });
    expect([none.style, "features_options" in none]).toEqual([{ finish: "none" }, false]);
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
    const tile = innerTileConfig({ entity: "number.a", style: { finish: "fabric" }, members: [], members_open: true });
    expect(tile).toEqual({
      entity: "number.a", type: "tile", show_entity_picture: true, icon_tap_action: { action: "fire-dom-event", svs_subwoofer: "connection" },
    });
    expect(innerTileConfig({ entity: "number.a", icon_tap_action: { action: "none" } }).icon_tap_action).toEqual({ action: "none" });
  });
  it("gives member subwoofers the card's look and badges, and their own name", () => {
    const member = memberConfig({ style: { finish: "black_oak" }, badges: { connection: false, standby: true } }, newMember("number.l"), "Left");
    expect(member).toMatchObject({ entity: "number.l", name: "Left", style: { finish: "black_oak" }, badges: { connection: false, standby: true }, features_options: { style: "match" } });
  });
});

describe("U-8 wrong options", () => {
  const wrong = (config: Record<string, unknown>) => () => checkCard({ entity: "number.a", ...config });
  it("refuses an unknown option, on the card and on a member subwoofer", () => {
    expect(wrong({ finish_area: "card" })).toThrow("Unknown option: finish_area");
    expect(wrong({ members: [{ entity: "number.l", members: [] }] })).toThrow("Unknown option: members");
  });
  it("refuses an unknown option in a group, and a group that is not one", () => {
    expect(wrong({ badges: { bluetooth: "off" } })).toThrow("Unknown option: badges.bluetooth");
    expect(wrong({ style: "fabric" })).toThrow("style must be a group of options: finish, pattern");
    expect(wrong({ features_style: "flat" })).toThrow("Unknown option: features_style");
  });
  it("accepts the card's options, and a member subwoofer's own badges", () => {
    expect(wrong({ style: { finish: "fabric" }, members_open: false, members: [{ entity: "number.l", badges: { standby: true } }] })).not.toThrow();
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
  it("gives a card's member subwoofers its badges, except their own", () => {
    expect(memberConfig({ badges: { connection: false, standby: true } }, { entity: "number.l", badges: { standby: false } }, "Left").badges).toEqual({ connection: false, standby: false });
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

describe("U-7 Icon tap behavior", () => {
  const own = { action: "perform-action", perform_action: "switch.toggle" };
  const named = { action: "toggle-connection" };
  const connection = { action: "fire-dom-event", svs_subwoofer: "connection" };
  it("is Connect or disconnect when not set or named, else Home Assistant action", () => {
    expect([undefined, named, { action: "none" }, own, connection].map((icon_tap_action) => iconTapMenu({ icon_tap_action })))
      .toEqual(["connection", "connection", "action", "action", "action"]);
    expect(innerTileConfig({ entity: "number.a", icon_tap_action: named }).icon_tap_action).toEqual(connection);
  });
  it("gives the tile editor only actions the tile card knows", () => {
    expect(toIconTap({ entity: "number.a", icon_tap_action: named }, "subwoofer")).toEqual({ tile: { entity: "number.a" }, menu: "connection" });
    expect(toIconTap({ icon_tap_action: own }, "members")).toEqual({ tile: { icon_tap_action: own }, menu: "action" });
    expect(toIconTap({ icon_tap_action: own })).toEqual({ tile: { icon_tap_action: own }, menu: undefined });
  });
  it("saves nothing for the default, and Home Assistant's default when no action is picked", () => {
    expect(fromIconTap({ entity: "number.a", icon_tap_action: own, [ICON_TAP_MENU]: "connection" }, {})).toEqual({ entity: "number.a" });
    expect(fromIconTap({ [ICON_TAP_MENU]: "action" }, {})).toEqual({ icon_tap_action: { action: "none" } });
    expect(fromIconTap({ icon_tap_action: own, [ICON_TAP_MENU]: "action" }, {})).toEqual({ icon_tap_action: own });
  });
  it("leaves the action alone without the menu", () => {
    expect(fromIconTap({ name: "a" }, {})).toEqual({ name: "a" });
    expect(fromIconTap({ name: "a" }, { icon_tap_action: named })).toEqual({ name: "a", icon_tap_action: named });
    expect(fromIconTap({ name: "a" }, { icon_tap_action: own })).toEqual({ name: "a" });
  });
  it("shows Home Assistant's picker only for Home Assistant action", () => {
    const schema = [{ name: "interactions", schema: [{ name: "tap_action" }, { name: "icon_tap_action" }] }];
    const names = (menu: string) => withIconTap(schema, "subwoofer", menu)[0].schema.map((s: { name: string }) => s.name);
    expect(names("connection")).toEqual(["tap_action", ICON_TAP_MENU]);
    expect(names("action")).toEqual(["tap_action", ICON_TAP_MENU, "icon_tap_action"]);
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
