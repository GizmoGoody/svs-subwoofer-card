// The card's editor, as every GizmoGoody card's: the Subwoofer field, the
// main subwoofer's tile card options, then the SVS Subwoofer section with
// Style, Features, Badges, Views and Member subwoofers. The member
// subwoofers are laid out like Home Assistant's stack card editor: a
// numbered tab for each one (edited like any tile card), and a plus button that adds one.
import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { styleMap } from "lit/directives/style-map.js";
import { DOMAIN, FINISHES, RANDOMIZE_LABEL, TILE_EDITOR_TYPE, VOLUME_TYPE } from "../const";
import {
  cardLoadField, connectionBadgeField, copy, createTileEditor, deviceField, editorStyles, featuresStyleField, featureSwitches, fieldHelper, fieldLabel, fire, fromForm,
  groupOf, innerSection, memo, productSection, same, select, StatesProvider, toForm, type Config, type HomeAssistant, type TileEditor,
} from "@gizmogoody/card-package";
import { connectionSensors, defaultMemberNames, subwoofers, svsVolumes, withSubwooferAttributes } from "../subwoofer/device";
import { markCardVolume } from "../features/editors";
import { convert } from "../card/convert";
import {
  anyInline, badgesOf, cardInteractions, cardLoadOf, featuresStyleOf, finishOf, GROUPS, MEMBER_INTERACTIONS, MEMBERS_KEYS, membersOf, minimal, newMember,
  OWN_KEYS, patternOf, placesOf, tileConfig, titleRowOf,
} from "../card/options";

// Material Design Icons used by the editor
const MDI = {
  plus: "M19,13H13V19H11V13H5V11H11V5H13V11H19V13Z",
  left: "M20,11V13H8L13.5,18.5L12.08,19.92L4.16,12L12.08,4.08L13.5,5.5L8,11H20Z",
  right: "M4,11V13H16L10.5,18.5L11.92,19.92L19.84,12L11.92,4.08L10.5,5.5L16,11H4Z",
  delete: "M19,4H15.5L14.5,3H9.5L8.5,4H5V6H19M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19Z",
  copy: "M19,21H8V7H19M19,5H8A2,2 0 0,0 6,7V21A2,2 0 0,0 8,23H19A2,2 0 0,0 21,21V7A2,2 0 0,0 19,5M16,1H4A2,2 0 0,0 2,3V17H4V3H16V1Z",
};

const VOLUME = `custom:${VOLUME_TYPE}`;
const label = (s: Config) => s.label ?? s.title ?? s.name;
const helper = (s: Config) => s.helper;

/** The Subwoofer field's devices: every SVS device with a volume, or only single subwoofers (a group has no connection sensor of its own). */
const subwooferFilter = (singles: boolean): Config => ({
  integration: DOMAIN,
  entity: [singles ? { integration: DOMAIN, domain: "binary_sensor", device_class: "connectivity" } : { integration: DOMAIN, domain: "number" }],
});
/** A device's volume entity: what the card saves for a subwoofer. */
const volumeOf = (hass: HomeAssistant | undefined, device: string): string | undefined =>
  svsVolumes(hass).find((id) => hass?.entities?.[id]?.device_id === device);

const FINISH_SCHEMA = [{ name: "finish", label: "Finish", selector: select(FINISHES) }];

export class SvsSubwooferCardEditor extends LitElement {
  static override styles = [editorStyles, css`
    .row { display: flex; align-items: center; gap: 12px; }
    .hint { margin: 0 0 8px; color: var(--secondary-text-color); font-size: var(--ha-font-size-s, 12px); }
    .toolbar { display: flex; align-items: center; gap: 4px; border-bottom: 1px solid var(--divider-color); margin-bottom: 16px; }
    .tabs { display: flex; flex: 1; gap: 4px; overflow-x: auto; }
    .tab {
      border: 0; background: none; padding: 12px 16px; cursor: pointer; white-space: nowrap;
      color: var(--secondary-text-color); font: inherit; font-weight: 500; border-bottom: 2px solid transparent;
    }
    .tab[aria-selected="true"] { color: var(--primary-color); border-bottom-color: var(--primary-color); }
    .tab:focus-visible { outline: 2px solid var(--primary-color); outline-offset: -2px; }
    .row-options { display: flex; align-items: center; justify-content: flex-end; gap: 4px; margin-bottom: 8px; }
    #body ha-form { display: block; margin-top: 24px; }
    #body ha-form.device-field { margin: 0 0 24px; }
  `];

