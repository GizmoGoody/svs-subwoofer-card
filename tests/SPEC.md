# SVS Subwoofer card: what it does

Every behavior has an ID. Each names the check that covers it:

- **browser**: `tests/browser/<page>.html`, run by `python tests/browser/run.py [bundle]` on stand-ins for Home Assistant's elements. Each check's label starts with its ID. The card loads as a module, as Home Assistant loads it, and a check reads the page a moment after an action (`settle()`), as Lit draws in a microtask.
- **unit**: `tests/unit/*.test.ts`, run by Vitest.
- **real HA**: `tests/ui/svs_tests.js`, run by `tests/ui/test_card_ui.py` on the real Home Assistant frontend with the integration's own fake subwoofers, on the Home Assistant its test package pins. The test's name is given.
- **newest HA**: `tests/ui/page_tests.js`, run by the card package's `card-ui.yml` on the newest Home Assistant, with the package's stand-in integration adding the devices in `tests/ui/devices.json`: the package's standard checks (the views, the editor's save, the device field), the features, the member subwoofers, the badges, and the gallery's readability.
- **real Home Assistant (by hand)**: what no stand-in can show. Check these on a dashboard (see the end).

Checks use only the card's public surface: element tags, config, hass, `data-key`, rendered text, roles and labels, computed styles, and the service calls the card makes. They never read private fields or class names.

The gate: every page passes on `dist/svs-subwoofer-card.js`, with the GizmoGoody card package's stand-ins and runner. `standard.html` runs the package's standard checks (see Standard checks). The card's look is compared with its last release (v3.1.0) in the real Home Assistant tests: a picture that differs on purpose is listed in `window.svsExpectedDifferences` in `tests/ui/svs_tests.js`, with the reason.

Sources: the card as deployed, README.md, the decisions in HANDOFF.md and memory (theme-agnostic, alphabetical subwoofer lists, no legacy aliases), and the owner's feedback in past sessions.

## Card, one subwoofer, browser: card.html

| ID | Behavior |
| --- | --- |
| K-1 | Home Assistant's tile card inside, without the card's own options, with the driver as its picture |
| K-2 | The driver's size follows the volume, over the volume slider's range |
| K-3 | The driver ring: the preset's color, else the volume threshold's color; none when off |
| K-4 | State content shows the preset and the standby mode (Auto, not Auto ON) |
| K-5 | The Connection badge: shown, only when not connected, or hidden (never shown); at the driver's bottom right; an icon without a circle (the card package's icon badge) |
| K-6 | The standby mode badge: A, O or T at the driver's bottom left; off by default; the letter in a dark gray circle (Home Assistant's dark gray, 18 px) with a 2 px ring in the card's or the finish's color, the letter white or black as reads better |
| K-7 | A tap on the driver disconnects a connected subwoofer and reconnects one that is not |
| K-8 | The driver shakes when the preset or volume changes; not with Shake off or reduced motion |
| K-9 | Wrong options are refused with a message that names the allowed values |
| K-10 | A new card starts on the group's volume, with presets and volume, inline (the default, so not saved) |
| K-11 | The tile card's size and columns, as many rows as its content takes, and the rows set for the card in a section |
| K-12 | Nothing around the tile card clips it, so its callouts can pass the card's edge |
| K-13 | The ring has its color from the first render, even when the card gets hass before it is on the page |
| K-14 | `icon_tap_action: { action: toggle-connection }` is the card's own tap on the driver (K-7), as when it is not set; any interaction can be set to `toggle-connection`, `view-compact`, `view-expanded` or `view-cycle` |
| K-16 | The features' places while they are inline: below the name in two columns, a last one alone in its row across both (Last feature full width, on by default) or in the first; with Features in title row (off by default), the first feature of the view beside the name, and the first in the list there in the collapsed view too. A feature with nothing to show takes no place. At the bottom: Home Assistant's one column |
| K-15 | The default layout: the features inline (`features_position: inline`), on the card and its member subwoofers, at the section's full width (`getGridOptions`: 12 columns, and no fewer) in every view; a card set to bottom, or vertical, keeps the tile card's own columns (with member subwoofers: M-10) |

