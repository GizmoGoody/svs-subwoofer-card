// The options of one subwoofer card, in two parts the card's editor places:
// the tile card's own editor (without the options the card sets itself), and
// the card's own options (the SVS subwoofer section).
import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { styleMap } from "lit/directives/style-map.js";
import { CONNECTION_BADGE, FEATURES_STYLES, FINISHES, RANDOMIZE_LABEL } from "../const";
import { fire, select, StatesProvider, type Config, type HomeAssistant } from "@gizmogoody/card-package";
import { choiceHelp } from "../ha";
import { connectionSensors, withSubwooferAttributes } from "../subwoofer/device";
import { badgesOf, featuresStyleOf, finishOf, OWN_KEYS, patternOf, tileConfig } from "../card/options";
import { subwooferPicker } from "./subwoofer-picker";
import { createTileEditor, type TileEditor } from "./tile-editor";

const label = (s: Config) => s.label ?? s.name;
const helper = (s: Config) => s.helper;

export const editorStyles = css`
  ha-expansion-panel {
    display: block; margin-top: 24px;
    --expansion-panel-content-padding: 0;
    border-radius: var(--ha-border-radius-md, 8px);
    --ha-card-border-radius: var(--ha-border-radius-md, 8px);
  }
  ha-expansion-panel > [slot="header"] { margin: 0; font-size: inherit; font-weight: inherit; }
  .content { padding: 12px; display: grid; gap: 16px; }
  .row { display: flex; align-items: center; gap: 12px; }
  ha-form.subwoofer { display: block; margin-bottom: 24px; }
`;

const FINISH_SCHEMA = [{ name: "finish", label: "Finish", selector: select(FINISHES) }];

/** The card's own options, as the form shows them: Features style only with a finish; each menu's help for the choice made. */
function optionsSchema(c: Config): Config[] {
  const finish = finishOf(c);
  return [
    ...(finish === "none" ? [] : [{
      name: "features_style", label: "Features style",
      helper: choiceHelp("", featuresStyleOf(c), {
        match: "Match style: the controls sit on the finish, and it shows through them.",
        flat: "Flat: each control sits on a patch of the finish's base color, without grain or reflections.",
        console: "Console: each control sits in a channel pressed into the finish, and the preset and standby buttons are keys that press in.",
      }),
      selector: select(FEATURES_STYLES),
    }]),
    {
      name: "bluetooth", label: "Connection badge",
      helper: choiceHelp("Shown at the bottom right of the driver.", badgesOf(c).connection, {
        true: "Show: whether the subwoofer is connected. On a group with member subwoofers: whether all, some or none are.",
        disconnected: "Show only when not connected: only while the subwoofer is not connected. On a group with member subwoofers: while any of them is not.",
        false: "Hide: never shown.",
      }),
      selector: select(CONNECTION_BADGE.map(([value, label]) => [String(value), label])),
    },
    { name: "driver_ring", label: "Driver ring", helper: "In the active preset's color, or the volume threshold's color.", selector: { boolean: {} } },
    {
      name: "standby_badge", label: "Standby mode badge",
      helper: "A letter on the driver for the standby mode: A (Auto), O (On) or T (Trigger).", selector: { boolean: {} },
    },
    {
      name: "vibration", label: "Shake when the volume or preset changes",
      helper: "The driver shakes harder at a higher volume. It stays still for anyone who has reduced motion turned on.", selector: { boolean: {} },
    },
  ];
}

// The form's fields are flat, and its lists hold text only; _changed puts
// them in their groups, as the values they stand for
const optionsData = (c: Config): Config => ({
  features_style: featuresStyleOf(c), vibration: c.vibration !== false,
  bluetooth: String(badgesOf(c).connection), standby_badge: badgesOf(c).standby, driver_ring: c.driver_ring !== false,
});

export class SvsSubwooferOptionsEditor extends LitElement {
  static override styles = editorStyles;

  /** The part shown: "style" the card's own options, "tile" the tile card's. */
  svsPart: "style" | "tile" = "tile";

  private _hass?: HomeAssistant;
  private _config?: Config;
  private _lovelace?: unknown;
  private _entityHelper?: string;
  private _memberEntities: string[] = [];
  private _tileEditor?: TileEditor;
  private _loading?: Promise<void>;
  private _statesProvider = new StatesProvider(this);

  set hass(hass: HomeAssistant) {
    this._hass = hass;
    this._setTileEditorHass();
    this.requestUpdate();
  }

  get hass(): HomeAssistant | undefined {
    return this._hass;
  }

  set lovelace(lovelace: unknown) {
    this._lovelace = lovelace;
    if (this._tileEditor) this._tileEditor.lovelace = lovelace;
  }

