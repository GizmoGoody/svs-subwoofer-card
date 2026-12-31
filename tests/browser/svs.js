/**
 * The SVS Subwoofer card's own part of the test pages: its devices, as the
 * SVS Subwoofer integration makes them (Subwoofer Left and Subwoofer Right,
 * each with its volume, preset, standby mode, connection sensor and
 * buttons, and the group Subwoofer Both, with a volume, preset and standby
 * mode of its own), and the helpers its pages share. The stand-ins for Home
 * Assistant and the checks come from the GizmoGoody card package; a page
 * loads them first.
 */

// The integration's options: preset slots named on the subwoofer, plus
// Default (slot 4) and Manual; standby modes as the integration names them
const PRESETS = ["LOW", "MEDIUM", "HIGH", "Default", "Manual"];
const STANDBY = ["Auto ON", "Trigger", "ON"];
const VOLUME = { min: -60, max: 0, step: 1, mode: "slider", unit_of_measurement: "dB" };

/** A subwoofer's or group's entities: [entity_id, translation_key, state, attributes]. */
function subwoofer(id, { volume, preset, standby, connected }) {
  const list = [
    [`number.${id}_volume`, "volume", volume, VOLUME],
    [`select.${id}_preset`, "preset", preset, { options: PRESETS }],
    [`select.${id}_standby_mode`, "standby_mode", standby, { options: STANDBY }],
  ];
  if (connected !== undefined) {
    list.push(
      [`binary_sensor.${id}_connected`, "connected", connected, { device_class: "connectivity" }],
      [`button.${id}_reconnect`, "reconnect", "unknown"],
      [`button.${id}_disconnect`, "disconnect", "unknown"],
    );
  }
  return list;
}

// Listed out of alphabetical order, so that lists show they sort
const DEVICES = {
  dev_right: {
    name: "Subwoofer Right", platform: "svs_subwoofer", identifiers: [["svs_subwoofer", "54:B7:E5:82:D1:E3"]],
    entities: subwoofer("subwoofer_right", { volume: "-12", preset: "MEDIUM", standby: "Auto ON", connected: "on" }),
  },
  dev_both: {
    name: "Subwoofer Both", platform: "svs_subwoofer", model: "Subwoofer group", identifiers: [["svs_subwoofer", "group_01JBOTH"]],
    entities: subwoofer("subwoofer_both", { volume: "-12", preset: "MEDIUM", standby: "Auto ON" }),
  },
  dev_left: {
    name: "Subwoofer Left", platform: "svs_subwoofer", identifiers: [["svs_subwoofer", "54:B7:E5:82:D1:E2"]],
    entities: subwoofer("subwoofer_left", { volume: "-12", preset: "MEDIUM", standby: "Auto ON", connected: "on" }),
  },
  // An entity of another integration, of the same kind
  dev_kitchen: { name: "Kitchen", platform: "sonos", entities: [["number.kitchen_volume", "volume", "-20", VOLUME]] },
};

window.LEFT = "number.subwoofer_left_volume";
window.RIGHT = "number.subwoofer_right_volume";
window.BOTH = "number.subwoofer_both_volume";

/**
 * Home Assistant's hass object, with changes: { entity_id: state } or
 * { entity_id: { state, attributes } }. calls lists the actions performed.
 */
window.makeHass = (changes = {}) => makeHassFrom(DEVICES, changes);

// The card's elements
window.CARD = "svs-subwoofer-card";
window.PART = "svs-subwoofer-tile";

/** The card as deployed: the group above its two subwoofers. */
window.panelConfig = (config = {}) => ({
  type: `custom:${CARD}`, entity: BOTH, name: "Both", state_content: ["state", "preset"],
  features: [{ type: "custom:svs-subwoofer-presets" }, { type: "custom:svs-subwoofer-volume" }],
  members: [
    { entity: LEFT, state_content: ["state", "preset", "standby_mode"], features: [{ type: "custom:svs-subwoofer-volume" }], features_position: "inline" },
    { entity: RIGHT, state_content: ["state", "preset", "standby_mode"], features: [{ type: "custom:svs-subwoofer-volume" }], features_position: "inline" },
  ],
  ...config,
});

