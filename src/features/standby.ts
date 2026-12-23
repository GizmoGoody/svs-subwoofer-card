// custom:svs-subwoofer-standby: the standby mode as buttons (Auto, Trigger
// and On), the same buttons as the presets, in the feature color, each with
// its letter's icon, its name or both; the selected mode's text is dark or
// white to read on that color.
import { html, nothing, type TemplateResult } from "lit";
import { NOT_PRESETS, STANDBY_TYPE } from "../const";
import { unavailable, type Config } from "../ha";
import { standbyLabel } from "../subwoofer/device";
import { SvsFeature } from "./base";
import { faceOf, showOf } from "./show";
import { buttonRowStyles } from "./styles";

// What the keys show unless chosen: their names
export const STANDBY_SHOW = "names";

/** A standby mode's icon: its first letter (A for Auto, O for On, T for Trigger). */
export const standbyIcon = (mode: string): string | undefined => {
  const letter = standbyLabel(mode).charAt(0).toLowerCase();
  return /[a-z]/.test(letter) ? `mdi:alpha-${letter}-circle-outline` : undefined;
};

export class SvsStandby extends SvsFeature {
  static override styles = buttonRowStyles;
  static override role = "standby" as const;

  static getStubConfig(): Config {
    return { type: `custom:${STANDBY_TYPE}` };
  }

  static getConfigElement(): HTMLElement {
    return document.createElement(`${STANDBY_TYPE}-editor`);
  }

  protected override render(): TemplateResult {
    const stateObj = this._stateObj;
    const options = ((stateObj?.attributes.options ?? []) as string[]).filter((o) => !NOT_PRESETS.includes(o));
    const on = this._textOn("var(--feature-color)");
    if (on) this.style.setProperty("--svs-on-color", on);
    const show = showOf(this._config, STANDBY_SHOW);
    return html`<div class="row ${unavailable(stateObj) ? "disabled" : ""}" role="group" aria-label="Standby mode">${options.map((option) => {
      const label = standbyLabel(option), icon = standbyIcon(option), face = faceOf(show, icon);
      return html`
      <button type="button" data-key=${option} title=${label} aria-label=${label} aria-pressed=${String(stateObj?.state === option)} @click=${(ev: Event) => {
        ev.stopPropagation();
        this._hass!.callService("select", "select_option", { entity_id: this._entity, option });
      }}>${face.icon ? html`<ha-icon .icon=${icon} icon=${icon!}></ha-icon>` : nothing}${face.name ? html`<span>${label}</span>` : nothing}</button>`;
    })}</div>`;
  }
}
