# Tasks

### Group 1: Addresses and routing

- [x] In `src/navigation/paths.ts`, add an address per tab below `manageChips` (`/settings/chips/exercises`, `/activities`, `/emotions`), keyed by chip list, and update the stale "exercise and activity chips" comment.
- [x] In `src/App.tsx`, route the bare `manageChips` address to a replace-redirect to the Exercises tab, route the three tab addresses to `ManageChipsScreen`, and send any other address below `manageChips` to Exercises (replace).

### Group 2: The tabs

- [x] Add `src/chips/ChipListTabs.tsx`, modelled on `src/navigation/RoutineSwitcher.tsx`: a nav landmark named "Chip lists" with three equal-width link tabs (LuDumbbell for Exercises, LuBookOpen for Activities, the Mood bar icon for Emotions), `aria-current` on the current one, 48 px tall, same tint, focus ring and small-screen font as the Routine tabs.
- [x] Reuse, do not copy, the tab styling: if it stays the same, extract the shared link-tab look from `RoutineSwitcher` into `src/navigation/` and use it in both.

### Group 3: The screen

- [x] In `src/screens/ManageChipsScreen.tsx`, put the tabs under the heading and intro text and render only the `ChipListSection` of the list named by the address, keyed by list so its Archived list and any open rename or delete question start fresh on each switch.
- [x] Clear the announcement when the tab changes, without an effect that sets state (adjust state during render, as elsewhere in the repo).
- [x] Update the intro text only if it no longer reads right with tabs.

### Group 4: Tests

- [x] Add a test helper in `tests/helpers/` that renders the screen at a given tab address inside routes, so `useParams` works, and move `ManageChipsScreen*.test.tsx` and `ManageChips.trackers.test.tsx` onto it, one tab per test (sections that were checked together are checked per tab).
- [x] Add `tests/chips/ChipListTabs.test.tsx` and extend the screen tests: three tabs with icons and the "Chip lists" landmark, only the chosen list shown, the current tab marked, Exercises default at the bare address with Back returning to the previous page, an unknown address going to Exercises, the Archived list folded after switching, the announcement cleared after switching, and a rename field or delete question discarded on switching.
- [x] Extend `tests/navigation/current.test.ts` so the tab addresses keep Settings current, and check in `tests/screens/EmotionChips.app.test.tsx` (full app) that Settings opens Manage chips on Exercises.
- [x] Check the fit of three icon-and-label tabs at 320 and 360 px in a production preview in headless Chrome on a port other than 4173, with no label cut off or wrapped and tabs at least 48 px tall.

### Checks

- [x] Run checks in order: typecheck → format → lint → build → test (all must pass)
