// The subwoofer's presets: which are shown, and how each looks.
import { NOT_PRESETS } from "../const";
import type { Config, HassEntity } from "@gizmogoody/card-package";

// "Default" is the subwoofer's factory settings (SVS's fourth preset slot):
// not shown unless chosen
export const FACTORY_PRESET = "Default";

/** The subwoofer's presets, in its own slot order, without Manual and Mixed. */
export const presetNames = (stateObj?: HassEntity): string[] =>
  ((stateObj?.attributes.options ?? []) as string[]).filter((n) => !NOT_PRESETS.includes(n));

/** The presets shown by default: all but Default. */
export const defaultShown = (names: string[]): string[] => names.filter((n) => n !== FACTORY_PRESET);

/** The presets shown: those chosen, in the order chosen, or the defaults. */
export function shownPresets(config: Config | undefined, names: string[]): string[] {
  return Array.isArray(config?.presets_shown) ? config!.presets_shown.filter((n: string) => names.includes(n)) : defaultShown(names);
}

export interface PresetLook {
  color?: string;
  icon?: string;
}

/**
 * The usual preset names start in green, yellow and red, with volume icons;
 * others in the feature color, with their slot's number (names: the
 * subwoofer's presets, in slot order). Default, the factory settings, has
 * the restore icon.
 */
export function presetDefaults(name: string, names: string[] = []): PresetLook {
  const n = name.toLowerCase();
  if (n.includes("low")) return { color: "green", icon: "mdi:volume-low" };
  if (n.includes("med")) return { color: "yellow", icon: "mdi:volume-medium" };
  if (n.includes("high")) return { color: "red", icon: "mdi:volume-high" };
  if (name === FACTORY_PRESET) return { icon: "mdi:restore" };
  const slot = defaultShown(names).indexOf(name) + 1;
  return slot > 0 && slot < 10 ? { icon: `mdi:numeric-${slot}-circle-outline` } : {};
}

/** A preset's color and icon: its own from the feature's settings, else its defaults. */
export const presetLook = (config: Config | undefined, name: string, names: string[] = []): PresetLook =>
  ({ ...presetDefaults(name, names), ...(config?.presets?.[name] ?? {}) });

// The presets' styles: their values, and before version 2.2.0
export const PRESET_STYLES: [string, string][] = [["buttons", "Buttons"], ["cycle", "Cycle button"]];
const OLD_STYLES: Record<string, string> = { presets_buttons: "buttons", presets_cycle: "cycle" };

/** The presets' style: Buttons unless Cycle button is chosen; read as saved before version 2.2.0 too (TEMPORARY, see card/convert.ts). */
export const presetStyleOf = (config?: Config): string => (OLD_STYLES[config?.style] ?? config?.style) === "cycle" ? "cycle" : "buttons";

/**
 * TEMPORARY (see card/convert.ts): the presets' settings with the style's
 * value now (Buttons, the default, left out), the same object when it is.
 */
export function convertPresetStyle(config: Config): Config {
  if (!(config && typeof config.style === "string" && config.style in OLD_STYLES)) return config;
  const { style, ...rest } = config;
  return OLD_STYLES[style] === "cycle" ? { ...rest, style: "cycle" } : rest;
}
