# SVS subwoofer card: what it does

Every behavior has an ID. Each names the check that covers it:

- **browser**: `tests/browser/<page>.html`, run by `python tests/browser/run.py [bundle]` on stand-ins for Home Assistant's elements. Each check's label starts with its ID. The card loads as a module, as Home Assistant loads it, and a check reads the page a moment after an action (`settle()`), as Lit draws in a microtask.
- **unit**: `tests/unit/*.test.ts`, run by Vitest.
- **real HA**: `tests/ui/page_tests.js`, run by `tests/ui/test_card_ui.py` on the real Home Assistant frontend. The test's name is given.
- **real Home Assistant (by hand)**: what no stand-in can show. Check these on a dashboard (see the end).

Checks use only the card's public surface: element tags, config, hass, `data-key`, rendered text, roles and labels, computed styles, and the service calls the card makes. They never read private fields or class names.

The gate: both suites pass on `reference/prototype.js` (the card before the rewrite) and on `dist/svs-subwoofer-card.js`. The prototype had two cards, one for a subwoofer and one for a group with its members; the checks use whichever fits. On the prototype, these are reported as KNOWN, not failures:

| ID | Why |
| --- | --- |
| L-1 | change: a feature with nothing to show takes no place (approved) |
| C-1 | change: one card in the picker, SVS subwoofer (approved) |
| FE-4 | bug: a volume feature outside the card offers Copy from main when a card's volume with the same settings was opened before |
| M-8 | change: without a group, a new card is one subwoofer on its own (approved) |
| K-13 | bug: the driver ring is gray until the next state change when the card gets hass before it is on the page |
| E-5 | change: a finish has no extent of its own (approved) |
| E-6 | change: the Connection badge's name, and each menu's help for the choice made (approved) |
| E-2, PE-4, PE-5 | change: a Subwoofer device field in place of the entity picker (approved) |
| FE-1 | change: the presets settings leave out their defaults, and Style explains the choice made (approved) |
| E-3 | change: the editor leaves out the card's options at their defaults (approved) |
| PE-6 | change: Tap behavior's Expanded view shows or hides the member subwoofers, and When the card loads replaces Show at load (approved) |
| K-14, E-9 | change: every gesture has a menu with the card's own actions, which have names (approved) |
| P-7, S-3, FE-5 | change: the presets and standby mode have Show (Icons, Names, or Icons and names), with an icon for each preset slot and each standby mode (approved) |

Sources: the card as deployed, README.md, the decisions in HANDOFF.md and memory (theme-agnostic, alphabetical subwoofer lists, no legacy aliases), and the owner's feedback in past sessions.

## Card, one subwoofer, browser: card.html

| ID | Behavior |
| --- | --- |
| K-1 | Home Assistant's tile card inside, without the card's own options, with the driver as its picture |
| K-2 | The driver's size follows the volume, over the volume slider's range |
| K-3 | The driver ring: the preset's color, else the volume threshold's color; none when off |
| K-4 | State content shows the preset and the standby mode (Auto, not Auto ON) |
| K-5 | The Connection badge: shown, only when not connected, or hidden; at the driver's bottom right |
| K-6 | The standby mode badge: A, O or T at the driver's bottom left; off by default |
| K-7 | A tap on the driver disconnects a connected subwoofer and reconnects one that is not |
| K-8 | The driver shakes when the preset or volume changes; not with Shake off or reduced motion |
| K-9 | Wrong options are refused with a message |
| K-10 | A new card starts on the group's volume, with presets and volume |
| K-11 | The tile card's size and grid options, and the rows set for the card in a section |
| K-12 | Nothing around the tile card clips it, so its callouts can pass the card's edge |
| K-13 | The ring has its color from the first render, even when the card gets hass before it is on the page |
| K-14 | `icon_tap_action: { action: toggle-connection }` is the card's own tap on the driver (K-7), as when it is not set; any gesture can be set to `toggle-connection` or `view-expanded` |

## Finishes and features style, browser: card.html

| ID | Behavior |
| --- | --- |
| F-1 | Every finish draws (Premium Black Ash, Black Oak, Gloss Black, Gloss White, Fabric, Grille) |
| F-3 | On a finish, the text takes the finish's tone |
| F-4 | Features style. Match: the theme's controls. Flat: a patch of the finish's base color behind each control (each preset key on its own). Console: keys that press in, one color selected or not; Home Assistant's toggles become a slide |
| F-6 | The card's corners are the theme's |
| F-7 | The volume's loupe bezel is of the finish |

## Card with member subwoofers, browser: members.html

