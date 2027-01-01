// custom:svs-subwoofer-card: one subwoofer, or a subwoofer group with its
// member subwoofers below it on one surface. Alone, the main subwoofer's
// tile is the whole card. With member subwoofers, the finish covers the
// whole card. Views: Collapsed shows the title row, Compact the main
// subwoofer's features turned on for it, Expanded every feature and the
// member subwoofers; the interactions change the view. While the subwoofer
// (or group) is unavailable, the card is collapsed.
import { html, LitElement, nothing, type TemplateResult } from "lit";
import { classMap } from "lit/directives/class-map.js";
import { CARD_TYPE, EDITOR_TYPE, TILE_TYPE } from "../const";
import {
  amongFeatures, cardActionFrom, CardMemory, cardNotice, clampCorners, compactNote, fullWidth, isAway, nextView, noticeStyles, shownView, sizeOptions,
  type Config, type HomeAssistant, type View,
} from "@gizmogoody/card-package";
import { defaultMemberNames } from "../subwoofer/device";
import { finishTone, paint } from "../subwoofer/finishes";
import { convert, OLD_OPTIONS } from "./convert";
import { cardLoadOf, cardStub, checkCard, finishOf, INTERACTIONS, mainConfig, memberConfig, membersOf, opensCompact, patternOf, viewChanges } from "./options";
import { cardStyles } from "./styles";
import type { SvsSubwooferTile } from "./tile";

// Each card's view in the editor's preview and while the dashboard is
// edited, by its main subwoofer: it starts expanded and changes only when tapped
const PREVIEW_VIEWS = new Map<string, View>();

export class SvsSubwooferCard extends LitElement {
  static override styles = [cardStyles, noticeStyles];

