# SVS Subwoofer card

A dashboard card and three tile features for SVS subwoofers in Home Assistant, using the [SVS Subwoofer integration](https://github.com/dangerouslaser/svs-subwoofer-ha). The card began as part of [GizmoGoody's fork](https://github.com/GizmoGoody/svs-subwoofer-ha) of that integration and moved here so the integration can stay focused on the subwoofers themselves.

<img src="https://raw.githubusercontent.com/GizmoGoody/svs-subwoofer-card/main/docs/card.png" width="428" alt="The SVS Subwoofer card on Fabric with Console, at dashboard size: a group above its two subwoofers, with the MEDIUM preset selected">

The card needs the SVS Subwoofer integration, version 1.10.0 or later (the version that added subwoofer groups).

## Install

Home Assistant 2026.11 and later include the Marketplace, which replaces HACS. The card needs a Home Assistant version with the Marketplace, or HACS on an older one.

1. Go to **Settings** → **Marketplace**. On the first visit, select **I understand the risks and agree**.
2. Search for **SVS Subwoofer card**.
3. Open it and select **Install**, then **Install** again in the dialog.
4. Reload the browser page (in the Companion app, pull down to refresh).

The Marketplace adds the card to **Settings** → **Dashboards** → **Resources** for you. Installing from the catalog does not need a GitHub connection.

With HACS on an older Home Assistant, open **HACS**, search for **SVS Subwoofer card**, open it, and select **Download**.

If you used the card that was built into the fork of the integration, remove its old resource at `/svs_subwoofer/svs-subwoofer-card.js` from **Settings** → **Dashboards** → **Resources** once you have installed this one.

## Tile features

These add controls to any tile card whose entity belongs to an SVS subwoofer or subwoofer group. Edit a tile card, open **Features**, and add them. Each one finds its entity on the same device, so on a subwoofer group it controls the group.

| Feature | What it does |
|---------|--------------|
| **SVS Subwoofer presets** | One button per preset, lit in that preset's color while it is active. Selecting a button always loads that preset, even the one that is already shown. **Style**: **Buttons** (`buttons`, the default, one per preset) or **Cycle button** (`cycle`, one button showing the active preset; each tap loads the next). **Show** (`show`): **Icons** (`icons`, the default), **Names** (`names`), or **Icons and names** (`both`); the cycle button shows its icon and name unless you choose. Presets appear in the subwoofer's slot order until you reorder them; you can also choose which appear, and each preset's color and icon. Presets named LOW, MEDIUM, and HIGH start as green, yellow, and red, with volume icons; other presets start with their slot's number (1, 2, or 3), and Default with the restore icon. |
| **SVS Subwoofer volume** | A volume slider. **Slider from** and **Slider to** set its range (the full −60 to 0 dB by default), so the volumes you actually use get the whole width of the slider; the driver's size follows the same range. Turn on **Volume thresholds** to split it into three ranges, each with its own color: the track shows the ranges faintly, and the filled part takes the color of the range it ends in. |
| **SVS Subwoofer standby mode** | The standby mode as a row of buttons, styled like the preset buttons. **Show** (`show`): **Names** (`names`, the default), **Icons** (`icons`: A, O, and T for Auto, On, and Trigger), or **Icons and names** (`both`). |

All three take their height, corners, and colors from your theme.

## SVS Subwoofer card

Edit a dashboard, select **Add card**, and search for **SVS Subwoofer**. One card works for a single subwoofer or for a group with its subwoofers below it (see [Member subwoofers](#member-subwoofers)). The card is Home Assistant's tile card: every tile card option works the same way and appears in the same editor. Choose the subwoofer or group under **Subwoofer**, above the tile card's options; the card saves its volume entity, so the driver's size follows it. **State content** can also show the subwoofer's **Preset** and **Standby mode** next to the volume. The features sit below the name in two columns (**Features position**: **Inline**, the default), and the card then takes the section's full width; choose **Bottom** for one column, at the tile card's own width. Below the tile card's options, the **SVS Subwoofer** section adds:

- **Style**:
  - **Finish**: None (theme), Premium Black Ash, Black Oak Real Wood Veneer, Piano Gloss Black, Piano Gloss White, Fabric (a dark speaker cloth), or Grille (a perforated metal speaker grille).
  - **Randomize** draws a new grain (the wood finishes) or new reflections (the gloss finishes, Fabric, and Grille).
  - **Driver ring**: a ring around the driver in the active preset's color, or the volume threshold's color.
  - **Shake when the volume or preset changes**: the driver shakes while the volume slider moves and briefly when a preset loads, harder at a higher volume. It stays still for anyone who has reduced motion turned on.
- **Features**:
  - **Features in title row** (while the features are inline): the first feature sits beside the name, in the collapsed view too. Off by default: every feature is below the name.
  - **Last feature full width** (while the features are inline): a last feature alone in its row takes both columns. On by default.
  - **Features style** (with a finish), the same option with the same values as on The Lampster card:
    - **Match style**: the controls sit on the finish, and it shows through them.
    - **Flat**: each control sits on a patch of the finish's base color, without grain or reflections.
    - **Console** (the default): each control sits in a channel pressed into the panel. The preset and standby buttons are keys that press in (the active one stays pressed), and Home Assistant's own toggles become a slide.
- **Badges**:
  - **Connection badge**: the Bluetooth connection, shown on the driver (the default), only when the subwoofer is not connected, or hidden. On a group with member subwoofers, it shows the group's subwoofers together: all, some, or none connected.
  - **Standby mode badge**: a letter on the driver for the standby mode: A (Auto), O (On), or T (Trigger). On a group with member subwoofers whose subwoofers' modes differ, M (Mixed).
- **Views**: **When the card loads**, and which features show in the compact view (see [Views](#views)).
- **Member subwoofers** (see [Member subwoofers](#member-subwoofers)).

**Tap to connect**: a tap on the driver disconnects a connected subwoofer and reconnects one that is not connected. On a group with member subwoofers, it disconnects every member subwoofer when all are connected, and otherwise reconnects those that are not. To use the tap for something else, set **Icon tap behavior** (under Interactions) to **Home Assistant action** and pick the action. Every interaction under Interactions (Tap, Icon tap, Hold, Icon hold, Double tap, Icon double tap) offers **Toggle connection** and the views (see [Views](#views)).

With every style, a preset or standby button that is not selected is faintly tinted in its color, with the card's text color. The selected one is filled in its color with a white icon and text, as on Home Assistant's own selected buttons, and the color is made darker only as far as white needs to be read. On a yellow, orange or pale color, the icon and text are dark instead, on the exact color.

In place of the tile card's icon, the card shows a subwoofer driver. Its size follows the volume.

```yaml
type: custom:svs-subwoofer-card
entity: number.subwoofer_left_volume
style:
  finish: black_ash       # none (the default), black_ash, black_oak, gloss_black, gloss_white, fabric, grille
  pattern: 7316           # the grain or reflection pattern (Randomize sets it)
features_options:
  title_row: true         # the first feature beside the name; false by default
  last_full_width: false  # true by default
  style: flat             # console (the default), match or flat
badges:
  connection: disconnected  # true (the default), disconnected (only when not connected) or false
  standby: true           # false by default
driver_ring: false        # true by default
vibration: false          # true by default
state_content:
  - state
  - preset
features:
  - type: custom:svs-subwoofer-presets
  - type: custom:svs-subwoofer-volume
    volume_thresholds:
      - below: -30
        color: green
      - below: -15
        color: yellow
      - color: red
  - type: custom:svs-subwoofer-standby
```

### Views

The card has three views, and this browser remembers the view each card was left in:

- **Collapsed**: only the title row (name, state and driver, and the first feature with **Features in title row**).
- **Compact**: the title row and the main subwoofer's features that are turned on under **Show in the compact view** (in the **Views** section, a switch for each feature).
- **Expanded**: every feature, and the member subwoofers.

A tap opens the compact view and a double tap the expanded view; the same again collapses the card. Change them under Interactions: **Tap behavior** and **Double tap behavior** offer **Compact view**, **Expanded view** and **Cycle through the views** (collapsed, compact, expanded, and back), or a Home Assistant action. **When the card loads** (in the **Views** section) sets the view the first time: Collapsed (the default), Compact or Expanded. With no interaction set to a view, the card always shows that view. A tap between the features changes no view.

Until a feature is turned on for it, the compact view shows only the title row; while the dashboard is edited, the card says how to turn one on. While the dashboard is edited, and in the editor's preview, the card starts expanded.

While the subwoofer (or the group) is unavailable, the card is collapsed, and a tap does not open it. Its earlier view is back when the subwoofer is. A member subwoofer that is unavailable on its own does not collapse the card.

### Member subwoofers

Below a group, the card can show the group's subwoofers, all on one surface: the finish covers the whole card. A new card starts this way when you have a subwoofer group. Each member subwoofer has its own name, state content and features; the card's finish and its **Features** options apply to them too.

The editor shows the **Subwoofer** field and the main subwoofer's tile card options first, then the **SVS Subwoofer** section, with **Style**, **Features**, **Badges**, **Views** and **Member subwoofers** (one numbered tab each) inside it. With member subwoofers, choose their group under **Subwoofer**. For a single subwoofer, leave out the member subwoofers.

The member subwoofers show in the expanded view: double tap the card (see [Views](#views)).

When the card is for a group and its subwoofers disagree, the group itself reports Unknown, so the card shows its member subwoofers instead: the state content shows the range of their volumes (for example -20 to -12 dB) and their presets and standby modes (LOW / HIGH), and the standby badge shows M. The volume slider spans their volumes, and dragging it moves every subwoofer by the same amount, so the differences between them stay as they were.

```yaml
type: custom:svs-subwoofer-card
entity: number.subwoofer_both_volume
style:
  finish: fabric
members:
  - entity: number.subwoofer_left_volume
    features:
      - type: custom:svs-subwoofer-volume
  - entity: number.subwoofer_right_volume
    features:
      - type: custom:svs-subwoofer-volume
views:
  card_load: expanded     # collapsed (the default), compact or expanded: the view the first time the card loads
hold_action:
  action: toggle-connection  # the card's own actions: toggle-connection, view-compact, view-expanded, view-cycle
```

## Troubleshooting

### The card asks to be opened and saved

Version 2.1.0 keeps the finish, features style and badges options in groups, and version 2.2.0 saves the connection badge as `true`, `disconnected` or `false`, replaces `members_toggle` and `members_open` with Tap behavior and When the card loads, and saves the presets feature's Style as `buttons` or `cycle`. Cards saved before version 2.2.0 keep working, and show a note saying so while you edit the dashboard. Reload the page once after the update, then for each card open its editor and select **Save**. If **Save** is not available right after the editor opens, the page still has the old version: reload it again. A later version will stop reading the old options.

### The card shows "Custom element does not exist"

- Check that **Settings** → **Dashboards** → **Resources** lists the card as a JavaScript module. The Marketplace adds it when you install the card.
- Reload the browser page once. A dashboard opened before the card was available can keep showing the error until then.
- If your dashboard resources are defined in YAML (`lovelace:` `resource_mode: yaml`), the Marketplace cannot add the resource. Add it yourself:

```yaml
lovelace:
  resources:
    - url: /local/community/svs-subwoofer-card/svs-subwoofer-card.js
      type: module
```

## Development

The card's source is in `src/`, starting at `src/svs-subwoofer-card.ts`. Rollup bundles it with the parts it uses from the shared [GizmoGoody card package](https://github.com/GizmoGoody/gizmogoody-card-package) into `dist/svs-subwoofer-card.js` (`npm ci`, then `npm run build`). Each GitHub release gets the built file attached, and the Marketplace installs it from there.

The card is tested in Home Assistant's real frontend, with the integration's fake subwoofers (two subwoofers and a group of both), on GitHub: the basic test on every push and every Monday (then with the newest Home Assistant that its test package supports, and the integration's newest release), and the detailed test, started by hand, before every stable release. `tests/ui/` holds the tests: the workflow checks out the integration, copies the tests into its `tests` folder, and runs them in headless Chrome. A second job runs the GizmoGoody card package's test on the newest Home Assistant, with stand-in devices (`tests/ui/devices.json`), on every push and every Monday. Screenshots of every finish, in the light and the dark scheme, are kept with each run.

## License

MIT, see [LICENSE](LICENSE).
