// The Subwoofer field above the tile card's options, as the Prusa Connect
// card's Printer: Home Assistant's device picker, offering the SVS
// subwoofers (and for the main subwoofer, the groups). The card still
// saves an entity: the chosen device's volume.
import { html, type TemplateResult } from "lit";
import { DOMAIN } from "../const";
import type { Config, HomeAssistant } from "@gizmogoody/card-package";
import { svsVolumes } from "../subwoofer/device";

/** The field: every SVS device with a volume, or only single subwoofers (a group has no connection sensor of its own). */
export function pickerSchema(singles: boolean, helper?: string): Config[] {
  const entity = singles
    ? { integration: DOMAIN, domain: "binary_sensor", device_class: "connectivity" }
    : { integration: DOMAIN, domain: "number" };
  return [{ name: "device", label: "Subwoofer", required: true, ...(helper ? { helper } : {}), selector: { device: { integration: DOMAIN, entity: [entity] } } }];
}

/** A device's volume entity. */
export const volumeOf = (hass: HomeAssistant | undefined, device?: string): string | undefined =>
  (device ? svsVolumes(hass).find((id) => hass?.entities?.[id]?.device_id === device) : undefined);

const label = (s: Config) => s.label;
const helper = (s: Config) => s.helper;

/** The field, for the subwoofer of an entity; picking a device hands over its volume entity (the caller compares it with the entity as it is then). */
export function subwooferPicker(hass: HomeAssistant | undefined, entity: string | undefined, singles: boolean, help: string | undefined,
  picked: (entity: string) => void): TemplateResult {
  return html`<ha-form class="subwoofer" .hass=${hass} .schema=${pickerSchema(singles, help)}
    .data=${{ device: entity ? hass?.entities?.[entity]?.device_id : undefined }} .computeLabel=${label} .computeHelper=${helper}
    @value-changed=${(ev: CustomEvent) => {
      ev.stopPropagation();
      const volume = volumeOf(hass, ev.detail.value?.device);
      if (volume) picked(volume);
    }}></ha-form>`;
}
