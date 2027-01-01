/**
 * Runs in Home Assistant's own page, with its real frontend components: the
 * SVS Subwoofer card, its editor and features,
 * against the fake subwoofers. Each test acts the way the editor's form does
 * (the same events), and plays Home Assistant's part of handing every saved
 * configuration back to the editor, as the dashboard editor does.
 */
(() => {
  // The gallery's cards that look different from the last release on
  // purpose: each card's name, and the part of the work that changed it
  window.svsExpectedDifferences = {};
  // v3.1.0 had Home Assistant's own columns with the first feature beside
  // the name; the card package's are even, as on every GizmoGoody card
  const EVEN = "the card package's even columns: the same gap in every row, without Home Assistant's line between two features";
  for (const look of ["none · match", "black_ash · match", "black_ash · console", "black_oak · flat",
    "gloss_black · match", "gloss_white · console", "fabric · match", "grille · console"]) {
    window.svsExpectedDifferences[`${look}   -15 dB · MEDIUM · On`] = EVEN;
  }
  for (const name of ["black_oak · console · no thresholds, no ring   -15 dB", "Panel   -15 dB", "Both   -15 dB · MEDIUM"]) window.svsExpectedDifferences[name] = EVEN;
  // The card, and its part and editor part that show one subwoofer
  const GROUP_CARD = "svs-subwoofer-card";
  const PART = "svs-subwoofer-tile";
  // The card expanded at load, and always expanded (no interaction changes the view)
  const EXPANDED = { views: { card_load: "expanded" } };
  const CYCLE = "cycle";
  const ALWAYS_SHOWN = { tap_action: { action: "more-info" }, double_tap_action: { action: "none" }, ...EXPANDED };

  // Every card here shows every feature and its member subwoofers when it
  // loads, unless the test names its views: so the gallery's cards look as
  // on the last release (which reads views.card_load the same way), and the
  // tests can reach the features
  const Card = customElements.get(GROUP_CARD);
  if (Card && !Card.prototype.__svsExpanded) {
    const setConfig = Card.prototype.setConfig;
    Card.prototype.setConfig = function (config) {
      return setConfig.call(this, config && !config.views ? { ...config, ...EXPANDED } : config);
    };
    Card.prototype.__svsExpanded = true;
  }

  // The first feature beside the name, as the last release (v3.1.0) always
  // had it, where the card has the option: so the gallery shows both the same way
  const TITLE_ROW = (() => {
    try {
      document.createElement(GROUP_CARD).setConfig({ entity: "number.a", features_options: { title_row: true } });
      return { title_row: true };
    } catch (err) {
      return {};
    }
  })();

  const hass = () => document.querySelector("home-assistant").hass;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function until(check, what, ms = 10000) {
    const end = Date.now() + ms;
    let last;
    while (Date.now() < end) {
      try {
        const value = await check();
        if (value) return value;
      } catch (err) {
        last = err;
      }
      await sleep(50);
    }
    throw new Error(`Timed out waiting for ${what}${last ? ` (${last})` : ""}`);
  }
  // The same values: an object's keys in any order (the saved YAML keeps no order that matters), an array's in its own
  const sorted = (value) => (Array.isArray(value) ? value.map(sorted)
    : value && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, sorted(value[key])])) : value);
  const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
  function expectEqual(actual, expected, what) {
    if (!same(actual, expected)) throw new Error(`${what}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }

  function stage() {
    let el = document.getElementById("svs-stage");
    if (!el) {
      el = document.createElement("div");
      el.id = "svs-stage";
      Object.assign(el.style, {
        position: "absolute", left: "0", top: "0", width: "460px", padding: "16px", zIndex: "10000",
        display: "grid", gap: "12px", boxSizing: "border-box",
        background: "var(--primary-background-color)", color: "var(--primary-text-color)",
      });
      document.body.append(el);
    }
    return el;
  }

  // The dashboard's lovelace object, which the dashboard gives every editor
  function findDeep(root, selector, depth = 8) {
    const found = root.querySelector?.(selector);
    if (found || depth === 0) return found;
    for (const el of root.querySelectorAll?.("*") ?? []) {
      const hit = el.shadowRoot && findDeep(el.shadowRoot, selector, depth - 1);
      if (hit) return hit;
    }
    return null;
  }
  const lovelace = () => findDeep(document, "hui-root")?.lovelace;

  // An editor as the dashboard hosts it: hass and lovelace set, and every
  // saved configuration handed back to it (kept here for the test to check)
  function hosted(type, extra = {}) {
    const el = document.createElement(type);
    Object.assign(el, extra);
    el.hass = hass();
    if (lovelace()) el.lovelace = lovelace();
    const saved = [];
    el.addEventListener("config-changed", (ev) => {
      saved.push(ev.detail.config);
      el.setConfig(ev.detail.config);
    });
    stage().append(el);
    return { el, saved };
  }

  // The tile card's editors in the card's editor, once they have rendered:
  // the main subwoofer's sits directly in the editor, and the member's in its tab
  const isTileEditor = (e) => e.localName.endsWith("tile-card-editor") && e.shadowRoot?.querySelector("ha-form");
  const mainTileEditorIn = (el) => until(() => [...(el.shadowRoot?.children ?? [])].find(isTileEditor), "the main subwoofer's tile card editor");
  const memberTileEditorIn = (el) => until(() => [...(el.shadowRoot?.querySelector("#body")?.querySelectorAll("*") ?? [])].find(isTileEditor),
    "the member's tile card editor");
  const mainForm = (tileEditor) => tileEditor.shadowRoot.querySelector("ha-form");
  const setFormValue = (form, changes) => form.dispatchEvent(new CustomEvent("value-changed", { detail: { value: { ...form.data, ...changes } } }));
  const featuresEditor = (tileEditor) => tileEditor.shadowRoot.querySelector("hui-card-features-editor");
  const setFeatures = (tileEditor, features) => featuresEditor(tileEditor).dispatchEvent(
    new CustomEvent("features-changed", { detail: { features } }));

  const entities = () => Object.values(hass().entities).filter((e) => e.platform === "svs_subwoofer");
  // A subwoofer group is a device of its own, with identifier group_<entry id>
  const onGroup = (e) => (hass().devices[e.device_id]?.identifiers ?? [])
    .some(([domain, id]) => domain === "svs_subwoofer" && String(id).startsWith("group_"));
  const volumes = () => entities().filter((e) => e.translation_key === "volume");
  const subVolumes = () => volumes().filter((e) => !onGroup(e)).map((e) => e.entity_id).sort();
  const groupVolume = () => volumes().find(onGroup)?.entity_id;

  // The entity with this translation key on the same device as an entity
  const onDevice = (volume, key) => {
    const device = hass().entities[volume]?.device_id;
    return entities().find((e) => e.device_id === device && e.translation_key === key)?.entity_id;
  };

  // All text in a shadow tree, through every inner shadow tree
  const deepText = (root) => [...root.querySelectorAll("*")]
    .map((el) => (el.shadowRoot ? deepText(el.shadowRoot) : el.children.length ? "" : el.textContent))
    .join(" ").replace(/\s+/g, " ");

  // The card's parts, found by tag, role, label and text (never by its
  // private fields or classes)
  const deepAll = (root, selector, found = []) => {
    for (const el of root.querySelectorAll("*")) {
      if (el.matches(selector)) found.push(el);
      if (el.shadowRoot) deepAll(el.shadowRoot, selector, found);
    }
    return found;
  };
  const tileOf = (card) => deepAll(card.shadowRoot, "hui-tile-card")[0];
  const headerOf = (panel) => deepAll(panel.shadowRoot, PART)[0];
  const membersOf = (panel) => deepAll(panel.shadowRoot, PART).slice(1);
  // The part that draws a single subwoofer's card (before the rewrite, the card itself)
  const partOf = (card) => headerOf(card) ?? card;
  const membersShown = (panel) => membersOf(panel).some((c) => c.getBoundingClientRect().height > 0);
  // The finish a card or panel draws itself: its own canvas, shown
  const ownCanvas = (el) => [...el.shadowRoot.querySelectorAll("canvas")].find((c) => getComputedStyle(c).display !== "none");
  const bluetoothBadge = (card) => [...partOf(card).shadowRoot.querySelectorAll('[role="img"][aria-label]')]
    .find((b) => /connected/i.test(b.getAttribute("aria-label")) && getComputedStyle(b).display !== "none");
  const standbyBadge = (card) => [...card.shadowRoot.querySelectorAll("[title]")].find((b) => /^Standby mode/.test(b.title));
  const sliderOf = (feature) => feature.shadowRoot.querySelector('[role="slider"]');
  // The value callout: the text in dB beside the slider (not inside it)
  const calloutOf = (feature) => [...feature.shadowRoot.querySelectorAll("*")]
    .find((el) => !el.children.length && / dB$/.test(el.textContent) && !sliderOf(feature)?.contains(el));
  const visible = (el) => !!el && Number(getComputedStyle(el).opacity) > 0.5 && getComputedStyle(el).display !== "none";
  // What clips between an element and the card or panel around it
  const clippedBetween = (el, host) => {
    const found = [];
    for (let n = el.parentNode ?? el.host; n && n !== host; n = n.parentNode ?? n.host) {
      if (n.nodeType === 1 && getComputedStyle(n).overflow !== "visible") found.push(n.localName);
    }
    return found;
  };
  // A card's name as it shows: the first line of its tile card
  const shownName = (card) => deepAll(card.shadowRoot ?? card, "ha-tile-info")[0]?.textContent.trim().split("\n")[0].trim();
  // A real mouse click (count 2: a double click) on an element, as on a dashboard
  const realClick = (el, count = 1) => new Promise((resolve) => {
    const r = el.getBoundingClientRect();
    const id = Math.random().toString(36).slice(2);
    (window.__svsClicks ??= {})[id] = resolve;
    window.__svsClickDone ??= (done) => { window.__svsClicks[done]?.(); delete window.__svsClicks[done]; };
    window.svsRealClick(JSON.stringify({ id, x: r.left + r.width / 2, y: r.top + r.height / 2, count }));
  });

  // The states with the group's two subwoofers disagreeing: different
  // volumes, presets and standby modes, so the group reports unknown
  const mixedStates = () => {
    const states = { ...hass().states };
    const set = (id, state) => { if (id) states[id] = { ...states[id], state }; };
    const [first, second] = subVolumes();
    const group = groupVolume();
    set(group, "unknown");
    set(onDevice(group, "preset"), "unknown");
    set(onDevice(group, "standby_mode"), "unknown");
    set(first, "-20");
    set(second, "-12");
    set(onDevice(first, "preset"), "LOW");
    set(onDevice(second, "preset"), "HIGH");
    set(onDevice(first, "standby_mode"), "Auto ON");
    set(onDevice(second, "standby_mode"), "ON");
    for (const id of [first, second]) set(onDevice(id, "connected"), "on");
    return states;
  };

  // The card as deployed on the user's dashboard (the regression
  // baseline), for the given group and subwoofer volumes
  const deployedPanel = (group, left, right) => {
    const member = (entity, name) => ({
      entity, ...(name ? { name } : {}), state_content: ["state", "preset"], vertical: false,
      features: [
        {
          type: "custom:svs-subwoofer-presets", style: "presets_cycle",
          presets: { HIGH: { color: "red", icon: "mdi:volume-high" }, MEDIUM: { color: "yellow", icon: "mdi:volume-medium" }, LOW: { color: "green", icon: "mdi:volume-low" } },
          presets_shown: ["LOW", "MEDIUM", "HIGH"],
        },
        { type: "custom:svs-subwoofer-volume", min: -30, volume_thresholds: [{ below: -19.9999, color: "green" }, { below: -10, color: "yellow" }, { color: "red" }] },
        { type: "custom:svs-subwoofer-standby" },
      ],
      features_position: "inline",
    });
    return {
      type: `custom:${GROUP_CARD}`, entity: group, name: "Both", state_content: ["state", "preset"], vertical: false,
      features: [
        {
          type: "custom:svs-subwoofer-presets",
          presets: { LOW: { color: "green", icon: "mdi:volume-low" }, MEDIUM: { color: "yellow", icon: "mdi:volume-medium" }, HIGH: { color: "red", icon: "mdi:volume-high" } },
          presets_shown: ["LOW", "MEDIUM", "HIGH"],
        },
        { type: "custom:svs-subwoofer-volume", min: -30, volume_thresholds: [{ below: -19.999, color: "green" }, { below: -10, color: "yellow" }, { color: "red" }] },
      ],
      features_position: "inline", style: { finish: "fabric", pattern: 47618 }, vibration: true, badges: { connection: true, standby: true },
      driver_ring: true, features_options: { style: "console", ...TITLE_ROW },
      members: [member(left, "Left"), member(right)], views: { card_load: "collapsed" },
    };
  };

  window.svsUiTests = async () => {
    const results = [];
    // Page errors (an element that throws while drawing) are recorded with
    // the test they happen in, and fail it
    let errors = [];
    const onError = (ev) => errors.push(String(ev.error?.stack ?? ev.error ?? ev.message ?? ev.reason?.stack ?? ev.reason));
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onError);
    // Errors Home Assistant's own editors raise when hosted outside the
    // dashboard's edit dialog (found by the control test): not ours
    let baseline = new Set();
    const firstLine = (e) => e.split("\n")[0];
    async function test(name, fn, { control = false } = {}) {
      errors = [];
      try {
        await fn();
        await sleep(200);
        if (control) {
          baseline = new Set(errors.map(firstLine));
          results.push({ name, ok: true, detail: errors.length ? `baseline errors: ${[...baseline].join("; ")}` : "" });
          stage().replaceChildren();
          return;
        }
        const ours = errors.filter((e) => !baseline.has(firstLine(e)));
        if (ours.length) throw new Error(`page errors:\n${ours.join("\n---\n")}`);
        results.push({ name, ok: true });
      } catch (err) {
        results.push({ name, ok: false, detail: String(err?.stack ?? err) });
      }
      stage().replaceChildren();
    }
    const [first, second] = subVolumes();

    // A control: Home Assistant's own tile card editor, hosted the same way.
    // If this one has page errors, the harness is missing something.
    await test("control: Home Assistant's tile card editor, hosted the same way", async () => {
      if (!lovelace()) throw new Error("no lovelace object found on the dashboard");
      const helpers = await window.loadCardHelpers();
      helpers.createCardElement({ type: "tile", entity: first });
      await customElements.whenDefined("hui-tile-card");
      const { el } = hosted((await customElements.get("hui-tile-card").getConfigElement()).tagName.toLowerCase());
      el.setConfig({ type: "tile", entity: first, state_content: ["state"] });
      await until(() => el.shadowRoot?.querySelector("ha-form"), "the tile card editor");
      await sleep(500);
    }, { control: true });

    await test("card shows the driver and the Bluetooth badge", async () => {
      const card = document.createElement("svs-subwoofer-card");
      card.setConfig({ type: "custom:svs-subwoofer-card", entity: first, features: [{ type: "custom:svs-subwoofer-volume" }] });
      card.hass = hass();
      stage().append(card);
      await until(() => tileOf(card)?.shadowRoot?.querySelector("ha-tile-icon"), "the tile card");
      const img = await until(() => tileOf(card).shadowRoot.querySelector("ha-tile-icon")
        .shadowRoot?.querySelector("img"), "the driver picture");
      if (!img.src.startsWith("data:image/svg")) throw new Error(`the icon is not the driver: ${img.src.slice(0, 40)}`);
      await until(() => bluetoothBadge(card), "the Bluetooth badge");
    });

    await test("size: features inline (the default) take the section's full width in every view; bottom and vertical keep the tile card's", async () => {
      for (const [name, extra, wide] of [["inline", {}, true], ["bottom", { features_position: "bottom" }, false], ["vertical", { vertical: true }, false]]) {
        for (const view of ["collapsed", "expanded"]) {
          try { localStorage.removeItem(`svs-subwoofer-card:${first}`); } catch (err) { /* no storage */ }
          const card = document.createElement("svs-subwoofer-card");
          card.setConfig({ type: "custom:svs-subwoofer-card", entity: first, features: [{ type: "custom:svs-subwoofer-volume" }], views: { card_load: view }, ...extra });
          card.hass = hass();
          stage().append(card);
          const tile = await until(() => tileOf(card)?.getGridOptions && tileOf(card), "the tile card");
          await tile.updateComplete;
          const grid = card.getGridOptions(), own = tile.getGridOptions();
          if (grid.rows !== "auto" || (wide ? grid.columns !== 12 || grid.min_columns !== 12 : grid.columns !== own.columns || grid.min_columns !== own.min_columns)) throw new Error(`${name}, ${view}: ${JSON.stringify(grid)} (the tile card's ${JSON.stringify(own)})`);
          card.remove();
        }
      }
      try { localStorage.removeItem(`svs-subwoofer-card:${first}`); } catch (err) { /* no storage */ }
    });

    await test("features' places: below the name in two columns, the last one wide or not; with Features in title row the first beside the name, 36 px high, also when collapsed, on a member subwoofer too", async () => {
      const features = ["presets", "volume", "standby"].map((name) => ({ type: `custom:svs-subwoofer-${name}` }));
      const forget = () => { for (const id of volumes()) try { localStorage.removeItem(`${GROUP_CARD}:${id.entity_id}`); } catch (err) { /* no storage */ } };
      const wrong = [];
      for (const [options, view] of [[{}, "expanded"], [{ last_full_width: false }, "expanded"], [{ title_row: true }, "expanded"], [{}, "collapsed"], [{ title_row: true }, "collapsed"]]) {
        forget();
        const card = document.createElement(GROUP_CARD);
        card.setConfig({ type: `custom:${GROUP_CARD}`, entity: first, features, style: { finish: "fabric" }, features_options: options, members: [{ entity: second ?? first, features }], views: { card_load: view } });
        card.hass = hass();
        card.layout = "grid"; // as in a dashboard's section
        stage().append(card);
        const parts = await until(() => { const all = deepAll(card.shadowRoot, PART); return all.length === 2 && all.every((p) => tileOf(p)?.shadowRoot) && all; }, "the card and its member subwoofer");
        const shown = (part) => deepAll(part.shadowRoot, "hui-card-feature").map((el) => el.getBoundingClientRect()).filter((r) => r.height);
        const count = view === "expanded" ? 3 : options.title_row ? 1 : 0;
        await until(() => shown(parts[0]).length === count, `${count} features (${JSON.stringify(options)}, ${view})`);
        await sleep(1000);
        for (const part of view === "expanded" ? parts : parts.slice(0, 1)) {
          const at = shown(part), title = deepAll(part.shadowRoot, "ha-tile-info")[0].getBoundingClientRect(), box = part.getBoundingClientRect();
          const beside = options.title_row ? at.shift() : undefined, [a, b, c] = at;
          const near = (x, y) => Math.abs(x - y) < 1;
          const ok = (!options.title_row || (beside.left >= title.right - 1 && Math.abs(beside.height - 36) < 1 && beside.left > box.left + box.width / 2 - 24))
            && at.every((r) => r.top >= title.bottom - 1)
            && (!a || (near(a.top, b.top) && near(a.width, b.width) && b.left > a.right))
            && (!c || (c.top > a.bottom - 1 && (options.last_full_width === false ? near(c.width, a.width) : c.width > box.width - 40)));
          if (!ok) wrong.push(`${JSON.stringify(options)}, ${view}, ${part === parts[0] ? "the card" : "the member subwoofer"}: ${[beside, ...at].filter(Boolean).map((r) => [r.left - box.left, r.top - box.top, r.width, r.height].map(Math.round).join(" ")).join(", ")}`);
        }
        card.remove();
      }
      forget();
      if (wrong.length) throw new Error(wrong.join("; "));
    });

    await test("deployed panel: Collapsed at load; a tap opens Compact, a double tap Expanded with the rows", async () => {
      const group = groupVolume();
      if (!group) throw new Error("no subwoofer group volume found");
      if (!second) throw new Error("two subwoofers are needed");
      const config = deployedPanel(group, first, second);
      try { localStorage.removeItem(`${GROUP_CARD}:${group}`); } catch (err) { /* no storage */ }
      const panel = document.createElement(GROUP_CARD);
      panel.setConfig(config);
      panel.hass = hass();
      stage().append(panel);
      const header = await until(() => headerOf(panel), "the header card");
      await until(() => tileOf(header)?.shadowRoot?.querySelector("ha-tile-icon"), "the header's tile card");
      await until(() => ownCanvas(panel), "the fabric finish across the panel");
      await until(() => membersOf(panel).length === 2, "the two rows");
      await sleep(300);
      if (membersShown(panel)) throw new Error("the rows show at load (When the card loads is Collapsed)");
      const tileRoot = tileOf(header).shadowRoot;
      const featureCount = () => deepAll(tileRoot, "hui-card-feature").filter((el) => el.getBoundingClientRect().height).length;
      await until(() => featureCount() === 1, "the first feature beside the title in Collapsed (Features in title row)");
      // A real click on the header card's name: Compact, which shows no feature yet (none is turned on for it)
      await realClick(tileRoot.querySelector("ha-tile-info"));
      await until(() => !featureCount(), "the compact view, without a feature turned on for it");
      if (membersShown(panel) || featureCount()) throw new Error("Compact shows the rows or features");
      // A real double click: Expanded, with every feature and the rows
      await realClick(tileRoot.querySelector("ha-tile-info"), 2);
      await until(() => membersShown(panel), "the rows to open after a double tap");
      // The header's badge shows the two subwoofers together
      const badge = await until(() => bluetoothBadge(header), "the header's Bluetooth badge");
      if (!/connected/i.test(badge.getAttribute("aria-label"))) throw new Error(`the badge says "${badge.getAttribute("aria-label")}"`);
      // Inline: the first feature sits in the right half of the first row, the next below
      const inline = await until(() => tileRoot.querySelector('hui-card-features[slot="features-inline"]'), "the inline first feature");
      const below = await until(() => tileRoot.querySelector('hui-card-features[slot="features"]'), "the features below");
      const box = header.getBoundingClientRect(), a = inline.getBoundingClientRect(), b = below.getBoundingClientRect();
      if (a.left < box.left + box.width / 2 - 24) throw new Error(`the first feature starts at ${Math.round(a.left - box.left)} of ${Math.round(box.width)} px`);
      if (b.top < a.bottom) throw new Error("the second feature is not below the first row");
      const rows = membersOf(panel);
      for (const row of rows) {
        await until(() => tileOf(row)?.shadowRoot?.querySelector("ha-tile-icon"), "a row's tile card");
      }
      try { localStorage.removeItem(`${GROUP_CARD}:${group}`); } catch (err) { /* no storage */ }
    });

    // What the "states" context gives an element (as Home Assistant's parts
    // that read it, such as the state content and its picker, ask for it)
    const contextStates = (el) => new Promise((resolve) => {
      const ev = new Event("context-request", { bubbles: true, composed: true });
      Object.assign(ev, { context: "states", subscribe: false, callback: (states) => resolve(states) });
      el.dispatchEvent(ev);
      setTimeout(() => resolve(undefined), 3000);
    });

    await test("state content: every card shows its preset, and the panel's cards do not highlight on hover", async () => {
      const group = groupVolume();
      if (!group || !second) throw new Error("a group of two subwoofers is needed");
      const states = { ...hass().states };
      for (const id of [group, first, second]) states[onDevice(id, "preset")] = { ...states[onDevice(id, "preset")], state: "MEDIUM" };
      const panel = document.createElement(GROUP_CARD);
      panel.setConfig({ ...deployedPanel(group, first, second), ...ALWAYS_SHOWN });
      panel.hass = { ...hass(), states };
      stage().append(panel);
      const cards = await until(() => {
        const all = [headerOf(panel), ...membersOf(panel)];
        return all.length === 3 && all.every((c) => c && tileOf(c)?.shadowRoot) && all;
      }, "the three cards");
      for (const card of cards) {
        const tile = tileOf(card);
        const name = shownName(card);
        await until(() => /MEDIUM/.test(deepText(tile.shadowRoot)), `${name}: the preset in the state content`)
          .catch(() => { throw new Error(`${name}'s state content says: ${deepText(tile.shadowRoot)}`); });
        // Read where the ripple reads it: the tile card's container sets its own
        const container = await until(() => tile.shadowRoot.querySelector("ha-tile-container"), `${name}: the tile container`);
        const hover = getComputedStyle(container).getPropertyValue("--ha-ripple-hover-opacity").trim();
        if (hover !== "0") throw new Error(`${name} highlights on hover (--ha-ripple-hover-opacity: ${hover || "unset"})`);
      }
    });

    await test("old options: the editor saves them in their groups, and its section shows the integration's icon", async () => {
      const { el, saved } = hosted("svs-subwoofer-card-editor");
      el.setConfig({ type: "custom:svs-subwoofer-card", entity: first, finish: "fabric", pattern: 5, features_style: "flat", bluetooth: "off", standby_badge: true });
      await mainTileEditorIn(el);
      const last = saved.at(-1);
      expectEqual([last.style, last.features_options, last.badges], [{ finish: "fabric", pattern: 5 }, { style: "flat" }, { connection: false, standby: true }], "the groups saved");
      for (const name of ["finish", "pattern", "features_style", "bluetooth", "standby_badge"]) if (name in last) throw new Error(`${name} is still saved outside its group`);
      const icons = await until(() => { const all = deepAll(el.shadowRoot, "ha-domain-icon"); return all.length === 1 && all; }, "an icon on the card's section");
      for (const icon of icons) await until(() => { const img = icon.shadowRoot?.querySelector("img"); return img?.src.includes("svs_subwoofer") && img.naturalWidth > 0; }, "the integration's icon in color")
        .catch(() => { throw new Error(`the section's icon is not the integration's: ${customElements.get("ha-domain-icon") ? icon.shadowRoot?.innerHTML : "ha-domain-icon is not loaded"} (loaded: ${["hui-action-editor", "ha-selector-ui_action", "ha-navigation-picker", "ha-form-expandable"].filter((n) => customElements.get(n)).join(", ")})`); });
      stage().replaceChildren();
      const card = document.createElement("svs-subwoofer-card");
      card.setConfig({ type: "custom:svs-subwoofer-card", entity: first, finish: "fabric" });
      card.hass = hass();
      card.preview = true;
      stage().append(card);
      const alert = await until(() => card.shadowRoot.querySelector("ha-alert")?.shadowRoot && card.shadowRoot.querySelector("ha-alert"), "Home Assistant's alert, loaded");
      if (!/since version 2\.1\.0.*Reload the page.*select Save/.test(alert.textContent)) throw new Error(`the notice says: ${alert.textContent}`);
    });

    await test("state content picker: the editors' states context has the subwoofer attributes", async () => {
      // The fake subwoofers have no active preset; an unknown one is left out
      const withPreset = { ...hass(), states: { ...hass().states, [onDevice(first, "preset")]: { ...hass().states[onDevice(first, "preset")], state: "MEDIUM" } } };
      const { el } = hosted("svs-subwoofer-card-editor");
      el.hass = withPreset;
      el.setConfig({ type: "custom:svs-subwoofer-card", entity: first });
      const tile = await mainTileEditorIn(el);
      const states = await contextStates(mainForm(tile));
      const attributes = Object.keys(states?.[first]?.attributes ?? {});
      for (const name of ["preset", "standby_mode"]) {
        if (!attributes.includes(name)) throw new Error(`the card editor's states context has no ${name}: ${attributes.join(", ")}`);
      }
      stage().replaceChildren();
      const panel = hosted(`${GROUP_CARD}-editor`).el;
      panel.hass = withPreset;
      panel.setConfig({ type: `custom:${GROUP_CARD}`, entity: groupVolume() ?? first, members: [{ entity: first }] });
      const row = await memberTileEditorIn(panel);
      const rowAttributes = Object.keys((await contextStates(mainForm(row)))?.[first]?.attributes ?? {});
      if (!rowAttributes.includes("preset")) throw new Error(`the row editor's states context has no preset: ${rowAttributes.join(", ")}`);
    });

    await test("card editor: a removed state content stays removed", async () => {
      const { el, saved } = hosted("svs-subwoofer-card-editor");
      el.setConfig({ type: "custom:svs-subwoofer-card", entity: first, state_content: ["state", "preset", "standby_mode"] });
      const tile = await mainTileEditorIn(el);
      setFormValue(mainForm(tile), { state_content: ["state", "preset"] });
      await until(() => same(mainForm(tile).data?.state_content, ["state", "preset"]), "the form to show two state contents");
      expectEqual(saved.at(-1).state_content, ["state", "preset"], "saved state content");
    });

    await test("card editor: the features inline by default, and bottom kept when chosen", async () => {
      const { el, saved } = hosted("svs-subwoofer-card-editor");
      el.setConfig({ type: "custom:svs-subwoofer-card", entity: first, features: [{ type: "custom:svs-subwoofer-volume" }] });
      const tile = await mainTileEditorIn(el);
      // Home Assistant's form for the features' position, wherever the tile card editor puts it
      const hasField = (schema) => (schema ?? []).some((s) => s.name === "features_position" || hasField(s.schema));
      const positionForm = await until(() => deepAll(tile.shadowRoot, "ha-form").find((f) => hasField(f.schema)), "the features position field");
      await until(() => positionForm.data?.features_position === "inline", `the field to show inline (${positionForm.data?.features_position})`);
      setFormValue(positionForm, { features_position: "bottom" });
      await until(() => saved.at(-1)?.features_position === "bottom", `bottom saved (${JSON.stringify(saved.at(-1))})`);
      setFormValue(positionForm, { features_position: "inline" });
      await until(() => saved.at(-1) && !("features_position" in saved.at(-1)), `inline left out (${JSON.stringify(saved.at(-1))})`);
    });

    await test("card editor: an added feature appears in the list", async () => {
      const { el, saved } = hosted("svs-subwoofer-card-editor");
      el.setConfig({ type: "custom:svs-subwoofer-card", entity: first });
      const tile = await mainTileEditorIn(el);
      setFeatures(tile, [{ type: "custom:svs-subwoofer-volume" }]);
      await until(() => featuresEditor(tile)?.features?.length === 1, "the features list to show the new feature");
      expectEqual(saved.at(-1).features, [{ type: "custom:svs-subwoofer-volume" }], "saved features");
    });

    await test("interaction menus: Toggle connection and the views by default, Home Assistant's own picker for an action, the others under Add interaction", async () => {
      const MENU = "card_icon_tap_action";
      const field = (schema, name) => {
        for (const item of schema ?? []) {
          const hit = Array.isArray(item.schema) ? field(item.schema, name) : item.name === name && item;
          if (hit) return hit;
        }
        return undefined;
      };
      const { el, saved } = hosted("svs-subwoofer-card-editor");
      el.setConfig({ type: "custom:svs-subwoofer-card", entity: first });
      const tile = await mainTileEditorIn(el);
      const form = mainForm(tile);
      const menu = await until(() => field(form.schema, MENU), "the menu");
      expectEqual([form.data[MENU], form.computeLabel(menu)], ["toggle-connection", "Icon tap behavior"], "the menu's choice and label");
      expectEqual([form.data.card_tap_action, form.data.card_double_tap_action], ["view-compact", "view-expanded"], "Tap and Double tap behavior");
      if (field(form.schema, "icon_tap_action")) throw new Error("Home Assistant's picker shows for Toggle connection");
      if (saved.some((c) => "icon_tap_action" in c)) throw new Error("opening the editor saved an action");
      // Interactions, opened
      for (const p of deepAll(form.shadowRoot, "ha-expansion-panel")) p.expanded = true;
      setFormValue(form, { [MENU]: "action" });
      const picker = await until(() => field(form.schema, "icon_tap_action"), "Home Assistant's picker");
      expectEqual(saved.at(-1).icon_tap_action, { action: "none" }, "saved with no action picked");
      expectEqual(form.computeLabel(picker), "Home Assistant icon tap action", "the picker's label");
      await until(() => deepAll(form.shadowRoot, "hui-action-editor").some((e) => e.label === "Home Assistant icon tap action"), "the picker on the page");
      setFormValue(form, { icon_tap_action: { action: "more-info" } });
      await until(() => form.data.icon_tap_action?.action === "more-info", "the action picked");
      expectEqual(saved.at(-1).icon_tap_action, { action: "more-info" }, "saved action");
      setFormValue(form, { [MENU]: "toggle-connection" });
      await until(() => !field(form.schema, "icon_tap_action"), "the picker to go");
      if (saved.some((c) => MENU in c) || "icon_tap_action" in saved.at(-1)) throw new Error(`saved: ${JSON.stringify(saved.at(-1))}`);

      // An interaction under Add interaction set to the card's action shows there, with its menu
      stage().replaceChildren();
      const held = hosted("svs-subwoofer-card-editor").el;
      held.setConfig({ type: "custom:svs-subwoofer-card", entity: first, hold_action: { action: "toggle-connection" } });
      const heldForm = mainForm(await mainTileEditorIn(held));
      for (const p of deepAll(heldForm.shadowRoot, "ha-expansion-panel")) p.expanded = true;
      const optional = await until(() => deepAll(heldForm.shadowRoot, "ha-form-optional_actions")[0], "Add interaction");
      await until(() => optional._displayActions?.includes("hold_action"), "Hold behavior shown under Add interaction")
        .catch(() => { throw new Error(`Add interaction shows: ${JSON.stringify(optional._displayActions)}`); });
      expectEqual(heldForm.data.card_hold_action, "toggle-connection", "Hold behavior's choice");
      await until(() => deepAll(optional.shadowRoot, "ha-selector-select").length > 0, "Hold behavior's menu on the page");

      if (!groupVolume()) return;
      stage().replaceChildren();
      const group = hosted("svs-subwoofer-card-editor").el;
      group.setConfig({ type: "custom:svs-subwoofer-card", entity: groupVolume() });
      const alone = mainForm(await mainTileEditorIn(group));
      const tapMenu = await until(() => field(alone.schema, "card_tap_action"), "Tap behavior's menu");
      if (tapMenu.selector.select.options.some((o) => o.value === "toggle-connection")) throw new Error("a group without member subwoofers offers Toggle connection");
      if (!second) return;
      stage().replaceChildren();
      const withMembers = hosted("svs-subwoofer-card-editor").el;
      withMembers.setConfig({ type: "custom:svs-subwoofer-card", entity: groupVolume(), members: [{ entity: first }, { entity: second }] });
      const mainOfGroup = mainForm(await mainTileEditorIn(withMembers));
      await until(() => field(mainOfGroup.schema, "card_tap_action"), "Tap behavior's menu");
      expectEqual(mainOfGroup.data.card_tap_action, "view-compact", "Tap behavior is Compact view by default");
      if (field(mainOfGroup.schema, "tap_action")) throw new Error("Home Assistant's tap picker shows for Compact view");
    });

    await test("panel editor: the card above numbered tabs, duplicate, and edits that stay", async () => {
      if (!second) throw new Error("two subwoofers are needed");
      const { el, saved } = hosted(`${GROUP_CARD}-editor`);
      const thresholds = [{ below: -20, color: "green" }, { color: "red" }];
      el.setConfig({
        type: `custom:${GROUP_CARD}`, entity: groupVolume() ?? first,
        features: [{ type: "custom:svs-subwoofer-volume", min: -50, max: 0, volume_thresholds: thresholds }],
        members: [{ entity: first, state_content: ["state", "preset", "standby_mode"], features: [{ type: "custom:svs-subwoofer-volume" }], features_position: "inline" }],
      });
      const tabs = () => [...el.shadowRoot.querySelectorAll('[role="tab"]')];
      await until(() => tabs().length === 1, "the tabs");
      expectEqual(tabs().map((t) => t.textContent), ["1"], "tab labels");
      // As on every card on the card package: the Subwoofer field, the main
      // subwoofer's tile card options, untouched, then the SVS Subwoofer
      // section with Style, Features, Badges, Views and Member subwoofers inside it
      const top = [...el.shadowRoot.children];
      const outer = top.filter((n) => n.localName === "ha-expansion-panel");
      expectEqual(outer.length, 1, "the outer sections");
      const [svsSection] = outer;
      const titleOf = (p) => p.querySelector('[slot="header"]')?.textContent.trim();
      const inner = [...svsSection.querySelectorAll("ha-expansion-panel")];
      expectEqual([titleOf(svsSection), ...inner.map(titleOf)], ["SVS Subwoofer", "Style", "Features", "Badges", "Views", "Member subwoofers"], "the sections");
      const [styleSection, , , viewsSection, rowsSection] = inner;
      // Style starts collapsed, and Member subwoofers open
      if (!svsSection.expanded || styleSection.expanded || !rowsSection.expanded) throw new Error("a section starts as it should not");
      if (!viewsSection.querySelector("ha-form#views")) throw new Error("When the card loads is not in Views");
      const mainTile = await mainTileEditorIn(el);
      if (!(mainTile.compareDocumentPosition(svsSection) & Node.DOCUMENT_POSITION_FOLLOWING)) throw new Error("the tile card options are not before the SVS Subwoofer section");
      // The Subwoofer field, above the tile card options, says to choose the group subwoofer
      const subwooferForm = await until(() => top.find((n) => n.matches("ha-form.device-field")), "the Subwoofer field");
      if (!(subwooferForm.compareDocumentPosition(mainTile) & Node.DOCUMENT_POSITION_FOLLOWING)) throw new Error("the Subwoofer field is not above the tile card options");
      const helperOf = (name) => mainForm(mainTile).computeHelper?.({ name });
      const mainHelper = subwooferForm.computeHelper(subwooferForm.schema[0]);
      expectEqual(mainHelper, "With Member subwoofers, choose their group subwoofer.", "the main subwoofer's helper");
      if (helperOf("features_position") === mainHelper) throw new Error("the other fields show the main subwoofer's helper");
      await until(() => [...styleSection.querySelectorAll("ha-form")].some((f) => f.schema?.some((s) => s.name === "finish")), "the Finish field");
      if ([...svsSection.querySelectorAll("*")].some((n) => n !== mainTile && n.localName.endsWith("tile-card-editor") && !rowsSection.contains(n))) throw new Error("the SVS Subwoofer section shows the tile card's options");
      if (!rowsSection.querySelector('[role="tablist"]')) throw new Error("the tabs are not in the rows' section");

      // State content and features stay as edited (the first tab is open)
      const tile = await memberTileEditorIn(el);
      setFormValue(mainForm(tile), { state_content: ["state", "preset"] });
      await until(() => same(mainForm(tile).data?.state_content, ["state", "preset"]), "the row's form to show two state contents");
      expectEqual(saved.at(-1).members[0].state_content, ["state", "preset"], "saved row state content");
      setFeatures(tile, [{ type: "custom:svs-subwoofer-volume" }, { type: "custom:svs-subwoofer-presets", style: CYCLE }]);
      await until(() => featuresEditor(tile)?.features?.length === 2, "the row's features list to show two features");
      expectEqual(saved.at(-1).members[0].features.length, 2, "saved row features");

      // Duplicate: the copy takes the next subwoofer
      const duplicate = [...el.shadowRoot.querySelectorAll("ha-icon-button")].find((b) => b.label === "Duplicate");
      if (!duplicate) throw new Error("no Duplicate button");
      duplicate.click();
      await until(() => tabs().length === 2, "a second tab");
      expectEqual(tabs().map((t) => t.textContent), ["1", "2"], "tab labels after duplicating");
      expectEqual(saved.at(-1).members.map((m) => m.entity), [first, second], "the rows' subwoofers");
      expectEqual(saved.at(-1).members[1].state_content, ["state", "preset"], "the copy's state content");

      // The card: its edits stay, and the rows are kept
      const cardTile = mainTile;
      setFormValue(mainForm(cardTile), { state_content: ["state"] });
      await until(() => same(mainForm(cardTile).data?.state_content, ["state"]), "the card's form to show one state content");
      expectEqual(saved.at(-1).state_content, ["state"], "saved card state content");
      expectEqual(saved.at(-1).members.length, 2, "rows kept after a card edit");
    });

    await test("unknown options are errors", async () => {
      const panel = document.createElement(GROUP_CARD);
      let message = "";
      try {
        panel.setConfig({ type: `custom:${GROUP_CARD}`, entity: first, member_features: ["volume"] });
      } catch (err) {
        message = String(err.message);
      }
      if (!message.includes("member_features")) throw new Error(`no error for member_features (got "${message}")`);
      const card = document.createElement("svs-subwoofer-card");
      message = "";
      try {
        card.setConfig({ type: "custom:svs-subwoofer-card", entity: first, finish_area: "card" });
      } catch (err) {
        message = String(err.message);
      }
      if (!message.includes("finish_area")) throw new Error(`no error for finish_area (got "${message}")`);
    });

    await test("volume editor: an emptied field stays empty", async () => {
      const { el, saved } = hosted("svs-subwoofer-volume-editor");
      el.setConfig({ type: "custom:svs-subwoofer-volume", min: -40 });
      const form = await until(() => el.querySelector("ha-form"), "the form");
      setFormValue(form, { min: undefined });
      await sleep(300);
      if (form.data.min !== undefined) throw new Error(`the field was refilled with ${form.data.min}`);
      if (!saved.length) throw new Error("nothing was saved");
    });

    await test("volume: a cancelled drag ends where it was, not at the left end", async () => {
      const calls = [];
      const feature = document.createElement("svs-subwoofer-volume");
      feature.setConfig({ type: "custom:svs-subwoofer-volume", min: -30 });
      feature.hass = { ...hass(), callService: (domain, service, data) => calls.push(data) };
      feature.context = { entity_id: first };
      stage().append(feature);
      const control = await until(() => sliderOf(feature), "the slider");
      // A drag at the right end (0 dB), then the browser cancels it (its
      // cancel event reports position 0). The pointer is synthetic, so the
      // browser cannot capture it
      control.setPointerCapture = () => {};
      const r = control.getBoundingClientRect();
      control.dispatchEvent(new PointerEvent("pointerdown", { clientX: r.right - 1, clientY: r.top + r.height / 2, pointerId: 7, bubbles: true }));
      control.dispatchEvent(new PointerEvent("pointercancel", { clientX: 0, pointerId: 7, bubbles: true }));
      expectEqual(calls.map((c) => c.value), [0], "the value sent");
    });

    await test("volume: the value callout shows above the slider, and nothing clips it", async () => {
      const card = document.createElement("svs-subwoofer-card");
      card.setConfig({
        type: "custom:svs-subwoofer-card", entity: first, style: { finish: "black_ash" },
        features: [{ type: "custom:svs-subwoofer-volume" }],
      });
      card.hass = { ...hass(), callService: () => {} };
      stage().append(card);
      const feature = await until(() => findDeep(card.shadowRoot, "svs-subwoofer-volume"), "the volume slider");
      const control = await until(() => sliderOf(feature)?.hasAttribute("aria-valuenow") && sliderOf(feature), "the slider's value");
      control.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      const tooltip = await until(() => visible(calloutOf(feature)) && calloutOf(feature), "the callout to show, outside the slider");
      const tip = tooltip.getBoundingClientRect(), slider = control.getBoundingClientRect();
      if (tip.bottom > slider.top) throw new Error("the callout is not above the slider");
      // Only the finish is clipped to the card's outline, not the tile card
      const clips = clippedBetween(tileOf(card), card);
      if (clips.length) throw new Error(`the card clips its tile card (${clips.join(", ")})`);
      const canvas = await until(() => ownCanvas(partOf(card)), "the finish");
      if (!clippedBetween(canvas, card).length) throw new Error("the finish is not clipped to the outline");
      const panel = document.createElement(GROUP_CARD);
      panel.setConfig({ type: `custom:${GROUP_CARD}`, entity: first, style: { finish: "black_ash" }, members: [{ entity: first }] });
      panel.hass = hass();
      stage().append(panel);
      const row = await until(() => membersOf(panel)[0], "the panel's row");
      const panelClips = clippedBetween(row, panel);
      if (panelClips.length) throw new Error(`the panel clips its rows (${panelClips.join(", ")})`);
      await until(() => !visible(calloutOf(feature)), "the callout to hide after the key", 3000);
    });

    await test("volume editor: Copy from main on a row, Copy to members on the main, never grayed out", async () => {
      if (!second) throw new Error("two subwoofers are needed");
      const main = { type: "custom:svs-subwoofer-volume", min: -40, volume_thresholds: [{ below: -20, color: "green" }, { color: "red" }] };
      const rowVolume = { type: "custom:svs-subwoofer-volume", max: -5 };
      const { el: panel, saved: savedPanel } = hosted(`${GROUP_CARD}-editor`);
      panel.setConfig({
        type: `custom:${GROUP_CARD}`, entity: first, features: [main],
        members: [{ entity: second, features: [rowVolume] }],
      });
      // Opens a feature's settings the way Home Assistant's features list does;
      // the dialog then shows the settings editor, made here
      const open = (tile, index, config) => {
        featuresEditor(tile).dispatchEvent(new CustomEvent("edit-detail-element", {
          detail: { subElementConfig: { index, type: "feature", elementConfig: config } }, bubbles: true, composed: true,
        }));
        const editor = document.createElement("svs-subwoofer-volume-editor");
        editor.hass = hass();
        const saved = [];
        editor.addEventListener("config-changed", (ev) => {
          saved.push(ev.detail.config);
          editor.setConfig(ev.detail.config);
        });
        stage().append(editor);
        editor.setConfig(config);
        // The editor draws its button a moment after it is given its settings
        return { editor, saved, get button() { return editor.querySelector("ha-button"); } };
      };
      const shown = (button) => getComputedStyle(button).display !== "none";

      // The row's volume: shown and enabled; it copies the main subwoofer's
      const rowTile = await memberTileEditorIn(panel);
      await until(() => featuresEditor(rowTile), "the row's features list");
      const row = open(rowTile, 0, rowVolume);
      await until(() => row.button && shown(row.button), "the row's Copy from main");
      if (!shown(row.button)) throw new Error("Copy from main is not shown on the row's volume");
      if (row.button.disabled) throw new Error("Copy from main is grayed out on the row's volume");
      expectEqual(row.button.textContent, "Copy from main", "the button's label");
      row.button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      expectEqual(row.saved.at(-1), main, "the copied settings");
      await until(() => row.editor.querySelector("ha-form").data.min === -40, "the form to show the copied settings");

      // The main subwoofer's own volume, even with the same settings: Copy to
      // members instead, which puts its settings on every row
      const mainTile = await mainTileEditorIn(panel);
      await until(() => featuresEditor(mainTile), "the main subwoofer's features list");
      const changed = { ...main, min: -45 };
      const own = open(mainTile, 0, main);
      await until(() => own.button?.textContent === "Copy to members", "the main subwoofer's Copy to members");
      expectEqual(own.button.textContent, "Copy to members", "the main subwoofer's button");
      if (!shown(own.button) || own.button.disabled) throw new Error("Copy to members is not offered on the main subwoofer");
      own.editor.setConfig(changed);
      const before = savedPanel.length;
      own.button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await until(() => savedPanel.length > before, "the panel to save");
      expectEqual(savedPanel.at(-1).members[0].features, [changed], "the rows' volume after Copy to members");

      // A volume feature outside the panel: no button
      const alone = hosted("svs-subwoofer-volume-editor").el;
      alone.setConfig({ type: "custom:svs-subwoofer-volume", min: -33 });
      if (shown(await until(() => alone.querySelector("ha-button"), "the editor"))) throw new Error("Copy from main is shown outside the panel");
    });

    // Icon tap behavior set to Perform action, Button: Press: what the action
    // editor shows for its target, in Home Assistant's own tile card editor
    // and in the SVS Subwoofer card's, and whether a subwoofer's button can be
    // chosen. Fails when the SVS editor shows less than Home Assistant's.
    await test("interactions: Perform action offers a target, the subwoofer's buttons among them", async () => {
      const connection = entities().find((e) => e.translation_key === "reconnect")?.entity_id;
      const action = { action: "perform-action", perform_action: "button.press" };
      const deep = (root, selector, found = []) => {
        for (const el of root.querySelectorAll("*")) {
          if (el.matches(selector)) found.push(el);
          if (el.shadowRoot) deep(el.shadowRoot, selector, found);
        }
        return found;
      };
      const describe = async (label, editor) => {
        await sleep(2000);
        for (const panel of deep(editor.shadowRoot ?? editor, "ha-expansion-panel")) panel.expanded = true;
        const control = await until(() => deep(editor.shadowRoot ?? editor, "ha-service-control")[0], `${label}: the action editor`, 8000).catch(() => null);
        if (!control) return { label, control: false };
        await sleep(1500);
        const selector = control.shadowRoot.querySelector("ha-selector.target-selector");
        const inner = selector?.shadowRoot?.firstElementChild;
        const picker = inner && deep(inner.shadowRoot ?? inner, "ha-target-picker")[0];
        return {
          label,
          control: true,
          action: control.value?.action,
          targetSelector: !!selector,
          selectorElement: inner?.localName ?? null,
          selectorDefined: inner ? !!customElements.get(inner.localName) : null,
          picker: !!picker,
          pickerText: (picker?.shadowRoot?.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 160),
          hassHasSwitch: !!control.hass?.entities?.[connection] && !!control.hass?.states?.[connection],
          hassSame: control.hass === hass(),
        };
      };
      const helpers = await window.loadCardHelpers();
      helpers.createCardElement({ type: "tile", entity: first });
      await customElements.whenDefined("hui-tile-card");
      const plainType = (await customElements.get("hui-tile-card").getConfigElement()).tagName.toLowerCase();
      const plain = hosted(plainType).el;
      plain.setConfig({ type: "tile", entity: first, icon_tap_action: action });
      const theirs = await describe("Home Assistant's tile card editor", plain);
      stage().replaceChildren();
      const svs = hosted("svs-subwoofer-card-editor").el;
      svs.setConfig({ type: "custom:svs-subwoofer-card", entity: first, icon_tap_action: action });
      const ours = await describe("the SVS Subwoofer card's editor", svs);
      const report = JSON.stringify({ connection, theirs, ours }, null, 1);
      console.log(`target diagnostic: ${report}`);
      results.push({ name: "diagnostic: the action editor's target (report only)", ok: true, detail: report });
      if (!connection) throw new Error("no Reconnect button found");
      if (theirs.picker && !ours.picker) throw new Error(`the SVS editor shows no target picker where Home Assistant's does:\n${report}`);
      if (ours.control && !ours.hassHasSwitch) throw new Error(`the SVS editor's action editor does not know the Reconnect button:\n${report}`);
    });

    // A tap on the driver connects or disconnects: the card's hass is a copy
    // with the connections set by the test, and records the actions it calls
    const tapCard = async (config, connected) => {
      const calls = [];
      const states = { ...hass().states };
      for (const [id, on] of Object.entries(connected)) states[id] = { ...states[id], state: on ? "on" : "off" };
      const fake = { ...hass(), states, callService: async (domain, service, data) => { calls.push({ domain, service, data }); } };
      const el = document.createElement(config.type.slice("custom:".length));
      el.setConfig(config);
      el.hass = fake;
      stage().append(el);
      const moreInfo = [];
      el.addEventListener("hass-more-info", (ev) => moreInfo.push(ev.detail?.entityId), true);
      const icon = await until(() => tileOf(el)?.shadowRoot?.querySelector("ha-tile-icon"), "the driver");
      await sleep(500);
      return { calls, moreInfo, tap: () => realClick(icon) };
    };
    const pressed = (calls) => calls.filter((c) => c.domain === "button" && c.service === "press").flatMap((c) => [c.data.entity_id].flat()).sort();

    await test("connect tap: a connected subwoofer disconnects", async () => {
      const { calls, tap } = await tapCard({ type: "custom:svs-subwoofer-card", entity: first }, { [onDevice(first, "connected")]: true });
      await tap();
      await until(() => calls.length, "a button press");
      expectEqual(pressed(calls), [onDevice(first, "disconnect")], "the buttons pressed");
    });

    await test("connect tap: a disconnected subwoofer reconnects", async () => {
      const { calls, tap } = await tapCard({ type: "custom:svs-subwoofer-card", entity: first }, { [onDevice(first, "connected")]: false });
      await tap();
      await until(() => calls.length, "a button press");
      expectEqual(pressed(calls), [onDevice(first, "reconnect")], "the buttons pressed");
    });

    await test("connect tap: a group with one of two connected reconnects only the other", async () => {
      const group = groupVolume();
      if (!group || !second) throw new Error("a group of two subwoofers is needed");
      const { calls, tap } = await tapCard(
        { type: `custom:${GROUP_CARD}`, entity: group, members: [{ entity: first }, { entity: second }] },
        { [onDevice(first, "connected")]: true, [onDevice(second, "connected")]: false },
      );
      await tap();
      await until(() => calls.length, "a button press");
      expectEqual(pressed(calls), [onDevice(second, "reconnect")], "the buttons pressed");
    });

    await test("connect tap: a group with both connected disconnects both", async () => {
      const group = groupVolume();
      if (!group || !second) throw new Error("a group of two subwoofers is needed");
      const { calls, tap } = await tapCard(
        { type: `custom:${GROUP_CARD}`, entity: group, members: [{ entity: first }, { entity: second }] },
        { [onDevice(first, "connected")]: true, [onDevice(second, "connected")]: true },
      );
      await tap();
      await until(() => calls.length, "a button press");
      expectEqual(pressed(calls), [onDevice(first, "disconnect"), onDevice(second, "disconnect")].sort(), "the buttons pressed");
    });

    // A real mouse click on a driver (the tile card's icon), as on a
    // dashboard: what it presses, and whether it opens more-info instead
    const clickDriver = async (config, connected, which) => {
      const calls = [];
      const states = { ...hass().states };
      for (const [id, on] of Object.entries(connected)) states[id] = { ...states[id], state: on ? "on" : "off" };
      const fake = { ...hass(), states, callService: async (domain, service, data) => { calls.push({ domain, service, data }); } };
      const el = document.createElement(config.type.slice("custom:".length));
      el.setConfig(config);
      el.hass = fake;
      stage().append(el);
      const moreInfo = [];
      el.addEventListener("hass-more-info", (ev) => moreInfo.push(ev.detail?.entityId), true);
      const card = await until(() => which(el), "the card to click");
      const icon = await until(() => tileOf(card)?.shadowRoot?.querySelector("ha-tile-icon"), "the driver");
      await sleep(500);
      await realClick(icon);
      await sleep(800);
      return { calls, moreInfo };
    };
    const expectPressed = ({ calls, moreInfo }, buttons) => {
      if (moreInfo.length) throw new Error(`the click opened more-info for ${moreInfo.join(", ")}; pressed ${JSON.stringify(pressed(calls))}`);
      expectEqual(pressed(calls), [...buttons].sort(), "the buttons pressed");
    };

    await test("real click: a subwoofer's driver disconnects it", async () => {
      expectPressed(await clickDriver({ type: "custom:svs-subwoofer-card", entity: first },
        { [onDevice(first, "connected")]: true }, (el) => el), [onDevice(first, "disconnect")]);
    });

    await test("real click: the panel's group driver disconnects both", async () => {
      if (!groupVolume() || !second) throw new Error("a group of two subwoofers is needed");
      expectPressed(await clickDriver(
        { type: `custom:${GROUP_CARD}`, entity: groupVolume(), members: [{ entity: first }, { entity: second }], ...EXPANDED },
        { [onDevice(first, "connected")]: true, [onDevice(second, "connected")]: true },
        (el) => headerOf(el),
      ), [onDevice(first, "disconnect"), onDevice(second, "disconnect")]);
    });

    await test("real click: a row's driver in the panel reconnects that subwoofer", async () => {
      if (!groupVolume() || !second) throw new Error("a group of two subwoofers is needed");
      expectPressed(await clickDriver(
        { type: `custom:${GROUP_CARD}`, entity: groupVolume(), members: [{ entity: first }, { entity: second }], ...ALWAYS_SHOWN },
        { [onDevice(first, "connected")]: false, [onDevice(second, "connected")]: true },
        (el) => membersOf(el)[0],
      ), [onDevice(first, "reconnect")]);
    });

    await test("mixed: the group shows its rows' range, presets and M, and moves them together", async () => {
      const group = groupVolume();
      if (!group || !second) throw new Error("a group of two subwoofers is needed");
      const calls = [];
      const fake = { ...hass(), states: mixedStates(), callService: async (domain, service, data) => { calls.push({ domain, service, data }); } };
      const panel = document.createElement(GROUP_CARD);
      panel.setConfig({ ...deployedPanel(group, first, second), state_content: ["state", "preset", "standby_mode"], ...ALWAYS_SHOWN });
      panel.hass = fake;
      stage().append(panel);
      const header = await until(() => headerOf(panel), "the header card");
      const tile = await until(() => tileOf(header)?.shadowRoot && tileOf(header), "the tile card");
      const text = () => deepText(tile.shadowRoot);
      await until(() => /-20 to -12/.test(text()), "the volume range in the state content").catch(() => { throw new Error(`the state content says: ${text()}`); });
      if (/dB dB/.test(text())) throw new Error(`the unit is shown twice: ${text()}`);
      if (!/LOW \/ HIGH/.test(text())) throw new Error(`no mixed presets in the state content: ${text()}`);
      if (!/Auto \/ On/.test(text())) throw new Error(`no mixed standby modes in the state content: ${text()}`);
      expectEqual(standbyBadge(header)?.textContent, "M", "the standby badge");
      const volume = await until(() => findDeep(tile.shadowRoot, "svs-subwoofer-volume"), "the volume slider");
      const control = await until(() => / to /.test(sliderOf(volume)?.getAttribute("aria-valuetext")) && sliderOf(volume), "the slider spanning both volumes");
      // Two steps up with the keys: each subwoofer moves by 2 dB
      control.focus();
      for (let i = 0; i < 2; i++) control.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      await until(() => calls.length >= 2, "the volumes to be sent", 3000);
      const sent = Object.fromEntries(calls.filter((c) => c.service === "set_value").map((c) => [c.data.entity_id, c.data.value]));
      expectEqual(sent, { [first]: -18, [second]: -10 }, "the volumes sent");
    });

    await test("connect tap: a card's own Icon tap behavior is kept", async () => {
      const { calls, moreInfo, tap } = await tapCard({ type: "custom:svs-subwoofer-card", entity: first, icon_tap_action: { action: "more-info" } }, {});
      await tap();
      await until(() => moreInfo.length, "more-info to open");
      expectEqual(pressed(calls), [], "the buttons pressed");
    });

    await test("console: as on the Prusa card, the selected key filled in its color and pressed in, its text white or dark as it reads, the others' in the card's text color", async () => {
      const card = document.createElement("svs-subwoofer-card");
      card.setConfig({
        type: "custom:svs-subwoofer-card", entity: first, style: { finish: "fabric" }, features_options: { style: "console" },
        features: [{ type: "custom:svs-subwoofer-standby" }, { type: "custom:svs-subwoofer-presets" }],
      });
      card.hass = hass();
      stage().append(card);
      const standby = await until(() => findDeep(card.shadowRoot, "svs-subwoofer-standby")?.shadowRoot?.querySelector('button[aria-pressed="true"]'), "the selected standby mode");
      await sleep(400);
      for (const feature of [findDeep(card.shadowRoot, "svs-subwoofer-standby"), findDeep(card.shadowRoot, "svs-subwoofer-presets")]) {
        const keys = [...feature.shadowRoot.querySelectorAll("button")];
        const on = keys.find((b) => b.getAttribute("aria-pressed") === "true");
        const off = keys.find((b) => b.getAttribute("aria-pressed") !== "true");
        if (!on || !off) continue;
        const tint = (b) => Number(getComputedStyle(b, "::before").opacity);
        if (tint(on) !== 1 || tint(off) >= 0.5) throw new Error(`${feature.localName}: the selected key's tint is ${tint(on)}, the others' ${tint(off)}`);
        const others = keys.filter((b) => b !== on).map((b) => getComputedStyle(b).color);
        if (new Set(others).size > 1) throw new Error(`${feature.localName}: the keys that are not selected differ: ${[...new Set(others)].join(", ")}`);
        const keyText = on.style.getPropertyValue("--key-text");
        if (!keyText) throw new Error(`${feature.localName}: fillKeys did not color the selected key's text`);
        const icon = on.querySelector("ha-icon");
        if (icon && getComputedStyle(icon).color !== getComputedStyle(on).color) throw new Error(`${feature.localName}: the selected key's icon is not in its text color`);
        const fill = rgba(getComputedStyle(on, "::before").backgroundColor);
        const ratio = contrast(over(rgba(getComputedStyle(on).color), fill), fill);
        if (ratio < 4.5) throw new Error(`${feature.localName}: the selected key's text is ${ratio.toFixed(2)}:1 on its fill`);
        if (!getComputedStyle(on, "::after").boxShadow.includes("inset")) throw new Error(`${feature.localName}: the selected key does not look pressed in`);
        if (getComputedStyle(on).transform === "none") throw new Error(`${feature.localName}: the selected key is not pressed down`);
      }
      if (!standby) throw new Error("no selected standby mode");
    });

    await test("presets editor: reordered presets keep their order", async () => {
      const { el, saved } = hosted("svs-subwoofer-presets-editor", { context: { entity_id: first } });
      el.setConfig({ type: "custom:svs-subwoofer-presets" });
      const form = await until(() => el.querySelector("ha-form")?.data?.presets_shown?.length, "the form") && el.querySelector("ha-form");
      const reversed = [...form.data.presets_shown].reverse();
      setFormValue(form, { presets_shown: reversed });
      await until(() => same(form.data.presets_shown, reversed), "the form to keep the new order");
      expectEqual(saved.at(-1).presets_shown, reversed, "saved order");
    });

    await test("presets editor: Default is left out, with no color or icon of its own", async () => {
      const { el } = hosted("svs-subwoofer-presets-editor", { context: { entity_id: first } });
      el.setConfig({ type: "custom:svs-subwoofer-presets" });
      const form = await until(() => el.querySelector("ha-form")?.data?.presets_shown?.length && el.querySelector("ha-form"), "the form");
      const options = form.schema.find((s) => s.name === "presets_shown").selector.select.options;
      if (!options.includes("Default")) throw new Error(`the fake subwoofer has no Default preset (options ${JSON.stringify(options)})`);
      if (form.data.presets_shown.includes("Default")) throw new Error("Default is shown by default");
      const names = JSON.stringify(form.schema);
      if (names.includes("color_Default") || names.includes("icon_Default")) throw new Error("Default has a color or icon field");
    });

    await test("Subwoofer field: Home Assistant's device picker, saved as the device's volume; single subwoofers on a member's tab", async () => {
      const deviceOf = (id) => hass().entities[id]?.device_id;
      const { el, saved } = hosted("svs-subwoofer-card-editor");
      el.setConfig({ type: "custom:svs-subwoofer-card", entity: first });
      const tile = await mainTileEditorIn(el);
      const form = await until(() => [...el.shadowRoot.children].find((n) => n.matches("ha-form.device-field")), "the Subwoofer field");
      expectEqual([form.computeLabel(form.schema[0]), form.data.device], ["Subwoofer", deviceOf(first)], "its label and device");
      if (JSON.stringify(mainForm(tile).schema).includes('"name":"entity"')) throw new Error("the tile card's entity picker still shows");
      await until(() => form.shadowRoot?.querySelector("ha-selector-device, ha-selector"), "Home Assistant's device picker on the page");
      if (second) {
        setFormValue(form, { device: deviceOf(second) });
        await until(() => saved.at(-1)?.entity === second, "the second subwoofer's volume saved");
      }
      // The member tab's filter: every single subwoofer has a connection sensor, and a group none
      const connectivity = (device) => Object.values(hass().entities).some((e) => e.device_id === device && e.platform === "svs_subwoofer"
        && e.entity_id.startsWith("binary_sensor.") && hass().states[e.entity_id]?.attributes.device_class === "connectivity");
      for (const id of subVolumes()) if (!connectivity(deviceOf(id))) throw new Error(`${id}'s subwoofer has no connection sensor, so a member's Subwoofer field would not offer it`);
      if (groupVolume() && connectivity(deviceOf(groupVolume()))) throw new Error("the group has a connection sensor, so a member's Subwoofer field would offer it");
      if (!groupVolume()) return;
      stage().replaceChildren();
      const panel = hosted("svs-subwoofer-card-editor").el;
      panel.setConfig({ type: "custom:svs-subwoofer-card", entity: groupVolume(), members: [{ entity: first }] });
      const row = await until(() => panel.shadowRoot.querySelector("#body ha-form.device-field"), "the member's Subwoofer field");
      expectEqual(row.schema[0].selector.device.entity, [{ integration: "svs_subwoofer", domain: "binary_sensor", device_class: "connectivity" }], "single subwoofers only");
      expectEqual(row.data.device, deviceOf(first), "the member's device");
    });

    await test("standby: the selected mode's text is readable on a white feature color", async () => {
      const card = document.createElement("svs-subwoofer-card");
      card.setConfig({
        type: "custom:svs-subwoofer-card", entity: first, style: { finish: "gloss_white" }, features_options: { style: "match" },
        features: [{ type: "custom:svs-subwoofer-standby" }],
      });
      card.hass = hass();
      card.style.setProperty("--feature-color", "#ffffff");
      stage().append(card);
      const standby = await until(() => findDeep(card.shadowRoot, "svs-subwoofer-standby")?.shadowRoot?.querySelector('button[aria-pressed="true"]') && findDeep(card.shadowRoot, "svs-subwoofer-standby"), "the selected standby mode");
      const key = standby.shadowRoot.querySelector('button[aria-pressed="true"]');
      const readable = () => {
        const fill = rgba(getComputedStyle(key, "::before").backgroundColor);
        return contrast(over(rgba(getComputedStyle(key).color), fill), fill) >= 4.5;
      };
      await until(readable, "the selected mode's text to read on its fill");
      const labels = [...(standby.shadowRoot ?? standby).querySelectorAll("*")].map((e) => e.textContent).join("|");
      if (/Auto On/i.test(labels)) throw new Error("the card says Auto On, not Auto");
      if (/\bON\b/.test(labels)) throw new Error("the card says ON, not On");
    });

    return results;
  };

  // ---------------------------------------------------------------------
  // Readability: the text of every control against what is under it, for
  // every finish and features style, with feature colors from black to
  // white. Run once in each color scheme (the driver switches it).
  // ---------------------------------------------------------------------
  let probe;
  function rgba(css) {
    probe ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    probe.clearRect(0, 0, 1, 1);
    probe.fillStyle = "rgba(0, 0, 0, 0)";
    probe.fillStyle = css;
    probe.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  }
  const over = (top, below) => [0, 1, 2].map((i) => top[i] * top[3] + below[i] * (1 - top[3])).concat(1);
  function luminance([r, g, b]) {
    const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  }
  const contrast = (a, b) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const hex = (c) => `#${c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
  // The element and its ancestors, across shadow roots
  function ancestors(el) {
    const list = [];
    for (let n = el; n; n = n.parentNode ?? n.host) if (n.nodeType === 1) list.push(n);
    return list;
  }
  // Colors of a canvas under an element: a grid over its middle
  function samples(canvas, el) {
    const c = canvas.getBoundingClientRect(), r = el.getBoundingClientRect();
    const sx = canvas.width / c.width, sy = canvas.height / c.height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const out = [];
    for (let i = 0; i < 7; i++) {
      for (let j = 0; j < 3; j++) {
        const x = (r.left + r.width * (0.2 + 0.1 * i) - c.left) * sx, y = (r.top + r.height * (0.3 + 0.2 * j) - c.top) * sy;
        const [R, G, B, A] = ctx.getImageData(Math.floor(x), Math.floor(y), 1, 1).data;
        out.push([R, G, B, A / 255]);
      }
    }
    return out;
  }
  // What shows under an element: the first opaque background below it, or
  // the finish drawn on the card's (or the panel's) canvas
  function under(el) {
    const page = rgba(getComputedStyle(document.body).backgroundColor);
    for (const n of ancestors(el).slice(1)) {
      if (n.localName === PART || n.localName === GROUP_CARD) {
        const box = [...n.shadowRoot.children].find((c) => c.localName !== "style");
        const canvas = ownCanvas(n);
        if (canvas) return samples(canvas, el).map((s) => over(s, page));
        if (n.localName === GROUP_CARD) {
          const bg = rgba(getComputedStyle(box).backgroundColor);
          if (bg[3] > 0.99) return [bg];
        }
        continue;
      }
      // The boxes inside them are below their finish: handled with the
      // card itself (its canvas, or its background), above
      if (n.parentNode instanceof ShadowRoot && n.parentNode.host.localName.startsWith("svs-subwoofer-")) continue;
      const bg = rgba(getComputedStyle(n).backgroundColor);
      if (bg[3] > 0.99) return [bg];
    }
    return [page];
  }
  // The lowest contrast of a control's text with what it shows behind it
  function check(el, label, failures, what) {
    const style = getComputedStyle(el);
    const own = rgba(style.backgroundColor);
    const before = getComputedStyle(el, "::before");
    const tint = before.content !== "none" ? rgba(before.backgroundColor) : [0, 0, 0, 0];
    tint[3] *= Number(before.opacity || 1);
    let worst = Infinity, at;
    for (const base of under(el)) {
      const bg = over(tint, own[3] > 0.99 ? own : over(own, base));
      const fg = over(rgba(style.color), bg);
      const ratio = contrast(fg, bg);
      if (ratio < worst) [worst, at] = [ratio, `${hex(fg)} on ${hex(bg)}`];
    }
    if (worst < 4.5) failures.push(`${what}: "${label}" ${worst.toFixed(2)}:1 (${at})`);
  }

  window.svsReadability = async () => {
    const [first] = subVolumes();
    const box = stage();
    box.replaceChildren();
    const thresholds = [{ below: -30, color: "green" }, { below: -15, color: "yellow" }, { color: "red" }];
    const features = [
      { type: "custom:svs-subwoofer-presets", presets_shown: ["LOW", "MEDIUM", "HIGH", "Default"] },
      { type: "custom:svs-subwoofer-presets", style: CYCLE },
      { type: "custom:svs-subwoofer-volume", volume_thresholds: thresholds },
      { type: "custom:svs-subwoofer-standby" },
    ];
    const looks = [["none", "match"]];
    for (const finish of ["black_ash", "black_oak", "gloss_black", "gloss_white", "fabric", "grille"]) {
      for (const style of ["match", "flat", "console"]) looks.push([finish, style]);
    }
    const cards = [];
    for (const [finish, style] of looks) {
      const card = document.createElement("svs-subwoofer-card");
      card.setConfig({ type: "custom:svs-subwoofer-card", entity: first, name: `${finish} ${style}`, features, style: { finish }, features_options: { style } });
      card.hass = { ...hass(), callService: () => {} };
      box.append(card);
      cards.push([`${finish} · ${style}`, card]);
    }
    for (const finish of ["fabric", "gloss_white"]) {
      for (const style of ["match", "flat", "console"]) {
        const panel = document.createElement(GROUP_CARD);
        panel.setConfig({
          type: `custom:${GROUP_CARD}`, entity: first, style: { finish }, features_options: { style }, features: [features[0]],
          members: [{ entity: first, features: [features[1], features[3]], features_position: "inline" }],
        });
        panel.hass = { ...hass(), callService: () => {} };
        box.append(panel);
        cards.push([`panel ${finish} · ${style}`, panel]);
      }
    }
    await sleep(2500);
    const featureTypes = "svs-subwoofer-presets, svs-subwoofer-standby, svs-subwoofer-volume";
    const allDeep = (root, selector, found = []) => {
      for (const el of root.querySelectorAll("*")) {
        if (el.matches(selector)) found.push(el);
        if (el.shadowRoot) allDeep(el.shadowRoot, selector, found);
      }
      return found;
    };
    const results = [];
    // The theme's own feature color first, then black to white
    for (const color of [null, "#000000", "#ffffff", "#ffeb3b", "#44739e", "#f44336"]) {
      const failures = [];
      let checked = 0;
      for (const [, card] of cards) {
        for (const feature of allDeep(card.shadowRoot, featureTypes)) {
          if (color) feature.style.setProperty("--feature-color", color);
          else feature.style.removeProperty("--feature-color");
          // A new hass object, as Home Assistant sends on any change: the feature draws again
          feature.hass = { ...hass(), callService: () => {} };
        }
      }
      await sleep(600);
      for (const [what, card] of cards) {
        for (const feature of allDeep(card.shadowRoot, featureTypes)) {
          for (const button of feature.shadowRoot.querySelectorAll("button")) {
            check(button, button.textContent.trim() || button.title || button.getAttribute("aria-label") || "icon", failures, what);
            checked++;
          }
          // The volume's value callout, shown while a key is pressed (the
          // cards here send nothing to Home Assistant)
          const control = sliderOf(feature);
          if (control) {
            control.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
            const tooltip = await until(() => visible(calloutOf(feature)) && calloutOf(feature), "the callout", 2000).catch(() => null);
            if (tooltip) {
              check(tooltip, tooltip.textContent, failures, `${what} (value callout)`);
              checked++;
            } else {
              failures.push(`${what}: the value callout does not show`);
            }
            control.dispatchEvent(new KeyboardEvent("keyup", { key: "ArrowRight", bubbles: true }));
          }
        }
      }
      results.push({
        name: `readability: ${color ? `feature color ${color}` : "the theme's feature color"} (${checked} controls)`,
        ok: failures.length === 0 && checked > 0,
        detail: failures.length ? `${failures.length} hard to read (contrast below 4.5:1):\n${failures.slice(0, 40).join("\n")}` : (checked ? "" : "nothing was checked"),
      });
    }
    box.replaceChildren();
    return results;
  };

  // The cards in every finish, for screenshots; returns the area to capture
  // and each card's place in it. Every card gets the same fixed states, with
  // every subwoofer connected and on the MEDIUM preset (so a selected preset
  // key shows), so two runs (the last release and this one) show the same thing.
  // With extras, it also shows cards the last release cannot be compared on.
  window.svsUiGallery = async (extras = false) => {
    const [first, second] = subVolumes();
    const states = { ...hass().states };
    for (const e of entities().filter((x) => x.translation_key === "connected")) states[e.entity_id] = { ...states[e.entity_id], state: "on" };
    for (const e of entities().filter((x) => x.translation_key === "preset")) {
      if (states[e.entity_id]?.attributes.options?.includes("MEDIUM")) states[e.entity_id] = { ...states[e.entity_id], state: "MEDIUM" };
    }
    const shown = { ...hass(), states };
    const box = stage();
    box.replaceChildren();
    const features = [
      { type: "custom:svs-subwoofer-presets" },
      { type: "custom:svs-subwoofer-volume", volume_thresholds: [{ below: -30, color: "green" }, { below: -15, color: "yellow" }, { color: "red" }] },
      { type: "custom:svs-subwoofer-standby" },
    ];
    const looks = [
      ["none", "match"], ["black_ash", "match"], ["black_ash", "console"], ["black_oak", "flat"],
      ["gloss_black", "match"], ["gloss_white", "console"], ["fabric", "match"], ["grille", "console"],
    ];
    for (const [finish, style] of looks) {
      const card = document.createElement("svs-subwoofer-card");
      card.setConfig({
        type: "custom:svs-subwoofer-card", entity: first, name: `${finish} · ${style}`,
        state_content: ["state", "preset", "standby_mode"], features, features_position: "inline",
        style: { finish }, features_options: { style, ...TITLE_ROW }, badges: { standby: true },
      });
      card.hass = shown;
      box.append(card);
    }
    // The plain loupe (no thresholds), and no ring around the driver
    const plain = document.createElement("svs-subwoofer-card");
    plain.setConfig({
      type: "custom:svs-subwoofer-card", entity: first, name: "black_oak · console · no thresholds, no ring",
      features: [{ type: "custom:svs-subwoofer-volume" }], features_position: "inline",
      style: { finish: "black_oak" }, features_options: { style: "console", ...TITLE_ROW }, driver_ring: false,
    });
    plain.hass = shown;
    box.append(plain);
    if (second) {
      const panel = document.createElement(GROUP_CARD);
      panel.setConfig({
        type: `custom:${GROUP_CARD}`, entity: groupVolume() ?? first, name: "Panel",
        style: { finish: "black_ash" }, features_options: { style: "match", ...TITLE_ROW }, features: [{ type: "custom:svs-subwoofer-presets" }, features[1]], features_position: "inline",
        members: [first, second].map((entity) => ({
          entity, state_content: ["state", "preset"], features: [{ type: "custom:svs-subwoofer-volume" }], features_position: "inline",
        })),
      });
      panel.hass = shown;
      box.append(panel);
    }
    // The panel as deployed (the regression baseline), with its rows open
    if (second && groupVolume()) {
      const deployed = document.createElement(GROUP_CARD);
      deployed.setConfig({ ...deployedPanel(groupVolume(), first, second), ...ALWAYS_SHOWN });
      deployed.hass = shown;
      box.append(deployed);
    }
    // The same panel in the default layout, every feature below the name
    // (v3.1.0 has no such layout): the README's picture, docs/card.png. It
    // comes after the one above, which the comparison finds first by its name
    if (extras && second && groupVolume()) {
      const below = document.createElement(GROUP_CARD);
      below.setConfig({ ...deployedPanel(groupVolume(), first, second), ...ALWAYS_SHOWN, features_options: { style: "console" } });
      below.hass = shown;
      box.append(below);
    }
    // The same panel with its subwoofers disagreeing
    if (extras && second && groupVolume()) {
      const mixed = document.createElement(GROUP_CARD);
      mixed.setConfig({
        ...deployedPanel(groupVolume(), first, second), name: "Both (mixed)",
        state_content: ["state", "preset", "standby_mode"], ...ALWAYS_SHOWN,
      });
      mixed.hass = { ...hass(), states: mixedStates() };
      box.append(mixed);
    }
    await sleep(2500);
    const place = (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + window.scrollX, y: r.top + window.scrollY, width: Math.ceil(r.width), height: Math.ceil(r.height) };
    };
    const cards = [...box.children].map((el, i) => ({ name: shownName(el) || `${i + 1} ${el.localName}`, ...place(el) }));
    // The gallery's cards, for the card package's readability check on the drawn picture
    window.__galleryCards = [...box.children].map((el, i) => ({ name: cards[i].name, el }));
    return { ...place(box), cards };
  };
})();
