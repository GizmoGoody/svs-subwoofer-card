// A color as the page paints it, for a picture (the driver's ring).
import { paintedColor, toCssColor } from "@gizmogoody/card-package";

/**
 * A color (one of Home Assistant's theme colors, or any CSS color) as
 * #rrggbb, read where it is used; undefined while the browser cannot tell
 * (the element is not on the page, or the theme is not applied yet).
 */
export function resolveColor(el: Element, color: string): string | undefined {
  let value = toCssColor(color) ?? "";
  for (let i = 0; i < 4; i++) {
    const named = value.match(/^var\((--[\w-]+)(?:,\s*(.+))?\)$/);
    if (!named) break;
    value = getComputedStyle(el).getPropertyValue(named[1]).trim() || named[2] || "";
  }
  return value ? paintedColor(value)?.hex : undefined;
}
