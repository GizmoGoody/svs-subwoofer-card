// TEMPORARY, to remove about 3 months after the release for Home Assistant
// 2027.1 (April 2027): options as saved before version 2.1.0, moved into the
// groups they are in now, and as saved before version 2.2.0: the connection
// badge's values, and members_toggle and members_open, now Tap behavior and
// When the card loads, and the presets' style values (presets_buttons and
// presets_cycle, now buttons and cycle). The card reads them as if they were saved as they
// are now, and its editor saves them so. Until a card is saved, it says so
// while the dashboard is edited. To remove: this file, its uses (card.ts and
// card-editor.ts), its tests (U-9 and O-1 to O-4) and its README section,
// and convertPresetStyle with its uses (subwoofer/presets.ts).
import { css, html, nothing, type TemplateResult } from "lit";
import { PRESETS_TYPE } from "../const";
import type { Config } from "@gizmogoody/card-package";
import { convertPresetStyle } from "../subwoofer/presets";

// Each option's name before, and its group and name now
const MOVED: [string, string, string][] = [
  ["finish", "style", "finish"],
  ["pattern", "style", "pattern"],
  ["features_style", "features_options", "style"],
  ["bluetooth", "badges", "connection"],
  ["standby_badge", "badges", "standby"],
];

// The connection badge's values before, and now
const CONNECTION: Record<string, boolean> = { show: true, off: false };
const oldConnection = (config: Config): boolean => typeof config.badges?.connection === "string" && config.badges.connection in CONNECTION;

const MEMBERS_OPTIONS = ["members_toggle", "members_open"];

/** The card's features with the presets' style value now: the same array when nothing changes. */
function convertFeatures(features: unknown): unknown {
  if (!Array.isArray(features)) return features;
  const next = features.map((f: Config) => (f?.type === `custom:${PRESETS_TYPE}` ? convertPresetStyle(f) : f));
  return next.some((f, i) => f !== features[i]) ? next : features;
}

function convertOne(config: Config): Config {
  if (!config || typeof config !== "object") return config;
  const features = convertFeatures(config.features);
  if (!(MOVED.some(([before]) => before in config) || oldConnection(config) || MEMBERS_OPTIONS.some((key) => key in config) || features !== config.features)) return config;
  const next: Config = { ...config, ...(features !== config.features ? { features } : {}) };
  for (const [before, group, name] of MOVED) {
    if (!(before in next)) continue;
    // An option already in its group wins
    next[group] = { [name]: next[before], ...next[group] };
    delete next[before];
  }
  if (oldConnection(next)) next.badges = { ...next.badges, connection: CONNECTION[next.badges.connection] };
  // A tap on the card showed or hid the member subwoofers unless members_toggle
  // was false: then it did its Tap behavior, or Home Assistant's default
  if ("members_toggle" in next) {
    const members = Array.isArray(next.members) && next.members.length > 0;
    if (members && next.members_toggle !== false) delete next.tap_action;
    else if (members) next.tap_action ??= { action: "more-info" };
    delete next.members_toggle;
  }
  if ("members_open" in next) {
    next.views = { card_load: next.members_open === false ? "collapsed" : "expanded", ...next.views };
    delete next.members_open;
  }
  return next;
}

/** The configuration with every option in its group, with its value now: the same object when nothing is to move. */
export function convert(config: Config): Config {
  const next = convertOne(config);
  if (!Array.isArray(next?.members)) return next;
  const members = next.members.map(convertOne);
  return members.some((m: Config, i: number) => m !== next.members[i]) ? { ...next, members } : next;
}

export const convertStyles = css`
  :host([noted]) { display: flex; flex-direction: column; }
  :host([noted]) > svs-subwoofer-tile { flex: 1; min-height: 0; height: auto; }
  ha-alert { display: block; margin-bottom: 8px; }
`;

let alertLoaded = false;

const OLD_OPTIONS = "Updates since version 2.1.0 save this card's options differently. Reload the page, then open this card's editor and select Save. If Save is not available right after the editor opens, reload the page again. A later version will not read the old options.";
const COMPACT = "The compact view shows no feature yet. To choose one, open this card's editor, open a feature's settings, turn on Show in the compact view, and select Save.";

/**
 * While the dashboard is edited, one note: how to save a card whose
 * options were converted, and how to turn on features for the compact view
 * when an interaction opens it and none is turned on.
 */
export function cardNotice(converted: boolean, compact: boolean): TemplateResult | typeof nothing {
  if (!converted && !compact) return nothing;
  if (!alertLoaded && !customElements.get("ha-alert")) {
    // Home Assistant loads its alert with the markdown card
    alertLoaded = true;
    window.loadCardHelpers?.().then((helpers) => helpers.createCardElement({ type: "markdown", content: "" }));
  }
  return html`<ha-alert alert-type="info">${[converted ? OLD_OPTIONS : "", compact ? COMPACT : ""].filter(Boolean).join(" ")}</ha-alert>`;
}