| ID | Behavior |
| --- | --- |
| M-1 | The group's card above its member subwoofers, named without what they share (Left, Right); a tap on the card shows or hides them; this browser remembers which; When the card loads Collapsed starts hidden |
| M-2 | With no gesture set to show or hide them, they always show and the card keeps its own tap action |
| M-3 | The finish covers the whole card; its subwoofers are see-through and take its finish and features style, also when they are added to a card without them |
| M-4 | The group's badge shows its member subwoofers together (All connected, 1 of 2 connected, None connected; blue or amber); a tap on its driver reconnects those not connected, or disconnects all; a member's driver acts on that subwoofer |
| M-5 | A group whose member subwoofers disagree shows their range, their presets and M (title Standby mode: Mixed (Auto, On)); its slider spans them and a drag moves them together, keeping their difference |
| M-6 | The subwoofers in the card do not highlight on hover (they are parts of one surface); a card for one subwoofer does |
| M-7 | Wrong member settings are refused with a message |
| M-8 | A new card: the group, with every subwoofer below it, alphabetical by name; without a group, one subwoofer on its own |
| M-9 | The card's Connection badge, driver ring, standby badge and shake settings apply to its member subwoofers |

## Features, browser: features.html

| ID | Behavior |
| --- | --- |
| N-1 | The features' names, and the entities they are offered for (SVS Subwoofer volumes only) |
| P-1 | Presets: one button per preset, in the subwoofer's slot order; Default and Manual left out |
| P-2 | A preset button always loads its preset, even the one shown |
| P-3 | The active preset filled in its color; LOW, MEDIUM and HIGH start green, yellow and red, with volume icons |
| P-4 | The cycle button shows the active preset, with its icon and name unless Show is chosen; a tap loads the next; from Manual, the first; presets_cycle, saved before 2.2.0, still read |
| P-5 | The active key's text reads on its color: dark or white, whichever contrasts more (WCAG) |
| P-6 | A tap on a feature does not reach the cards around it |
| P-7 | Show: Icons (the default), Names, or Icons and names; a preset with no icon of its own has its slot's number (1, 2, 3), Default the restore icon; each key named for assistive technology |
| S-1 | Standby mode as buttons: Auto, Trigger and On, styled like the preset buttons |
| S-2 | The selected mode's text reads on the feature color from the first render |
| S-3 | Show: Names (the default), Icons (A, O and T for Auto, On and Trigger), or Icons and names; each key named for assistive technology |
| V-1 | Volume slider range: the whole -60 to 0 dB, or Slider from and Slider to |
| V-2 | Thresholds: three ranges shown faintly; the filled part in the color of the range it ends in |
| V-3 | A drag sets the volume once, where it ends, and the slider stays there until the subwoofer reports it |
| V-4 | A cancelled drag ends where it was, not at the left end |
| V-5 | The arrow keys move the volume, sent once the keys stop |
| V-6 | While the slider moves, its value shows above it, outside the control (nothing clips it) |
| L-1 | A feature with nothing to show takes no place (it hides itself and its feature row) |

## Editors, browser: editor.html

| ID | Behavior |
| --- | --- |
| E-1 | The tile card's own editor first, then the SVS subwoofer section |
| E-2 | The tile card's editor without the icon and entity options; above it, Subwoofer: Home Assistant's device picker with the SVS devices, saved as the device's volume |
| E-3 | The editor leaves out the card's options at their defaults, and the features' settings at theirs on every subwoofer |
| E-5 | A finish adds Features style and Randomize, with their defaults |
| E-6 | The labels and helpers, word for word; a menu's help says what the choice made does |
| E-7 | The State content picker sees the preset and standby mode |
| E-9 | Each gesture is a menu, Tap behavior and Icon tap behavior shown and the others under Add interaction: Toggle connection (Icon tap's default), Expanded view (Tap's default, on the main subwoofer with member subwoofers), or Home Assistant action, with help for the choice, and Home Assistant's own picker below the last only. A default is not saved; with no action picked, Home Assistant's default is. A card's own action is kept. On single subwoofers, member subwoofers and a group with members; a group with nothing to connect and no member subwoofers keeps Home Assistant's fields |
| E-10 | The SVS subwoofer section carries the integration's icon, in color; the section inside it has none |
| PE-1 | With member subwoofers: the card's options, then SVS subwoofer, with Member subwoofers and its numbered tabs inside it |
| PE-2 | Adding a subwoofer: those not in the card yet, alphabetical by name |
| PE-3 | Duplicate, move and remove a member subwoofer |
| PE-4 | A member subwoofer's tab: Subwoofer with only single subwoofers, then the tile card's editor, saved without type |
| PE-5 | The main Subwoofer field's helper (With Member subwoofers, choose their group subwoofer.), and only there |
| PE-6 | When the card loads (Collapsed or Expanded), only while a gesture shows or hides the member subwoofers |
| FE-1 | The presets feature's settings: shown presets reorderable, each with color and icon; Style (Buttons or Cycle button) and Show, each with its help for the choice made; defaults left out; presets_buttons and presets_cycle, saved before 2.2.0, saved as they are now |
| FE-2 | The volume feature's settings: Slider from, Slider to, thresholds |
| FE-3 | Copy to members on the main volume; Copy from main on a member's; never grayed out |
| FE-4 | Copy from main shows only on a member subwoofer's volume |
| FE-5 | The standby mode feature's settings: Show, Names by default, left out when Names |

## Options saved before version 2.1.0, browser: card.html and editor.html

Temporary: remove with `src/card/convert.ts`.