  private _hass?: HomeAssistant;
  private _config?: Config;
  private _lovelace?: unknown;
  // The selected tab: a member subwoofer's index, or "add"
  private _selected: number | "add" = 0;
  // The main subwoofer's tile card options, once Home Assistant has loaded them
  private _mainEditor?: TileEditor;
  private _mainLoading?: Promise<void>;
  // The selected member subwoofer's tile card editor, and the index it is for
  private _memberEditor?: TileEditor;
  private _memberIndex?: number;
  private _statesProvider = new StatesProvider(this);
  // Shown once both the configuration and hass are known
  private _built = false;

  set hass(hass: HomeAssistant) {
    this._hass = hass;
    this._setTileHass();
    if (!this._built) this._show();
  }

  get hass(): HomeAssistant | undefined {
    return this._hass;
  }

  set lovelace(lovelace: unknown) {
    this._lovelace = lovelace;
    if (this._mainEditor) this._mainEditor.lovelace = lovelace;
    if (this._memberEditor) this._memberEditor.lovelace = lovelace;
  }

  get lovelace(): unknown {
    return this._lovelace;
  }

  setConfig(config: Config): void {
    // The configuration this editor just sent comes back here: nothing to change
    if (this._config && same(config, this._config)) return;
    this._config = minimal(convert(config));
    if (!same(this._config, config)) this._fire(this._config);
    this._show();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    // A feature opened from here is no longer the card's
    markCardVolume(null);
  }

  private get _members(): Config[] {
    return membersOf(this._config);
  }

  // Saved without the card's options at their defaults
  private _fire(config: Config): void {
    config = minimal(config);
    this._config = config;
    this._setTileHass();
    fire(this, "config-changed", { config });
    this.requestUpdate();
  }

  /** Save a change of the main subwoofer's tile card options made outside their editor, which is given it: its next change keeps it. */
  private _fireMain(changes: Config): void {
    this._fire({ ...this._config, ...changes });
    this._mainEditor?.setConfig(tileConfig(this._config!));
  }

  /**
   * The tile editors' hass, and the states their State content pickers read
   * (from the states context), with the subwoofer attributes; and what the
   * main subwoofer's interaction menus offer, for its member subwoofers as
   * they are now.
   */
  private _setTileHass(): void {
    const hass = this._hass, c = this._config;
    if (!hass || !c) return;
    const member = typeof this._memberIndex === "number" ? this._members[this._memberIndex] : undefined;
    const main = withSubwooferAttributes(hass, c.entity);
    const both = member ? withSubwooferAttributes(main, member.entity) : main;
    this._statesProvider.states = both.states;
    if (this._mainEditor) {
      this._mainEditor.hass = main;
      const members = this._members.map((m) => m.entity);
      const connects = connectionSensors(hass, c.entity).length ? "subwoofer" : connectionSensors(hass, c.entity, members).length ? "members" : undefined;
      this._mainEditor.cardInteractions = cardInteractions(connects, members.length > 0);
    }
    if (this._memberEditor && member) this._memberEditor.hass = withSubwooferAttributes(hass, member.entity);
  }

  private _show(): void {
    if (!this._config || !this._hass) return;
    this._built = true;
    this._showCard();
    if (typeof this._selected === "number" && !this._members[this._selected]) this._selected = this._members.length ? 0 : "add";
    if (typeof this._selected === "number") this._loadMember(this._selected);
    this.requestUpdate();
  }

  // The main subwoofer's tile card options: made once, and handed the card's settings after
  private _showCard(): void {
    this._mainLoading ??= (async () => {
      const editor = await createTileEditor({ type: TILE_EDITOR_TYPE, entity: this._config!.entity, interactions: cardInteractions(undefined, false) });
      // The main subwoofer's volume settings, when opened, can be copied to every member subwoofer
      editor.addEventListener("edit-sub-element", (ev) => {
        const feature = (ev as CustomEvent).detail?.config;
        markCardVolume(feature?.type === VOLUME ? {
          key: JSON.stringify(feature),
          members: () => this._members.length,
          copyTo: (volume) => this._copyVolumeToMembers(volume),
        } : null);
      });
      editor.addEventListener("config-changed", (ev) => {
        // The tile card's options changed: the card's own and the member subwoofers stay
        ev.stopPropagation();
        const c = this._config!;
        const keep = Object.fromEntries([...OWN_KEYS, ...MEMBERS_KEYS].filter((k) => k in c).map((k) => [k, c[k]]));
        const next: Config = { ...(ev as CustomEvent).detail.config, ...keep, type: c.type };
        // Always on: the driver is shown there
        delete next.show_entity_picture;
        this._fire(next);
        // The tile editor shows a change only once its configuration is handed back
        editor.setConfig(tileConfig(this._config!));
      });
      if (this._lovelace) editor.lovelace = this._lovelace;
      this._mainEditor = editor;
      this._setTileHass();
      this.requestUpdate();
    })();
    this._mainLoading.then(() => this._mainEditor?.setConfig(tileConfig(this._config!)));
  }

