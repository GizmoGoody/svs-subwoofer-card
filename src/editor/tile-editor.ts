// The tile card's own editor, with the options the SVS Subwoofer card sets
// itself left out, as the Prusa Connect card does it. It is the tile card's
// editor class, so it keeps every future change to it; if a Home Assistant
// update renames its form layout, it still works and shows those options again.
import { TILE_EDITOR_TYPE } from "../const";
import type { Config, HomeAssistant } from "../ha";
import { fromGestures, gestureMenus, showsMenus, toGestures, withGestures, type Connects, type Offers } from "./gestures";

// The icon is the driver, always shown as the entity's picture
const HIDDEN_TILE_OPTIONS = ["icon", "show_entity_picture"];

export type TileEditor = HTMLElement & {
  hass?: HomeAssistant; lovelace?: unknown; setConfig(config: Config): void;
  // The entities the entity picker offers (the SVS Subwoofer volumes), and a helper under it
  svsEntities?: string[]; svsEntityHelper?: string;
  // What a tap on the driver connects or disconnects, and whether the card
  // has member subwoofers: the gesture menus offer them (with neither,
  // Home Assistant's own fields show)
  svsConnects?: Connects; svsMembers?: boolean;
};

function hideOptions(schema: Config[], entities?: string[]): Config[] {
  return schema
    .filter((item) => !HIDDEN_TILE_OPTIONS.includes(item.name))
    .map((item) => {
      if (Array.isArray(item.schema)) return { ...item, schema: hideOptions(item.schema, entities) };
      if (item.name === "entity" && entities) return { ...item, selector: { entity: { include_entities: entities } } };
      return item;
    });
}

type Base = new () => HTMLElement & {
  _schema?: unknown; _computeLabelCallback?: unknown; _computeHelperCallback?: unknown; _config?: Config; setConfig(config: Config): void;
};

function tileEditorType(): string | null {
  if (customElements.get(TILE_EDITOR_TYPE)) return TILE_EDITOR_TYPE;
  const Base = customElements.get("hui-tile-card-editor") as Base | undefined;
  if (!Base) return null;
  customElements.define(TILE_EDITOR_TYPE, class extends Base {
    svsEntities?: string[];
    svsEntityHelper?: string;
    private _svsOffers: Offers = { members: false };
    // The configuration as it was handed over
    private _svsConfig?: Config;

    constructor() {
      super();
      // First to hear its own change, so everyone else gets the configuration to save
      this.addEventListener("config-changed", (ev) => {
        const detail = (ev as CustomEvent).detail;
        detail.config = fromGestures(detail.config, this._svsConfig ?? {}, this._svsOffers.members);
      });
      // The menus and the pickers below them carry their own label
      const label = this._computeLabelCallback;
      if (typeof label === "function") {
        this._computeLabelCallback = (schema: Config) => schema.label ?? label.call(this, schema);
      }
      // A helper under the entity picker, as Home Assistant's editors show one under a field
      const helper = this._computeHelperCallback;
      if (typeof helper === "function") {
        this._computeHelperCallback = (schema: Config) =>
          (schema.name === "entity" && this.svsEntityHelper) || schema.helper || helper.call(this, schema);
      }
      const original = this._schema;
      if (typeof original !== "function") return;
      let lastIn: unknown, lastKey: string | undefined, lastOut: unknown;
      this._schema = (...args: unknown[]) => {
        const schema = original.apply(this, args);
        const offers = this._svsOffers;
        const menus = this._svsConfig && showsMenus(offers) ? gestureMenus(this._svsConfig, offers.members) : undefined;
        const key = JSON.stringify([offers, menus, this.svsEntities]);
        if (schema !== lastIn || key !== lastKey) {
          lastIn = schema;
          lastKey = key;
          const shown = Array.isArray(schema) ? hideOptions(schema, this.svsEntities) : schema;
          lastOut = Array.isArray(shown) && menus ? withGestures(shown, offers, menus) : shown;
        }
        return lastOut;
      };
    }

    get svsConnects(): Connects | undefined {
      return this._svsOffers.connects;
    }

    set svsConnects(connects: Connects | undefined) {
      this._svsOffer({ ...this._svsOffers, connects });
    }

    get svsMembers(): boolean {
      return this._svsOffers.members;
    }

    set svsMembers(members: boolean) {
      this._svsOffer({ ...this._svsOffers, members: !!members });
    }

    private _svsOffer(offers: Offers): void {
      if (offers.connects === this._svsOffers.connects && offers.members === this._svsOffers.members) return;
      this._svsOffers = offers;
      if (this._svsConfig) this.setConfig(this._svsConfig);
    }

    // The tile card's own check sees only its own options; the form also gets the menus' choices
    override setConfig(config: Config): void {
      const { tile, form } = toGestures(config, this._svsOffers);
      super.setConfig(tile);
      this._svsConfig = config;
      if (form) this._config = form;
    }
  });
  return TILE_EDITOR_TYPE;
}

/** The tile card's editor, once Home Assistant has loaded it (the card helpers load the tile card on demand). */
export async function createTileEditor(entity: string): Promise<TileEditor> {
  const helpers = await window.loadCardHelpers!();
  helpers.createCardElement({ type: "tile", entity });
  await customElements.whenDefined("hui-tile-card");
  const tileCard = customElements.get("hui-tile-card") as unknown as { getConfigElement(): Promise<TileEditor> };
  const original = await tileCard.getConfigElement();
  const type = tileEditorType();
  return type ? (document.createElement(type) as TileEditor) : original;
}