## Finishes and features style, browser: card.html

| ID | Behavior |
| --- | --- |
| F-1 | Every finish draws (Premium Black Ash, Black Oak, Gloss Black, Gloss White, Fabric, Grille) |
| F-3 | On a finish, the text takes the finish's tone |
| F-4 | Features style. Match: the theme's controls. Flat: a patch of the finish's base color behind each control (each preset key on its own). Console: keys that press in, the selected one filled in its color with no gradient over the fill, its text as P-5, a shadow at its edges showing it pressed in; Home Assistant's toggles become a slide |
| F-6 | The card's corners are the theme's, never rounder than half the title row, the same in every view (STD-13) |
| F-8 | Text a control shows as disabled reads on the finish: black or white at 38%, by the finish's tone (STD-17) |
| F-9 | The gray of a Not connected badge suits the finish, dark or light, whatever the theme, on member subwoofers too (members.html) |
| F-7 | The volume's loupe bezel is of the finish |

## Card with member subwoofers, browser: members.html

| ID | Behavior |
| --- | --- |
| M-1 | The group's card above its member subwoofers, named without what they share (Left, Right); they show in the expanded view (VW-3) |
| M-3 | The finish covers the whole card; its subwoofers are see-through and take its finish and features style, also when they are added to a card without them |
| M-4 | The group's badge shows its member subwoofers together (All connected, 1 of 2 connected, Not connected; blue, amber or gray); a tap on its driver reconnects those not connected, or disconnects all; a member's driver acts on that subwoofer |
| M-5 | A group whose member subwoofers disagree shows their range, their presets and M (title Standby mode: Mixed (Auto, On)); its slider spans them and a drag moves them together, keeping their difference |
| M-6 | The subwoofers in the card do not highlight on hover (they are parts of one surface); a card for one subwoofer does |
| M-7 | Wrong member settings are refused with a message |
| M-8 | A new card: the group, with every subwoofer below it, alphabetical by name; without a group, one subwoofer on its own |
| M-10 | A card with member subwoofers takes 12 columns, and no fewer while the features of any of its subwoofers are inline |
| M-11 | While the group is unavailable, the card is collapsed (VW-11), its badge says Not connected, and a tap on its driver still reconnects; a member subwoofer that is unavailable on its own does not collapse the card |
| M-12 | Features in title row and Last feature full width apply to the member subwoofers too, each while its own features are inline |
| M-13 | One pair of corners for the whole card, also with a theme rounder than the title row can show |
| M-9 | The card's Connection badge, driver ring, standby badge and shake settings apply to its member subwoofers |

## Views, browser: views.html