  // The main subwoofer's volume settings on every member subwoofer: each one's volume feature is replaced (or added)
  private _copyVolumeToMembers(volume: Config): void {
    const members = this._members.map((member) => {
      const features = [...(member.features ?? [])];
      const at = features.findIndex((f: Config) => f?.type === VOLUME);
      if (at >= 0) features[at] = copy(volume);
      else features.push(copy(volume));
      return { ...member, features };
    });
    this._fire({ ...this._config, members });
    // The open member subwoofer's editor is handed its new settings
    this._show();
  }

  private _select(key: number | "add"): void {
    if (typeof key === "number" && !this._members[key]) key = this._members.length ? 0 : "add";
    this._selected = key;
    if (typeof key === "number") this._loadMember(key);
    this.requestUpdate();
  }

  /** The members changed: the configuration is sent, and a tab selected. */
  private _setMembers(members: Config[], selected: number): void {
    this._fire({ ...this._config, members });
    this._memberIndex = undefined;
    this._select(selected);
  }

  /** The member subwoofer's tile card editor, made once for its tab, and handed its settings after. */
  private async _loadMember(index: number): Promise<void> {
    const member = this._members[index];
    if (!member) return;
    if (this._memberIndex === index && this._memberEditor) {
      this._memberEditor.setConfig(tileConfig({ ...member, type: "tile" }));
      this._setTileHass();
      return;
    }
    this._memberIndex = index;
    this._memberEditor = undefined;
    const editor = await createTileEditor({ type: TILE_EDITOR_TYPE, entity: member.entity, interactions: MEMBER_INTERACTIONS });
    // Another tab was chosen meanwhile
    if (this._selected !== index || this._memberIndex !== index) return;
    // This member's volume settings, when opened, can copy the main subwoofer's
    editor.addEventListener("edit-sub-element", (ev) => {
      const feature = (ev as CustomEvent).detail?.config;
      markCardVolume(feature?.type === VOLUME ? {
        key: JSON.stringify(feature),
        volume: () => (this._config?.features ?? []).find((f: Config) => f?.type === VOLUME),
      } : null);
    });
    editor.addEventListener("config-changed", (ev) => {
      ev.stopPropagation();
      const config = (ev as CustomEvent).detail.config;
      const next = { ...config };
      delete next.type;
      delete next.show_entity_picture;
      const members = [...this._members];
      members[index] = next;
      this._fire({ ...this._config, members });
      // The tile editor shows a change (a removed state content, an added
      // feature) only once its configuration is handed back
      editor.setConfig(config);
      this._setTileHass();
    });
    this._memberEditor = editor;
    this._setTileHass();
    if (this._lovelace) editor.lovelace = this._lovelace;
    editor.setConfig(tileConfig({ ...member, type: "tile" }));
    this.requestUpdate();
  }

  protected override render(): TemplateResult | typeof nothing {
    const c = this._config, hass = this._hass;
    if (!c || !hass) return nothing;
    const features = this._featuresSchema(c);
    return html`${deviceField({
        hass, label: "Subwoofer", filter: subwooferFilter(false), entity: c.entity,
        helper: "With Member subwoofers, choose their group subwoofer.",
        entityOf: (device) => volumeOf(hass, device),
        picked: (entity) => this._fireMain({ entity }),
      })}
      ${this._mainEditor ?? nothing}
      ${productSection(hass, DOMAIN, "SVS Subwoofer", html`
        ${innerSection("Style", this._style(c))}
        ${features.length ? innerSection("Features", this._groupForm("features_options", features, { ...placesOf(c), style: featuresStyleOf(c) })) : nothing}
        ${innerSection("Badges", this._groupForm("badges", this._badgesSchema(c), badgesOf(c)))}
        ${innerSection("Views", html`${this._groupForm("views", [this._loadField(c)], { card_load: cardLoadOf(c) })}
          ${featureSwitches({ hass, features: c.features, changed: (next) => this._fireMain({ features: next }) })}`)}
        ${innerSection("Member subwoofers", this._membersContent(), { expanded: true })}`)}`;
  }

