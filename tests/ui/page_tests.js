// The SVS subwoofer card's page tests for the card package's runner
// (card-ui.yml): the newest Home Assistant, with the package's stand-in for
// the SVS integration adding the devices in devices.json (Subwoofer Left,
// Subwoofer Right and the group Subwoofer Both, in fixed states). The
// detailed tests, on the integration's own fake subwoofers, are in
// svs_tests.js (run by test_card_ui.py).
(() => {
  const { deep, expect, gallery, show, standard, test, tileOf, until, featuresShown } = window.cardUi;
  const LEFT = "number.subwoofer_left_volume";
  const RIGHT = "number.subwoofer_right_volume";
  const BOTH = "number.subwoofer_both_volume";
  const presets = { type: "custom:svs-subwoofer-presets" };
  const volume = { type: "custom:svs-subwoofer-volume" };
  const standby = { type: "custom:svs-subwoofer-standby" };
  const config = { entity: LEFT, features: [{ ...presets, views: { compact: true } }, volume] };

  // The views, the editor's menus and its save, the device field
  standard({ config });

  test("features: the presets, the volume and the standby mode draw on the subwoofer's entities", async () => {
    const card = await show({ entity: LEFT, features: [presets, volume, standby], views: { card_load: "expanded" } });
    await until(() => featuresShown(card).length === 3, "the three features");
    const feature = (tag) => deep(card, tag)[0];
    await until(() => deep(feature("svs-subwoofer-presets"), "button").length === 3, "LOW, MEDIUM and HIGH");
    const pressed = deep(feature("svs-subwoofer-presets"), 'button[aria-pressed="true"]')[0];
    expect(pressed?.getAttribute("aria-label") === "MEDIUM", `the active preset is not MEDIUM (${pressed?.getAttribute("aria-label")})`);
    expect(deep(feature("svs-subwoofer-volume"), '[role="slider"]')[0]?.getAttribute("aria-valuenow") === "-12", "the volume slider is not at -12 dB");
    expect(deep(feature("svs-subwoofer-standby"), 'button[aria-pressed="true"]').length === 1, "no standby mode is selected");
  });

  test("members: the group's member subwoofers show in the expanded view only", async () => {
    const members = [LEFT, RIGHT].map((entity) => ({ entity, features: [volume], features_position: "inline" }));
    const expanded = await show({ entity: BOTH, features: [presets], members, views: { card_load: "expanded" } });
    await until(() => deep(expanded, "hui-tile-card").length === 3, "the group and its two subwoofers");
    const collapsed = await show({ entity: BOTH, features: [presets], members });
    await until(() => tileOf(collapsed), "the collapsed card");
    expect(deep(collapsed, "hui-tile-card").filter((t) => t.getClientRects().length).length === 1, "the member subwoofers show while collapsed");
  });

  test("badges: the connection at the driver's bottom right, the standby mode at its bottom left", async () => {
    const card = await show({ entity: LEFT, badges: { standby: true } });
    const badge = (kind) => deep(card, `.icon-badge[data-badge=${kind}][data-placed]`)[0];
    await until(() => badge("connection") && badge("mode"), "the badges");
    expect(badge("mode").textContent.trim() === "A", `the standby badge shows ${badge("mode").textContent.trim()}, not A`);
  });

  gallery(() => [
    {
      name: "Both, Fabric, Console",
      config: {
        entity: BOTH, name: "Both", style: { finish: "fabric" }, badges: { standby: true }, features: [presets, volume], features_position: "inline",
        members: [LEFT, RIGHT].map((entity) => ({ entity, features: [{ ...presets, style: "cycle" }, volume, standby], features_position: "inline" })),
      },
    },
    { name: "Left, Piano Gloss White, Console", config: { entity: LEFT, name: "Left", style: { finish: "gloss_white" }, features: [presets, volume, standby] } },
    { name: "Right, theme, Match", config: { entity: RIGHT, name: "Right", features: [presets, volume, standby] } },
  ]);
})();
