// The features' settings at their defaults, left out wherever they are
// saved: by each feature's own settings, and by the card's editor for the
// features on its subwoofers. Pure, so the unit tests can check them.
import { PRESETS_TYPE, STANDBY_TYPE, VOLUME_TYPE } from "../const";
import { same, type Config } from "@gizmogoody/card-package";
import { defaultShown, presetDefaults, presetStyleOf } from "../subwoofer/presets";
import { showOf } from "./show";

/** What the preset keys show unless chosen: their icons; the cycle button, its icon and the active preset's name. */
const presetsShowDefault = (config?: Config): string => (presetStyleOf(config) === "cycle" ? "both" : "icons");

/** What the preset keys show: as chosen, else their default. */
export const presetsShowOf = (config?: Config): string => showOf(config, presetsShowDefault(config));

/** What the standby keys show unless chosen: their names. */
export const STANDBY_SHOW = "names";

// The volume slider's range unless chosen: the whole -60 to 0 dB
const VOLUME_RANGE: Record<string, number> = { min: -60, max: 0 };

/**
 * The presets' settings without their defaults. names, the subwoofer's
 * presets in slot order, when known: then the presets shown and the slot
 * icons are compared too.
 */
function minimalPresets(config: Config, names?: string[]): Config {
  const c: Config = { ...config };
  if (presetStyleOf(c) === "buttons") delete c.style;
  if (c.show === undefined || c.show === presetsShowDefault(c)) delete c.show;
  if (c.presets && typeof c.presets === "object") {
    const presets: Config = {};
    for (const [name, look] of Object.entries(c.presets as Record<string, Config>)) {
      const defaults = presetDefaults(name, names);
      const own: Config = {};
      if (look?.color && look.color !== defaults.color) own.color = look.color;
      if (look?.icon && look.icon !== defaults.icon) own.icon = look.icon;
      if (Object.keys(own).length) presets[name] = own;
    }
    if (Object.keys(presets).length) c.presets = presets;
    else delete c.presets;
  }
  if (names && Array.isArray(c.presets_shown) && same(c.presets_shown, defaultShown(names))) delete c.presets_shown;
  return c;
}

/** A feature's settings without their defaults: another type as it is. */
export function minimalFeature(feature: Config, names?: string[]): Config {
  if (!feature || typeof feature !== "object") return feature;
  switch (feature.type) {
    case `custom:${PRESETS_TYPE}`:
      return minimalPresets(feature, names);
    case `custom:${STANDBY_TYPE}`: {
      const { show, ...rest } = feature;
      return show === undefined || show === STANDBY_SHOW ? rest : feature;
    }
    case `custom:${VOLUME_TYPE}`: {
      const c: Config = { ...feature };
      for (const [key, value] of Object.entries(VOLUME_RANGE)) if (c[key] === value) delete c[key];
      return c;
    }
    default:
      return feature;
  }
}
