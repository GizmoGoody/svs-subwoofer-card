// The features' settings, described once: their values and defaults. Each
// feature checks its settings with them, and they are left out at their
// defaults wherever they are saved: by each feature's own settings, and by
// the card's editor for the features on its subwoofers. Pure, so the unit
// tests can check them.
import { checkGroup, isGroup, minimalFeatures, same, showOption, withDefaults, type Config, type OptionGroup } from "@gizmogoody/card-package";
import { PRESETS_TYPE, STANDBY_TYPE, VOLUME_TYPE } from "../const";
import { convertPresetStyle, defaultShown, PRESET_STYLES, presetDefaults } from "../subwoofer/presets";

/** What the standby keys show unless chosen: their names. */
export const STANDBY_SHOW = "names";

// Each feature's settings, by its type
const PRESETS: OptionGroup = {
  style: { choices: PRESET_STYLES, default: "buttons" },
  // The preset keys show their icons; the cycle button, its icon and the active preset's name
  show: showOption((c: Config) => (c.style === "cycle" ? "both" : "icons")),
  presets: {},
  presets_shown: {},
};
const STANDBY: OptionGroup = { show: showOption(STANDBY_SHOW) };
// The volume slider's range unless chosen: the whole -60 to 0 dB
const VOLUME: OptionGroup = { min: { type: "number", default: -60 }, max: { type: "number", default: 0 }, volume_thresholds: {} };
export const SETTINGS: Record<string, OptionGroup> = {
  [`custom:${PRESETS_TYPE}`]: PRESETS,
  [`custom:${STANDBY_TYPE}`]: STANDBY,
  [`custom:${VOLUME_TYPE}`]: VOLUME,
};

/** A feature's settings with their defaults filled in. */
export const settingsOf = (feature: Config | undefined): Config => withDefaults(feature ?? {}, SETTINGS[feature?.type] ?? {});

/** What the preset keys show: as chosen, else their default. */
export const presetsShowOf = (config?: Config): string => settingsOf({ ...convertPresetStyle(config ?? {}), type: `custom:${PRESETS_TYPE}` }).show;

/** Check a feature's settings; a wrong one throws, naming what it can be. path is where the feature is (such as features[1]). */
export function checkFeature(feature: Config, path = ""): void {
  const group = isGroup(feature) ? SETTINGS[feature.type] : undefined;
  if (!group) return;
  checkGroup(convertPresetStyle(feature), group, path, ["type", "views"]);
  // The compact view's switch (on the main subwoofer's features)
  checkGroup(feature.views, { compact: { type: "boolean" } }, `${path ? `${path}.` : ""}views`);
}

/**
 * The presets' looks without those at their defaults. names, the
 * subwoofer's presets in slot order, when known: then the presets shown and
 * the slot icons are compared too.
 */
function minimalPresets(config: Config, names?: string[]): Config {
  const c: Config = { ...config };
  if (isGroup(c.presets)) {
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
  if (!isGroup(feature)) return feature;
  const [kept] = minimalFeatures([feature], SETTINGS) as Config[];
  return feature.type === `custom:${PRESETS_TYPE}` ? minimalPresets(kept, names) : kept;
}