| ID | Behavior |
| --- | --- |
| VW-1 | When the card loads is Collapsed by default: the title row only, no member subwoofers, and no features but the first beside the name with Features in title row |
| VW-2 | A tap opens Compact: the main subwoofer's features with Show in the compact view turned on, without the member subwoofers; a second tap collapses the card |
| VW-3 | A double tap opens Expanded: every feature and the member subwoofers; a second double tap collapses the card |
| VW-4 | A tap between the features changes no view |
| VW-5 | This browser remembers the view; what it saved before the views ("1" or "0") is not read, and the card loads as When the card loads says |
| VW-6 | A card without member subwoofers has the views too |
| VW-7 | With no interaction that changes the view, the card shows When the card loads, whatever was left, and a tap does the action set |
| VW-8 | In the editor's preview and while the dashboard is edited, the card starts Expanded |
| VW-9 | While the dashboard is edited, a card that opens Compact, on some interaction or when the card loads, and has features but none turned on for it says how to turn one on (Home Assistant's alert); not once a feature is turned on, nor when nothing opens Compact; with old options too, one note says both |
| VW-10 | When the card loads can be Compact: the features turned on for it, without the member subwoofers |
| VW-11 | While the subwoofer (or group) is unavailable, the card is collapsed and no view action opens it; its view is back with it, and is the one this browser remembers (STD-16) |

## Features, browser: features.html

| ID | Behavior |
| --- | --- |
| N-1 | The features' names, and the entities they are offered for (SVS Subwoofer volumes only) |
| P-1 | Presets: one button per preset, in the subwoofer's slot order; Default and Manual left out |
| P-2 | A preset button always loads its preset, even the one shown |
| P-3 | The active preset filled in its color (made darker only as far as white text needs, or exact under dark text), the others faintly tinted in theirs; LOW, MEDIUM and HIGH start green, yellow and red, with volume icons |
| P-4 | The cycle button shows the active preset, with its icon and name unless Show is chosen; a tap loads the next; from Manual, the first; presets_cycle, saved before 2.2.0, still read |
| P-5 | As on every GizmoGoody card: the keys that are not selected have the card's text color; the selected key has white icons and text on its color made darker only as far as white needs for 4.5:1, or, on a yellow, orange or pale color, dark ones on the exact color, on dark finishes too (the card package's fillKeys, `--key-fill` and `--key-text`) |
| P-6 | A tap on a feature does not reach the cards around it |
| P-8 | A feature's wrong setting is refused with a message that names the allowed values |
| P-7 | Show: Icons (the default), Names, or Icons and names; a preset with no icon of its own has its slot's number (1, 2, 3), Default the restore icon; each key named for assistive technology |
| S-1 | Standby mode as buttons: Auto, Trigger and On, styled like the preset buttons |
| S-2 | The selected mode's icon and text follow P-5 and read on its fill (4.5:1) from the first render; the others have the card's text color |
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
| E-1 | The Subwoofer field and the tile card's own editor first, then the SVS Subwoofer section, with Style, Features (with inline features or a finish), Badges, Views and Member subwoofers inside it (the card package's editor parts: one editor, no editor element of the card's own inside it) |
| E-2 | The tile card's editor without the icon and entity options; above it, Subwoofer: Home Assistant's device picker with the SVS devices, saved as the device's volume |
| E-3 | The editor leaves out the card's options at their defaults, and the features' settings at theirs on every subwoofer |
| E-5 | A finish adds Features style (Console by default), in the Features section, and Randomize, with their defaults |
| E-6 | The labels and helpers, word for word; a menu's help says what the field is for, then what the choice made does (the card package's menus: Features style, Show and Connection badge) |
| E-7 | The State content picker sees the preset and standby mode |
| E-9 | Each interaction is a menu (the card package's): those with a default shown (Tap behavior: Compact view, Double tap behavior: Expanded view, Icon tap behavior: Toggle connection), the others under Add interaction. The card's actions, then Home Assistant action, with help for the choice, and Home Assistant's own picker below the last only. A default is not saved; with no action picked, Home Assistant's default is. A card's own action is kept. Toggle connection is offered only with a connection to toggle; a member subwoofer's menus offer Toggle connection only (it has no view of its own); Expanded view's help names the member subwoofers when the card has them |
| E-11 | Features in title row and Last feature full width, in the Features section, only while the features of the card or a member subwoofer are inline; their help says the member subwoofers follow; Collapsed's help names the first feature with Features in title row; left out at their defaults |
| E-10 | The SVS Subwoofer section carries the integration's icon, in color; the sections inside it have none |
| PE-1 | With member subwoofers: the card's options, then SVS Subwoofer, with Style, Features (with inline features or a finish), Badges, Views, and Member subwoofers and its numbered tabs, inside it; Style starts collapsed and Member subwoofers open |
| PE-2 | Adding a subwoofer: those not in the card yet, alphabetical by name |
| PE-3 | Duplicate, move and remove a member subwoofer |
| PE-4 | A member subwoofer's tab: Subwoofer with only single subwoofers, then the tile card's editor, saved without type |
| PE-5 | The main Subwoofer field's helper (With Member subwoofers, choose their group subwoofer.), and only there |
| PE-6 | When the card loads (Collapsed by default, Compact or Expanded), in the Views section, always shown and kept, also with no interaction that changes the view (the card then always shows that view); Collapsed is left out |
| FE-1 | The presets feature's settings: shown presets reorderable, each with color and icon; Style (Buttons or Cycle button) and Show, each with its help for the choice made; defaults left out; presets_buttons and presets_cycle, saved before 2.2.0, saved as they are now |
| FE-2 | The volume feature's settings: Slider from, Slider to, thresholds |
| FE-3 | Copy to members on the main volume; Copy from main on a member's; never grayed out |
| FE-4 | Copy from main shows only on a member subwoofer's volume |
| FE-5 | The standby mode feature's settings: Show, Names by default, left out when Names |
| FE-6 | Show in the compact view: a switch for each of the main subwoofer's features, by its name, Home Assistant's own included, in the Views section: saved in the feature as `views.compact`, left out when off; the features' own settings do not have it, and keep it as it was |

## Options saved before version 2.1.0, browser: card.html and editor.html

Temporary: remove with `src/card/convert.ts`.

| ID | Behavior |
| --- | --- |
| O-1 | Old options (finish, pattern, features_style, bluetooth, standby_badge) draw the same as in their groups (style, features_options, badges); the connection badge's old values, show and off, as true and false; members_toggle as Tap behavior, members_open as When the card loads; the presets' style values presets_buttons and presets_cycle as buttons and cycle |
| O-2 | A card with old options says so while the dashboard is edited, naming version 2.1.0 and asking to reload the page first, until it is saved (with the compact view's note, one note: VW-9) |
| O-3 | Opening the editor puts them in their groups, with their values now, for Save, on member subwoofers too |
| O-4 | Handed back, nothing more changes |

## Wording and registration, browser: feedback.html

| ID | Behavior |
| --- | --- |
| B-1 | The console badge is the GizmoGoody card package's: 🔊 SVS Subwoofer card, its version and the repository |
| C-1 | The card picker lists one card, SVS Subwoofer (`svs-subwoofer-card`), with a preview and the README link |
| W-1 | No contractions anywhere the card writes text |
| W-2 | The standby mode is written On and Auto, never ON or Auto ON |
| W-3 | The subwoofers below a group are called Member subwoofers |

## Standard checks, browser: standard.html

The GizmoGoody card package's checks every card takes (STD-1 to STD-17); none is left out.

## Pure parts, unit

| ID | Behavior |
| --- | --- |
| U-1 | Slider range: -60 to 0 dB unless Slider from and Slider to; positions and values convert both ways and clamp |
| U-2 | Thresholds: the color of the range a volume falls in |
| U-3 | Short names: the words the member subwoofers share are left out |
| U-4 | Saved config: only what the user set, without the defaults (the features' included, and the tile card's own that Home Assistant's form sends) and the options that do nothing; a member subwoofer's own badges stay; emptied fields stay out; the features inline (the card's default) left out, bottom kept |
| U-5 | Connection targets: reconnect those not connected, else disconnect all |
| U-7 | Interactions: only they change the view; Toggle connection only with a connection; the defaults; a misspelled action of the card, and a view on a member subwoofer, are refused |
| U-8 | Wrong options and values are refused, naming the allowed values, in every group, outside the groups, on a member subwoofer and in the features' settings |
| U-9 | Old options move into their groups; an option already in its group wins; the presets' old style values on the features (temporary) |
| U-10 | Presets have their volume icon, else their slot's number, Default the restore icon; standby modes their letter |
| U-11 | The default layout: the features inline unless set, on the card and its member subwoofers |
| U-13 | Features in title row and Last feature full width: what each view's tile gets, on member subwoofers too, and when they are saved |
| U-12 | What opens the compact view: When the card loads, or an interaction (VW-9) |

## Real Home Assistant frontend, real HA

Run on the real frontend with the SVS integration at v1.10.2: the basic test on every push and every Monday (then with the newest Home Assistant that its test package supports, and the integration's newest release), the detailed test by hand (Run workflow, level detailed) before every stable release. Every check below runs in both, except those marked detailed. Every card there loads Expanded unless the test names its views, so the tests reach the features. The gallery is compared with the card's last release (v3.1.0), with Features in title row on, as that release always drew it; pictures that differ on purpose are listed in `window.svsExpectedDifferences`.

- control: Home Assistant's tile card editor, hosted the same way
- card shows the driver and the Connection badge (K-1, K-5)
- size: features inline (the default) take the section's full width in every view; bottom and vertical keep the tile card's (K-15)
- features' places: below the name in two columns, or the first beside it and 36 px high, on a member subwoofer too (K-16, M-12)
- card editor: the features inline by default, and bottom kept when chosen (K-15, U-4)
- deployed panel: Collapsed at load; a real click opens Compact, a real double click Expanded with the rows (VW-1, VW-2, VW-3, M-1, M-3, M-4)
- state content: every card shows its preset, and the panel's cards do not highlight on hover (K-4, M-6)
- old options: the editor saves them in their groups, and its section shows the integration's icon (E-10, O-2, O-3)
- state content picker: the editors' states context has the subwoofer attributes (E-7)
- card editor: a removed state content stays removed (E-3)
- card editor: an added feature appears in the list
- panel editor: the card above numbered tabs, duplicate, and edits that stay (PE-1, PE-3, PE-5)
- interaction menus: Toggle connection and the views by default, Home Assistant's own picker for an action (E-9)
- unknown options are errors (K-9)
- volume editor: an emptied field stays empty (E-3)
- volume: a cancelled drag ends where it was, not at the left end (V-4)
- volume: the value callout shows above the slider, and nothing clips it (V-6, K-12)
- volume editor: Copy from main on a row, Copy to members on the main, never grayed out (FE-3)
- interactions: Perform action offers a target, the subwoofer's buttons among them
- connect tap and real click: connected disconnects, disconnected reconnects, groups and rows (K-7, M-4)
- connect tap: a card's own Icon tap behavior is kept
- mixed: the group shows its rows' range, presets and M, and moves them together (M-5)
- console: as on the Prusa card, the selected key filled in its color and pressed in, its icon and text white or dark as they read, the others' in the card's text color (F-4, P-5)
- presets editor: reordered presets keep their order; Default is left out, with no color or icon of its own (FE-1)
- Subwoofer field: Home Assistant's device picker, saved as the device's volume; single subwoofers on a member's tab (E-2, PE-4)
- standby: the selected mode's text is readable from the first render (S-2)
- readability (detailed): every control and the value callout reach 4.5:1 on every finish and style, for six feature colors (P-5)
- drawn readability: every gallery card's text reaches 4.5:1 against the picture drawn behind it, every layer included (the card package's check) (P-5)

## Real Home Assistant (by hand)

The stand-ins cannot show how Home Assistant draws, loads images or applies the theme. Check these on a dashboard after each release:

- R-1 Theme corners: the card's finish follows your theme's card corners (`ha-card-border-radius`), up to half the title row's height, and the Flat patches and Console keys follow the feature corners.
- R-2 Hover: a card for one subwoofer highlights on hover like any tile card; with member subwoofers, none does.
- R-3 Finishes: each finish's grain, weave or grille looks right at your card sizes and in light and dark themes; Randomize changes the grain.
- R-4 Console: Home Assistant's own toggles (for example a switch feature) become a slide; the volume's loupe sits in a bezel of the finish.
- R-6 The driver image: it loads at once, its size follows the volume, and it shakes on a preset or volume change.
- R-7 Interactions: Perform action's target picker offers the subwoofer's Reconnect and Disconnect buttons.
- R-8 Features in title row: turned on, the first feature sits in the right half of the first row of the card and of each member subwoofer; off, every feature is below the name.
- R-9 Tap to connect: a tap on the driver on your dashboard connects or disconnects the subwoofer (or the group's).
