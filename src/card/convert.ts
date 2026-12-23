// TEMPORARY, to remove about 3 months after the release for Home Assistant
// 2027.1 (April 2027): options as saved before version 2.1.0, moved into the
// groups they are in now, and the connection badge's values as saved before
// version 2.2.0. The card reads them as if they were saved as they are now,
// and its editor saves them so. Until a card is saved, it says so
// while the dashboard is edited. To remove: this file, its uses (card.ts and
// card-editor.ts), its tests (U-9 and O-1 to O-4) and its README section.
import { css, html, nothing, type TemplateResult } from "lit";
import type { Config } from "../ha";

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

function convertOne(config: Config): Config {
  if (!config || typeof config !== "object" || !(MOVED.some(([before]) => before in config) || oldConnection(config))) return config;
  const next: Config = { ...config };
  for (const [before, group, name] of MOVED) {
    if (!(before in next)) continue;
    // An option already in its group wins
    next[group] = { [name]: next[before], ...next[group] };
    delete next[before];
  }
  if (oldConnection(next)) next.badges = { ...next.badges, connection: CONNECTION[next.badges.connection] };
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
  :host([old-options]) { display: flex; flex-direction: column; }
  :host([old-options]) > svs-subwoofer-tile { flex: 1; min-height: 0; height: auto; }
  ha-alert { display: block; margin-bottom: 8px; }
`;

let alertLoaded = false;

/** While the dashboard is edited, how to save a card whose options were converted. */
export function convertNotice(shown: boolean): TemplateResult | typeof nothing {
  if (!shown) return nothing;
  if (!alertLoaded && !customElements.get("ha-alert")) {
    // Home Assistant loads its alert with the markdown card
    alertLoaded = true;
    window.loadCardHelpers?.().then((helpers) => helpers.createCardElement({ type: "markdown", content: "" }));
  }
  return html`<ha-alert alert-type="info">Open this card's editor and select Save to update it. A later version will not read its old options.</ha-alert>`;
}
