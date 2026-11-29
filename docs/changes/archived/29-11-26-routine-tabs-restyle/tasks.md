# Tasks

Design notes (so the review has the whole picture):

- **One component changes.** Only `src/navigation/RoutineSwitcher.tsx` is restyled. It stays a labelled navigation made of three real links with `aria-current="page"` on the current one, so routing, Back and Forward and the screens that show it are untouched. `RangeToggle` and the other chips are not touched.
- **Look.** A full-width row inside the page's normal side padding, with a thin line along its bottom. Each tab takes an equal third (`flex: 1`, may shrink below its label). The icon sits beside the label on one line, never wrapping. The current tab has a coloured underline sitting on that line, bolder text and the main colour; the others are muted and have a transparent underline, so nothing jumps when the current tab changes. No pill, border or fill.
- **Icons.** `LuMoon` (Sleep), `LuDumbbell` (Movement), `LuBookOpen` (Downtime), from the same Lucide set as the bottom bar, decorative (`aria-hidden`).
- **Small phones.** Same approach as the bottom bar: the smaller text and icon on screens narrower than 360 px (`22.5rem`), the normal size above. Tabs are at least 48 px tall.
- **Colours.** Only tokens the theme tests already cover (muted text on the page surface, the main colour's text on it), so no new contrast pair is introduced.
- **What tests can and cannot prove.** Tests cover the structure: three links with their labels and addresses, decorative icons, the current marking. The real fit on a narrow screen cannot be proven in jsdom, so Group 2 checks it in a production preview, on a port other than 4173 (that one is the user's own preview).

## Group 1: Tab row with icons

Covers: AC 1, 2, 3, 5 (and the structure behind AC 4)

- [x] `src/navigation/RoutineSwitcher.tsx`: give each tracker an icon (`LuMoon`, `LuDumbbell`, `LuBookOpen`) and render the links as tabs: full-width row with a thin bottom line, equal thirds that may shrink, icon beside the label on one line, at least 48 px tall, muted text, transparent underline; the current tab (by `aria-current`) gets the coloured underline, bolder text and the main colour; inset keyboard focus ring; smaller text and icon under `22.5rem`
- [x] Update `tests/navigation/RoutineSwitcher.test.tsx`: each of the three tabs is still a link with its label as its name and its own address, each has one decorative icon (hidden from assistive technology), exactly one tab is current and it follows the screen, and tapping a tab still opens that tracker
- [x] Run checks in order: typecheck → format → lint → build → test (all must pass)

## Group 2: Fit on a small phone

Covers: AC 4, AC 6

- [x] Build the app and open a production preview on a free port (not 4173), then check the Routine screens at 320 px, 360 px and a normal phone width: all three tabs on one line, no label cut off or wrapped, the row inside the page padding, the current tab clearly marked; adjust the text and icon sizes only if one of these fails
- [x] Check that the 7 or 30 day toggle on Home still looks as before, and stop the preview server when done
- [x] Run checks in order: typecheck → format → lint → build → test (all must pass)
