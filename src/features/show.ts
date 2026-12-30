// What a feature's keys show: their icons, their names, or both, named as
// on the Prusa Connect card.
import type { Config } from "@gizmogoody/card-package";

export const SHOWS: [string, string][] = [
  ["icons", "Icons"],
  ["names", "Names"],
  ["both", "Icons and names"],
];

/** What the keys show: as chosen, else the feature's default. */
export const showOf = (config: Config | undefined, fallback: string): string =>
  SHOWS.some(([value]) => value === config?.show) ? config!.show : fallback;

export const SHOW_HELP: Record<string, string> = {
  icons: "Icons: each key shows its icon.",
  names: "Names: each key shows its name.",
  both: "Icons and names: each key shows its icon and its name.",
};

/** What a key shows: its icon unless Names is chosen, its name unless Icons is chosen; a key without an icon shows its name. */
export function faceOf(show: string, icon?: string): { icon: boolean; name: boolean } {
  const hasIcon = !!icon && show !== "names";
  return { icon: hasIcon, name: show !== "icons" || !hasIcon };
}