  get lovelace(): unknown {
    return this._lovelace;
  }

  /** A helper under the Subwoofer field. */
  set entityHelper(text: string | undefined) {
    this._entityHelper = text;
    this.requestUpdate();
  }

  get entityHelper(): string | undefined {
    return this._entityHelper;
  }

  /** The card's member subwoofers: a tap on a group's driver connects or disconnects them. */
  set memberEntities(entities: string[]) {
    this._memberEntities = entities;
    this._setTileEditorHass();
  }

  get memberEntities(): string[] {
    return this._memberEntities;
  }

  // The card's editor saves the configuration without the defaults (see minimal)
  setConfig(config: Config): void {
    this._config = config;
    this._setTileEditorConfig();
    this.requestUpdate();
  }

  /** The tile editor's hass, the states its State content picker reads, with the subwoofer attributes, and what the gesture menus offer. */
  private _setTileEditorHass(): void {
    if (!this._hass || !this._tileEditor) return;
    const hass = withSubwooferAttributes(this._hass, this._config?.entity);
    this._statesProvider.states = hass.states;
    this._tileEditor.hass = hass;
    const entity = this._config?.entity;
    this._tileEditor.svsConnects = connectionSensors(hass, entity).length ? "subwoofer"
      : connectionSensors(hass, entity, this._memberEntities).length ? "members" : undefined;
    this._tileEditor.svsMembers = this._memberEntities.length > 0;
  }

  private async _setTileEditorConfig(): Promise<void> {
    if (this.svsPart === "style" || !this._config) return;
    this._loading ??= (async () => {
      const editor = await createTileEditor(this._config!.entity);
      editor.addEventListener("config-changed", (ev) => {
        // The tile card's options changed: keep the card's own and pass the whole card on
        ev.stopPropagation();
        const c = this._config!;
        const own = Object.fromEntries(OWN_KEYS.filter((k) => k in c).map((k) => [k, c[k]]));
        const next: Config = { ...(ev as CustomEvent).detail.config, ...own, type: c.type };
        // Always on: the driver is shown there
        delete next.show_entity_picture;
        this._config = next;
        this._fire();
      });
      if (this._lovelace) editor.lovelace = this._lovelace;
      this._tileEditor = editor;
      this._setTileEditorHass();
      this.requestUpdate();
    })();
    await this._loading;
    this._setTileEditorHass();
    this._tileEditor!.setConfig(tileConfig(this._config));
  }

  protected override render(): TemplateResult | typeof nothing {
    if (this.svsPart === "style") return this._content();
    return html`${subwooferPicker(this._hass, this._config?.entity, false, this._entityHelper, (entity) => entity !== this._config?.entity && this._update({ entity }))}
      ${this._tileEditor ?? nothing}`;
  }

  private _content(): TemplateResult | typeof nothing {
    const c = this._config;
    if (!c) return nothing;
    const finish = finishOf(c), randomize = RANDOMIZE_LABEL[finish];
    return html`<div class="content">
      <ha-form .hass=${this._hass} .schema=${FINISH_SCHEMA} .data=${{ finish }} .computeLabel=${label}
        .computeHelper=${helper} @value-changed=${this._changed}></ha-form>
      <div class="row" style=${styleMap({ display: randomize ? undefined : "none" })}>
        <ha-button @click=${this._randomize}>${randomize ?? ""}</ha-button>
      </div>
      <ha-form .hass=${this._hass} .schema=${optionsSchema(c)} .data=${optionsData(c)} .computeLabel=${label}
        .computeHelper=${helper} @value-changed=${this._changed}></ha-form>
    </div>`;
  }

  // Either form changed: both forms' values make the card's options
  private _changed = (ev: CustomEvent): void => {
    ev.stopPropagation();
    const c = this._config!;
    const v = { finish: finishOf(c), ...optionsData(c), ...ev.detail.value };
    this._update({
      style: { finish: v.finish, pattern: patternOf(c) }, features_options: { style: v.features_style },
      badges: { connection: CONNECTION_BADGE.find(([value]) => String(value) === v.bluetooth)?.[0], standby: v.standby_badge }, vibration: v.vibration, driver_ring: v.driver_ring,
    });
  };

  private _randomize = (): void => {
    this._update({ style: { finish: finishOf(this._config), pattern: 1 + Math.floor(Math.random() * 99999) } });
  };

  private _update(changes: Config): void {
    this._config = { ...this._config, ...changes };
    this.requestUpdate();
    this._fire();
  }

  private _fire(): void {
    fire(this, "config-changed", { config: this._config });
  }
}
