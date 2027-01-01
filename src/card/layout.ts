// What the card measures, places and styles in the tile card it wraps: the
// features' places, the areas
// the feature controls take (for Flat and Console), and the Console look
// of the controls.
import { adopt, featurePlaces, findAllDeep, findDeep, sheetOf } from "@gizmogoody/card-package";
import { FEATURE_TAGS } from "../features";
import { HA_CONTROL_SHEET } from "./styles";

export interface Area {
  x: number;
  y: number;
  w: number;
  h: number;
  radius: number;
}

/** A box in an element's own pixels (the card can be scaled in the editor). */
export function boxIn(frame: HTMLElement, el: Element): Omit<Area, "radius"> | null {
  const origin = frame.getBoundingClientRect();
  const scale = origin.width / frame.offsetWidth || 1;
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return null;
  return { x: (r.left - origin.left) / scale, y: (r.top - origin.top) / scale, w: r.width / scale, h: r.height / scale };
}

/**
 * The areas the feature controls take, in the frame's own pixels: each
 * control, except that each preset and standby button counts on its own
 * (so the finish shows between them). Read from the tile card's rendered
 * layout; if it ever changes, the areas are simply not drawn. watch is
 * given each shadow root the features render into, so they are measured
 * again when they change.
 */
export function featureAreas(frame: HTMLElement, tileRoot: ShadowRoot, watch: (root?: Node | null) => void): Area[] {
  const areas: Area[] = [];
  for (const group of tileRoot.querySelectorAll("hui-card-features")) {
    watch(group.shadowRoot);
    for (const wrap of group.shadowRoot?.querySelectorAll("hui-card-feature") ?? []) {
      const inner: ParentNode = wrap.shadowRoot ?? wrap;
      watch(wrap.shadowRoot);
      const ours = findDeep(inner, FEATURE_TAGS.join(", "));
      watch(ours?.shadowRoot);
      const keys = [...(ours?.shadowRoot?.querySelectorAll("button, [role=slider]") ?? [])];
      const element = [...inner.children].find((c) => c.tagName !== "STYLE");
      for (const el of keys.length ? keys : element ? [element] : []) {
        const b = boxIn(frame, el);
        if (b) areas.push({ ...b, radius: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0 });
      }
    }
  }
  return areas;
}

/**
 * The features below the name, in two columns (see the package's
 * featurePlaces): Home Assistant has one column there when no feature is
 * beside the name. A feature that shows nothing takes no place. Without two,
 * the list is Home Assistant's own.
 */
export function placeFeatures(tileRoot: ShadowRoot | null | undefined, { two, lastWide }: { two: boolean; lastWide: boolean }): void {
  const list = tileRoot?.querySelector<HTMLElement>('hui-card-features[slot="features"]') ?? findDeep(tileRoot, 'hui-card-features[slot="features"]') as HTMLElement | null;
  const items = [...(list?.shadowRoot?.querySelectorAll<HTMLElement>("hui-card-feature") ?? [])];
  const shown = two ? items.filter((item) => item.style.display !== "none") : [];
  const { places } = featurePlaces(shown.map(() => ({ tall: false, full: false, height: 0 })), 0, lastWide);
  const set = (el: HTMLElement, property: string, value = "") => {
    if (el.style.getPropertyValue(property) !== value) el.style.setProperty(property, value);
  };
  if (list) set(list, "grid-template-columns", places.some((place) => place.columns === 2) ? "repeat(2, minmax(0px, 1fr))" : "");
  for (const item of items) {
    const place = places[shown.indexOf(item)];
    set(item, "grid-column", place?.column);
    set(item, "grid-row", place?.row);
    set(item, "--feature-columns", place && String(place.columns));
  }
}

let haControlSheet: CSSStyleSheet | undefined;

/** Console: the SVS features' buttons become keys, and Home Assistant's toggles a slide. */
export function styleControls(tileRoot: ShadowRoot | null | undefined, keys: boolean): void {
  for (const el of findAllDeep(tileRoot, FEATURE_TAGS.join(", "))) {
    el.toggleAttribute("svs-console", keys);
    // The selected keys are filled for the style's text color
    (el as Element & { fillKeys?: () => void }).fillKeys?.();
  }
  for (const el of findAllDeep(tileRoot, "ha-control-switch")) {
    const root = el.shadowRoot;
    if (!root) continue;
    if (!adopt(root, (haControlSheet ??= sheetOf(HA_CONTROL_SHEET)))) {
      console.warn("SVS Subwoofer card: could not style Home Assistant's toggle");
      return;
    }
    el.toggleAttribute("svs-slide", keys);
  }
}