  // Style: the finish, the driver ring and the shake
  private _style(c: Config): TemplateResult {
    const finish = finishOf(c), randomize = RANDOMIZE_LABEL[finish];
    const schema = memo([
      { name: "driver_ring", label: "Driver ring", helper: "In the active preset's color, or the volume threshold's color.", selector: { boolean: {} } },
      {
        name: "vibration", label: "Shake when the volume or preset changes",
        helper: "The driver shakes harder at a higher volume. It stays still for anyone who has reduced motion turned on.", selector: { boolean: {} },
      },
    ]);
    return html`<ha-form id="finish" .hass=${this._hass} .schema=${FINISH_SCHEMA} .data=${{ finish }} .computeLabel=${label}
        .computeHelper=${helper} @value-changed=${this._styleChanged}></ha-form>
      <div class="row" style=${styleMap({ display: randomize ? undefined : "none" })}>
        <ha-button @click=${this._randomize}>${randomize ?? ""}</ha-button>
      </div>
      <ha-form id="look" .hass=${this._hass} .schema=${schema} .computeLabel=${label} .computeHelper=${helper}
        .data=${{ driver_ring: c.driver_ring !== false, vibration: c.vibration !== false }}
        @value-changed=${this._styleChanged}></ha-form>`;
  }

  // Either Style form changed: both forms' values make the card's options
  private _styleChanged = (ev: CustomEvent): void => {
    ev.stopPropagation();
    const c = this._config!;
    const v = { finish: finishOf(c), driver_ring: c.driver_ring !== false, vibration: c.vibration !== false, ...ev.detail.value };
    this._fire({ ...c, style: { finish: v.finish, pattern: patternOf(c) }, driver_ring: v.driver_ring, vibration: v.vibration });
  };

  private _randomize = (): void => {
    this._fire({ ...this._config, style: { finish: finishOf(this._config), pattern: 1 + Math.floor(Math.random() * 99999) } });
  };

  // Features: their places while they are inline, and how they sit on the finish
  private _featuresSchema(c: Config): Config[] {
    return [
      ...(anyInline(c) ? [{
        name: "title_row", label: "Features in title row",
        helper: `On: the first feature sits beside the title, also in the collapsed view. The compact view uses the first feature turned on for it. Off: the title row shows only the title, and every feature sits below it in two columns.${membersOf(c).length ? " The member subwoofers follow this too." : ""}`,
        selector: { boolean: {} },
      }, {
        name: "last_full_width", label: "Last feature full width",
        helper: "The features sit below the title in two columns. When the last one ends up alone in its row, it stretches across both columns instead of leaving the other empty.",
        selector: { boolean: {} },
      }] : []),
      ...(finishOf(c) === "none" ? [] : [featuresStyleField(featuresStyleOf(c), "finish")]),
    ];
  }

  private _badgesSchema(c: Config): Config[] {
    return [
      connectionBadgeField(badgesOf(c).connection, "subwoofer", {
        true: "Show: whether the subwoofer is connected. On a group with member subwoofers: whether all, some or none are.",
        disconnected: "Show only when not connected: only while the subwoofer is not connected. On a group with member subwoofers: while any of them is not.",
      }),
      {
        name: "standby", label: "Standby mode badge",
        helper: "Shown at the bottom left of the card's icon: a letter for the standby mode, A (Auto), O (On) or T (Trigger).", selector: { boolean: {} },
      },
    ];
  }

  // When the card loads is always shown: without an interaction that changes the view, the card always shows the view it loads in
  private _loadField(c: Config): Config {
    return cardLoadField(cardLoadOf(c), undefined, {
      ...(titleRowOf(c) ? { collapsed: "Collapsed: shows the title row, with the first feature beside the title." } : {}),
      ...(membersOf(c).length ? { expanded: "Expanded: shows every feature and the member subwoofers." } : {}),
    });
  }