| ID | Behavior |
| --- | --- |
| O-1 | Old options (finish, pattern, features_style, bluetooth, standby_badge) draw the same as in their groups (style, features_options, badges); the connection badge's old values, show and off, as true and false; members_toggle as Tap behavior, members_open as When the card loads; the presets' style values presets_buttons and presets_cycle as buttons and cycle |
| O-2 | A card with old options says so while the dashboard is edited, naming version 2.1.0 and asking to reload the page first, until it is saved |
| O-3 | Opening the editor puts them in their groups, with their values now, for Save, on member subwoofers too |
| O-4 | Handed back, nothing more changes |

## Wording and registration, browser: feedback.html

| ID | Behavior |
| --- | --- |
| B-1 | The console badge is the GizmoGoody card package's: 🔊 SVS subwoofer card, its version and the repository |
| C-1 | The card picker lists one card, SVS subwoofer (`svs-subwoofer-card`), with a preview and the README link |
| W-1 | No contractions anywhere the card writes text |
| W-2 | The standby mode is written On and Auto, never ON or Auto ON |
| W-3 | The subwoofers below a group are called Member subwoofers |

## Pure parts, unit

| ID | Behavior |
| --- | --- |
| U-1 | Slider range: -60 to 0 dB unless Slider from and Slider to; positions and values convert both ways and clamp |
| U-2 | Thresholds: the color of the range a volume falls in |
| U-3 | Short names: the words the member subwoofers share are left out |
| U-4 | Saved config: only what the user set, without the defaults (the features' included) and the options that do nothing; emptied fields stay out |
| U-5 | Connection targets: reconnect those not connected, else disconnect all |
| U-7 | Gesture menus: each menu's choice, what each saves, and the actions the tile card gets |
| U-8 | Wrong options and values are refused, on the card and on a member subwoofer |
| U-9 | Old options move into their groups; an option already in its group wins; the presets' old style values on the features (temporary) |
| U-10 | Presets have their volume icon, else their slot's number, Default the restore icon; standby modes their letter |
| U-6 | Text on a color: dark or white, whichever contrasts more (WCAG) |

## Real Home Assistant frontend, real HA

Run on the real frontend with the SVS integration at v1.10.2, on both bundles. The gallery is compared with the card as first released (`9f6ea49`); accepted differences are in `tests/ui/accepted_changes.py`.

- control: Home Assistant's tile card editor, hosted the same way
- card shows the driver and the Connection badge (K-1, K-5)
- deployed panel: the group above its two subwoofers, rows hidden until a tap (M-1, M-3, M-4)
- state content: every card shows its preset, and the panel's cards do not highlight on hover (K-4, M-6)
- old options: the editor saves them in their groups, and its section shows the integration's icon (E-10, O-2, O-3)
- state content picker: the editors' states context has the subwoofer attributes (E-7)
- card editor: a removed state content stays removed (E-3)
- card editor: an added feature appears in the list
- panel editor: the card above numbered tabs, duplicate, and edits that stay (PE-1, PE-3, PE-5)
- gesture menus: Toggle connection by default, Home Assistant's own picker for an action (E-9)
- unknown options are errors (K-9)
- volume editor: an emptied field stays empty (E-3)
- volume: a cancelled drag ends where it was, not at the left end (V-4)
- volume: the value callout shows above the slider, and nothing clips it (V-6, K-12)
- volume editor: Copy from main on a row, Copy to members on the main, never grayed out (FE-3)
- interactions: Perform action offers a target, the subwoofer's buttons among them
- connect tap and real click: connected disconnects, disconnected reconnects, groups and rows (K-7, M-4)
- connect tap: a card's own Icon tap behavior is kept
- mixed: the group shows its rows' range, presets and M, and moves them together (M-5)
- console: keys keep one color whether selected or not; preset keys at full strength (F-4)
- presets editor: reordered presets keep their order; Default is left out, with no color or icon of its own (FE-1)
- Subwoofer field: Home Assistant's device picker, saved as the device's volume; single subwoofers on a member's tab (E-2, PE-4)
- standby: the selected mode's text is readable from the first render (S-2)
- readability: every control and the value callout reach 4.5:1 on every finish and style, for six feature colors (P-5)

## Real Home Assistant (by hand)

The stand-ins cannot show how Home Assistant draws, loads images or applies the theme. Check these on a dashboard after each release:

- R-1 Theme corners: the card's finish follows your theme's card corners (`ha-card-border-radius`), and the Flat patches and Console keys follow the feature corners.
- R-2 Hover: a card for one subwoofer highlights on hover like any tile card; with member subwoofers, none does.
- R-3 Finishes: each finish's grain, weave or grille looks right at your card sizes and in light and dark themes; Randomize changes the grain.
- R-4 Console: Home Assistant's own toggles (for example a switch feature) become a slide; the volume's loupe sits in a bezel of the finish.
- R-6 The driver image: it loads at once, its size follows the volume, and it shakes on a preset or volume change.
- R-7 Interactions: Perform action's target picker offers the subwoofer's Reconnect and Disconnect buttons.
- R-8 Inline features: with member subwoofers, the first feature sits in the right half of the card's first row.
- R-9 Tap to connect: a tap on the driver on your dashboard connects or disconnects the subwoofer (or the group's).
