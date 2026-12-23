import { PRESETS_TYPE, STANDBY_TYPE, VOLUME_TYPE } from "../const";
import type { SvsFeature } from "./base";
import { SvsPresetsEditor, SvsStandbyEditor, SvsVolumeEditor } from "./editors";
import { SvsPresets } from "./presets";
import { SvsStandby } from "./standby";
import { SvsVolume } from "./volume";

export { SvsPresets, SvsPresetsEditor, SvsStandby, SvsStandbyEditor, SvsVolume, SvsVolumeEditor };

// The features, in the order Home Assistant's feature picker lists them: [tag, element, name, has settings]
export const FEATURES: [string, typeof SvsFeature, string, boolean][] = [
  [PRESETS_TYPE, SvsPresets, "SVS subwoofer presets", true],
  [VOLUME_TYPE, SvsVolume, "SVS subwoofer volume", true],
  [STANDBY_TYPE, SvsStandby, "SVS subwoofer standby mode", true],
];
export const FEATURE_TAGS = FEATURES.map(([tag]) => tag);