/**
 * The view a card was left in, in this browser (see CardMemory): the
 * checks see every feature unless they ask for another view; view: null
 * leaves the browser's memory as it is.
 */
window.leaveIn = (entity, view) => {
  if (view !== null) localStorage.setItem(`${CARD}:${entity}`, JSON.stringify({ view }));
};

/** Add the card to the page (the Both group unless the config names another entity), expanded unless view says otherwise. */
window.addCard = (title, config, { hass, view = "expanded", ...size } = {}) => {
  leaveIn(config.entity ?? BOTH, view);
  return placeCard(title, { entity: BOTH, ...config }, hass ?? makeHass(), size);
};

/** Add a card with member subwoofers to the page, expanded unless view says otherwise. */
window.addPanel = (title, config, { hass, view = "expanded", ...size } = {}) => {
  const c = panelConfig(config);
  leaveIn(c.entity, view);
  return placeCard(title, c, hass ?? makeHass(), size);
};

/** Add one feature on its own (as in a plain tile card) to the page. */
window.addFeature = (config, { hass, entityId = BOTH } = {}) => {
  const element = document.createElement(config.type.replace("custom:", ""));
  element.setConfig(config);
  element.hass = hass ?? makeHass();
  element.context = { entity_id: entityId };
  const cell = document.createElement("div");
  cell.style.cssText = "width:420px;margin:8px 0;--feature-height:42px;--feature-color:var(--primary-color)";
  cell.append(element);
  document.getElementById("cards").append(cell);
  return element;
};

/**
 * Add an editor to the page, with hass, and collect the configurations it
 * sends. opened is what it would save: as opened, until it sends a change.
 */
window.addEditor = (tag, config, { hass } = {}) => {
  const editor = document.createElement(tag);
  editor.sent = [];
  editor.opened = config;
  editor.addEventListener("config-changed", (ev) => editor.sent.push(ev.detail.config));
  editor.hass = hass ?? makeHass();
  editor.setConfig(config);
  const cell = document.createElement("div");
  cell.style.cssText = "width:520px;margin:8px 0";
  cell.append(editor);
  document.getElementById("cards").append(cell);
  return editor;
};

// After an action: the card's elements draw a moment later (Lit renders in a
// microtask, as Home Assistant's own elements do)
window.settle = () => wait(0);

// Parts of a card, found by tag, role and label
window.tilesOf = (card) => deep(card, "hui-tile-card");
window.driverOf = (card) => deep(tileOf(card) ?? card, "ha-tile-icon")[0]?.shadowRoot?.querySelector("img");
window.bluetoothBadgeOf = (card) => deep(card, '[role="img"][aria-label]').find((el) => /connected/i.test(el.getAttribute("aria-label")));
window.standbyBadgeOf = (card) => deep(card, "[title]").find((el) => /^Standby mode/.test(el.title));
window.featureOf = (card, tag) => deep(card, tag)[0];
window.buttonsOf = (feature) => [...feature.shadowRoot.querySelectorAll("button")];
window.sliderOf = (feature) => feature.shadowRoot.querySelector('[role="slider"]');
window.secondaryOf = (card) => textOf(deep(tileOf(card), "ha-tile-info")[0]?.lastElementChild);

/** The ring color drawn in the driver picture (its outer circle's stroke). */
window.ringOf = (card) => {
  const src = decodeURIComponent(driverOf(card)?.getAttribute("src") ?? "");
  return src.match(/r="15\.5"[^>]*stroke="([^"]+)"/)?.[1];
};

/** A drag on the slider, as pointer events at fractions of its width. */
window.drag = (slider, fractions, { cancel = false } = {}) => {
  const rect = slider.getBoundingClientRect();
  const at = (f) => ({ clientX: rect.left + f * rect.width, clientY: rect.top + rect.height / 2, pointerId: 1, bubbles: true, composed: true });
  const [first, ...rest] = fractions;
  slider.setPointerCapture = () => {};
  slider.dispatchEvent(new PointerEvent("pointerdown", at(first)));
  for (const f of rest) slider.dispatchEvent(new PointerEvent("pointermove", at(f)));
  if (cancel) slider.dispatchEvent(new PointerEvent("pointercancel", { pointerId: 1, bubbles: true }));
  else slider.dispatchEvent(new PointerEvent("pointerup", at(fractions.at(-1))));
};
