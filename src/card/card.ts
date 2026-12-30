// custom:svs-subwoofer-card: one subwoofer, or a subwoofer group with its
// member subwoofers below it on one surface. Alone, the main subwoofer's
// tile is the whole card. With member subwoofers, the finish covers the
// whole card, and a tap on the main subwoofer shows or hides the others.
import { html, LitElement, nothing, type TemplateResult } from "lit";
import { classMap } from "lit/directives/class-map.js";
import { CARD_TYPE, EDITOR_TYPE, TILE_TYPE } from "../const";
import type { Config, HomeAssistant } from "@gizmogoody/card-package";
import { defaultMemberNames } from "../subwoofer/device";
import { finishTone, paint } from "../subwoofer/finishes";
import { convert, convertNotice, convertStyles } from "./convert";
import { cardLoadOf, cardStub, checkCard, finishOf, mainConfig, memberConfig, membersOf, patternOf, togglesMembers } from "./options";
import { cardStyles } from "./styles";
import type { SvsSubwooferTile } from "./tile";

export class SvsSubwooferCard extends LitElement {
  static override styles = [cardStyles, convertStyles];

  private _config?: Config;
  private _hass?: HomeAssistant;
  private _preview = false;
  private _layout?: string;
  private _open = true;
  private _main?: SvsSubwooferTile;
  private _members: SvsSubwooferTile[] = [];
  // The member subwoofers' settings the tiles were made for
  private _built?: string;
  private _resize = new ResizeObserver(() => this._paint());

  static getConfigElement(): HTMLElement {
    return document.createElement(EDITOR_TYPE);
  }

  /** A new card: the group, with every subwoofer below it, or the only subwoofer. */
  static getStubConfig(hass: HomeAssistant): Config {
    return cardStub(hass);
  }

  setConfig(saved: Config): void {
    const config = convert(saved);
    checkCard(config);
    this.toggleAttribute("old-options", config !== saved);
    this._config = config;
    // The main subwoofer shows its member subwoofers' connections and states together
    this._main ??= document.createElement(TILE_TYPE) as SvsSubwooferTile;
    this._main.memberEntities = membersOf(config).map((m) => m.entity);
    this._main.embedded = !this._alone;
    this._setDashboard();
    this._main.setConfig(mainConfig(config));
    if (this._hass) this._main.hass = this._hass;
    // With no gesture to hide them, the member subwoofers always show
    this._open = !togglesMembers(config) || (this._storedOpen() ?? cardLoadOf(config) === "expanded");
    this._built = undefined;
    this._buildMembers();
    this.requestUpdate();
  }

  set hass(hass: HomeAssistant) {
    this._hass = hass;
    if (this._main) this._main.hass = hass;
    if (this._built === undefined) this._buildMembers();
    for (const tile of this._members) tile.hass = hass;
  }

  get hass(): HomeAssistant | undefined {
    return this._hass;
  }

  // Dashboard properties the tile card uses
  set preview(value: boolean) {
    this._preview = value;
    this._setDashboard();
    this.requestUpdate();
  }

  get preview(): boolean {
    return this._preview;
  }

  set layout(value: string | undefined) {
    this._layout = value;
    this._setDashboard();
  }

  get layout(): string | undefined {
    return this._layout;
  }

  // The rows set for the card in a section are the tile's own only when it is alone
  private _setDashboard(): void {
    if (!this._main) return;
    this._main.preview = this._preview;
    this._main.layout = this._alone ? this._layout : undefined;
  }

  /** One subwoofer (or group) without member subwoofers: the tile is the whole card. */
  private get _alone(): boolean {
    return !membersOf(this._config).length;
  }

  getCardSize(): number {
    if (this._alone && this._main) return this._main.getCardSize();
    return 1 + (this._config?.features?.length ?? 0) + (this._open ? membersOf(this._config).length : 0);
  }

  getGridOptions(): Config {
    if (this._alone && this._main) return this._main.getGridOptions();
    return { columns: 12, min_columns: 6 };
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this._resize.observe(this);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._resize.disconnect();
  }

  // Each member subwoofer is a tile with the card's finish, features style and badges
  private _buildMembers(): void {
    if (!this._config || !this._hass) return;
    const members = membersOf(this._config);
    const names = defaultMemberNames(this._hass, members.map((m) => m.entity));
    this._built = JSON.stringify(members);
    this._members = members.map((member) => {
      const tile = document.createElement(TILE_TYPE) as SvsSubwooferTile;
      tile.embedded = true;
      tile.setConfig(memberConfig(this._config!, member, names[member.entity]));
      tile.hass = this._hass!;
      return tile;
    });
    this.requestUpdate();
  }

  // Whether the member subwoofers are shown is remembered in this browser, per main subwoofer
  private get _storageKey(): string {
    return `${CARD_TYPE}:${this._config?.entity}`;
  }

  private _storedOpen(): boolean | undefined {
    try {
      const v = window.localStorage.getItem(this._storageKey);
      return v === null ? undefined : v === "1";
    } catch {
      return undefined;
    }
  }

  private _toggle = (ev: CustomEvent): void => {
    if (ev.detail?.svs_subwoofer !== "members") return;
    ev.stopPropagation();
    this._open = !this._open;
    try {
      window.localStorage.setItem(this._storageKey, this._open ? "1" : "0");
    } catch {
      // Storage can be unavailable (private windows); the card still works
    }
    this.requestUpdate();
  };

  protected override render(): TemplateResult | typeof nothing {
    if (!this._config) return nothing;
    const notice = convertNotice(this._preview && this.hasAttribute("old-options"));
    if (this._alone) return html`${notice}${this._main}`;
    const tone = finishTone(finishOf(this._config));
    return html`${notice}<div class=${classMap({ card: true, open: this._open, finished: !!tone, dark: tone === "dark", light: tone === "light" })}
      @ll-custom=${this._toggle}>
      <div class="clip"><canvas></canvas></div>
      <div class="main">${this._main}</div>
      <div class="members">${this._members}</div>
    </div>`;
  }

  protected override updated(): void {
    this._paint();
  }

  private _paint(): void {
    const card = this.renderRoot?.querySelector<HTMLElement>(".card");
    const canvas = card?.querySelector("canvas");
    const finish = finishOf(this._config);
    if (!card || !canvas || !finishTone(finish)) return;
    const w = card.clientWidth, h = card.clientHeight;
    if (w && h) paint(canvas, finish, patternOf(this._config), w, h);
  }
}