  private _config?: Config;
  private _hass?: HomeAssistant;
  private _preview = false;
  private _layout?: string;
  private _view: View = "collapsed";
  private _memory?: CardMemory;
  // Where the last interaction started: one between the features changes no view
  private _tapAt?: { x: number; y: number };
  private _main?: SvsSubwooferTile;
  private _members: SvsSubwooferTile[] = [];
  // The member subwoofers' settings the tiles were made for
  private _built?: string;
  // Options saved before version 2.1.0 or 2.2.0, converted (see convert.ts)
  private _converted = false;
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
    this._converted = config !== saved;
    this._config = config;
    this._memory = new CardMemory(CARD_TYPE, config.entity);
    // The main subwoofer shows its member subwoofers' connections and states together
    this._main ??= document.createElement(TILE_TYPE) as SvsSubwooferTile;
    this._main.arranged = this._clampCorners;
    this._main.memberEntities = membersOf(config).map((m) => m.entity);
    this._main.embedded = !this._alone;
    this._setDashboard();
    this._view = this._viewToLoad();
    this._main.view = this._shown;
    this._main.setConfig(mainConfig(config));
    if (this._hass) this._main.hass = this._hass;
    this._built = undefined;
    this._buildMembers();
    this.requestUpdate();
  }

  set hass(hass: HomeAssistant) {
    const shown = this._shown;
    this._hass = hass;
    if (this._main) this._main.hass = hass;
    if (this._shown !== shown) this._showView();
    if (this._built === undefined) this._buildMembers();
    for (const tile of this._members) tile.hass = hass;
  }

  get hass(): HomeAssistant | undefined {
    return this._hass;
  }

  // Dashboard properties the tile card uses
  set preview(value: boolean) {
    const was = this._preview;
    this._preview = value;
    this._setDashboard();
    if (this._config && was !== value) this._setView(this._viewToLoad(), false);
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
    return (this._main?.getCardSize() ?? 1) + (this._shown === "expanded" ? membersOf(this._config).length : 0);
  }

  /** The width as the tile card's, and a height that follows the view (Home Assistant's default when rows is left out). */
  getGridOptions(): Config {
    if (this._alone && this._main) {
      const { min_rows: _min, ...own } = this._main.getGridOptions();
      return { ...own, rows: "auto" };
    }
    const subwoofers = this._config ? [this._config, ...membersOf(this._config)] : [];
    return { ...sizeOptions({ min_columns: 6 }, subwoofers.some((c) => fullWidth(c))), columns: 12 };
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this._resize.observe(this);
    this.addEventListener("pointerdown", this._pointerDown, true);
    this.addEventListener("ll-custom", this._interaction as EventListener);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._resize.disconnect();
    this.removeEventListener("pointerdown", this._pointerDown, true);
    this.removeEventListener("ll-custom", this._interaction as EventListener);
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

  /**
   * The view to load: in the preview, as it was left there (Expanded at
   * first); otherwise as it was left in this browser, or as When the card
   * loads says. With nothing that changes the view, When the card loads is
   * the view. The browser's saved "1" and "0" (before views) are not read.
   */
  private _viewToLoad(): View {
    const c = this._config!;
    if (this._preview) return PREVIEW_VIEWS.get(c.entity) ?? "expanded";
    return this._memory!.load(cardLoadOf(c), viewChanges(c));
  }

  /** The view shown: collapsed while the subwoofer (or group) is unavailable. Its own view is kept, and is back after. */
  private get _shown(): View {
    return shownView(this._view, this._hass?.states[this._config?.entity]);
  }

  private _showView(): void {
    if (this._main) this._main.view = this._shown;
    this.requestUpdate();
  }

  private _setView(view: View, remember = true): void {
    this._view = view;
    if (this._preview) PREVIEW_VIEWS.set(this._config!.entity, view);
    else if (remember) this._memory?.write({ view });
    this._showView();
  }

  private _pointerDown = (ev: PointerEvent): void => {
    this._tapAt = { x: ev.clientX, y: ev.clientY };
  };

  // An interaction set to a view action changes the view, except one between the main subwoofer's features
  private _interaction = (ev: CustomEvent): void => {
    const action = cardActionFrom(ev, INTERACTIONS);
    if (!action || !this._config) return;
    const to = nextView(this._view, action);
    if (!to) return;
    ev.stopPropagation();
    const at = this._tapAt;
    this._tapAt = undefined;
    if (isAway(this._hass?.states[this._config.entity])) return;
    const tile = this._main?.shadowRoot?.querySelector("hui-tile-card") ?? undefined;
    if (this._view !== "collapsed" && at && amongFeatures(tile, at)) return;
    this._setView(to);
  };

  protected override render(): TemplateResult | typeof nothing {
    if (!this._config) return nothing;
    // While the dashboard is edited: how to save a card whose options were converted, and how to choose features for the compact view
    const notice = cardNotice(this._preview ? [this._converted ? OLD_OPTIONS : "", compactNote(this._config, opensCompact(this._config), "SVS Subwoofer")] : []);
    this.toggleAttribute("noted", notice !== nothing);
    this._main?.classList.toggle("frame", this._alone);
    if (this._alone) return html`${notice}${this._main}`;
    const tone = finishTone(finishOf(this._config));
    return html`${notice}<div class=${classMap({ card: true, frame: true, open: this._shown === "expanded", finished: !!tone, dark: tone === "dark", light: tone === "light" })}
>
      <div class="clip"><canvas></canvas></div>
      <div class="main">${this._main}</div>
      <div class="members">${this._members}</div>
    </div>`;
  }

  protected override updated(): void {
    this._paint();
  }

  /** With member subwoofers, the card's own corners: no rounder than the title row can show (each tile does its own). */
  private _clampCorners = (): void => {
    const card = this.renderRoot?.querySelector<HTMLElement>(".card");
    if (card) clampCorners(card, this._main?.shadowRoot?.querySelector("hui-tile-card"));
  };

  private _paint(): void {
    const card = this.renderRoot?.querySelector<HTMLElement>(".card");
    const canvas = card?.querySelector("canvas");
    const finish = finishOf(this._config);
    if (!card || !canvas || !finishTone(finish)) return;
    const w = card.clientWidth, h = card.clientHeight;
    if (w && h) paint(canvas, finish, patternOf(this._config), w, h);
  }
}