  /** A form for one of the card's groups; the fields have the options' names. */
  private _groupForm(group: string, schema: Config[], data: Config): TemplateResult {
    return html`<ha-form id=${group} .hass=${this._hass} .schema=${memo(schema)} .data=${toForm(data, GROUPS[group])}
      .computeLabel=${fieldLabel} .computeHelper=${fieldHelper}
      @value-changed=${(ev: CustomEvent) => {
        ev.stopPropagation();
        this._fire({ ...this._config, [group]: { ...groupOf(this._config, group), ...fromForm(ev.detail.value, GROUPS[group]) } });
      }}></ha-form>`;
  }

  // Member subwoofers: numbered tabs, and the selected one's settings
  private _membersContent(): TemplateResult {
    const members = this._members;
    return html`<p class="hint">Recommended: the subwoofers in the main subwoofer's group, so each one can also be adjusted on its own. Each numbered tab is one member subwoofer; the plus button adds one.</p>
      <div>
        <div class="toolbar">
          <div class="tabs" role="tablist" aria-label="Member subwoofers">${members.map((m, i) => html`
            <button type="button" class="tab" role="tab" aria-selected=${String(this._selected === i)}
              title=${m.name || defaultMemberNames(this._hass, [m.entity])[m.entity] || m.entity}
              @click=${() => this._select(i)}>${i + 1}</button>`)}</div>
          <ha-icon-button .path=${MDI.plus} .label=${"Add a subwoofer"} @click=${() => this._select("add")}></ha-icon-button>
        </div>
        <div id="body">${this._selected === "add" ? this._addForm() : this._memberBody(this._selected)}</div>
      </div>`;
  }

  // Adding a subwoofer: those not in the card yet, alphabetical by name
  private _addForm(): TemplateResult {
    const taken = new Set(this._members.map((m) => m.entity));
    const options = subwoofers(this._hass).filter(([id]) => !taken.has(id)).map(([value, name]) => ({ value, label: name }));
    const schema = [{ name: "entity", label: "Subwoofer to add", selector: { select: { mode: "dropdown", options } } }];
    return html`<ha-form .hass=${this._hass} .schema=${schema} .data=${{}} .computeLabel=${label}
      @value-changed=${(ev: CustomEvent) => {
        ev.stopPropagation();
        const entity = ev.detail.value.entity;
        if (entity) this._setMembers([...this._members, newMember(entity)], this._members.length);
      }}></ha-form>`;
  }

  // A member subwoofer: edited like a tile card, with buttons to duplicate, move or remove it
  private _memberBody(index: number): TemplateResult {
    const members = this._members;
    const move = (step: number) => {
      const next = [...members];
      const [item] = next.splice(index, 1);
      next.splice(index + step, 0, item);
      this._setMembers(next, index + step);
    };
    // Duplicate: the member as it is now, for the next subwoofer not yet in
    // the card (alphabetical by name), so only the entity needs changing, if anything
    const duplicate = () => {
      const taken = new Set(members.map((m) => m.entity));
      const free = subwoofers(this._hass).map(([id]) => id).find((id) => !taken.has(id));
      const twin = copy(members[index]);
      delete twin.name;
      if (free) twin.entity = free;
      const next = [...members];
      next.splice(index + 1, 0, twin);
      this._setMembers(next, index + 1);
    };
    const remove = () => this._setMembers(members.filter((_, i) => i !== index), Math.max(0, index - 1));
    const button = (path: string, name: string, disabled: boolean, onClick: () => void) =>
      html`<ha-icon-button .path=${path} .label=${name} .disabled=${disabled} @click=${onClick}></ha-icon-button>`;
    return html`<div class="row-options">
        ${button(MDI.copy, "Duplicate", false, duplicate)}
        ${button(MDI.left, "Move before", index === 0, () => move(-1))}
        ${button(MDI.right, "Move after", index === members.length - 1, () => move(1))}
        ${button(MDI.delete, "Remove this subwoofer", false, remove)}
      </div>
      ${deviceField({
        hass: this._hass, label: "Subwoofer", filter: subwooferFilter(true), entity: members[index].entity,
        entityOf: (device) => volumeOf(this._hass, device),
        picked: (entity) => {
          const now = this._members;
          if (!now[index] || now[index].entity === entity) return;
          const next = [...now];
          next[index] = { ...now[index], entity };
          this._fire({ ...this._config, members: next });
          this._loadMember(index);
        },
      })}
      ${this._memberIndex === index ? this._memberEditor ?? nothing : nothing}`;
  }
}
