# Tasks

Design notes (so the review has the whole picture):

- **Mirrors the movement log.** `src/downtime/` copies the movement pattern (types, hand-written validation, repository, live-query hook, form, list, entry item) so the trackers behave the same. Nothing is extracted from `src/movement/` in this ticket; shared pieces reused are `ConfirmedRemove`, the date helpers and the note limit from `src/mood/`.
- **Storage.** New table `downtimeEntries` (`++id, doneAt`) in schema version 8. It joins the backup registry with `since: 8`, so backups from version 7 and older restore with an empty log. Downtime does not count towards the Home backup reminder, like sleep and movement.
- **Activities** are stored as fixed ids (`reading`, `gaming`, `writing`, `meditation`) and shown as "Reading", "Gaming", "Writing", "Meditation". Exactly one per entry, so the picker is a group of real radio buttons in chip style (like the 7 or 30 day toggle), not checkboxes.
- **Minutes** are a whole number from 1 to 720, required. The field is a plain text input with a numeric keyboard, validated on save, so a typed value never gets silently clamped.
- **Switcher.** A third link, Downtime, is added to the existing `RoutineSwitcher`, and it is shown at the top of the new screen too. Its look is not touched; the restyle is `29-11-26-routine-tabs-restyle`.
- **Routing.** `/routine/downtime` is added; `/routine` still redirects to sleep. The bar's current-item rule already covers any address under `/routine`.
- **Known duplication.** The chip look now exists in four places. Left as is; a candidate for a later clean-up.

## Group 1: Downtime data and storage

Covers: AC 7 (and the rules behind AC 3, 4 and 5)

- [x] `src/downtime/activities.ts`: the four activity ids as a const list, the `Activity` type, `isActivity`, `activityLabel`
- [x] `src/downtime/types.ts`: `MIN_MINUTES = 1`, `MAX_MINUTES = 720`, `NewDowntimeEntry` (`doneAt`, `activity`, `minutes`, optional `note`), `DowntimeEntry` (adds `id`)
- [x] `src/downtime/validation.ts`: `InvalidDowntimeEntryError`, `validateDowntimeEntry` (a real moment not in the future, one activity from the list, minutes a whole number from 1 to 720, note trimmed and limited to the mood note length, blank note left out) and `isDowntimeEntry` for rows read back
- [x] `src/downtime/errors.ts`: `DowntimeEntryNotFoundError`
- [x] `src/downtime/repository.ts`: add, update (keeps id, refuses a missing entry, drops a cleared note), list (newest first, damaged rows skipped and reported once, never deleted), delete
- [x] `src/db/db.ts`: declare version 8 with `downtimeEntries: '++id, doneAt'`, raise `SCHEMA_VERSION` to 8, keep versions 1 to 7
- [x] `src/backup/registry.ts`: register `downtimeEntries` (`since: 8`, labels "downtime entry" / "downtime entries", `isValidRow: isDowntimeEntry`)
- [x] Update test helpers and tests that depend on the schema version: `currentTables` in `tests/helpers/backup.ts` gets a downtime argument, the "newer version is refused" test moves to version 9, the db tests expect the new table and an upgrade from version 7 with an empty downtime table
- [x] Test `tests/downtime/validation.test.ts`: each rule that rejects (future time, no activity, unknown activity, minutes missing, zero, 721, a fraction, long note) with `it.each`, the edges 1 and 720 accepted, and a blank note left out
- [x] Test `tests/downtime/repository.test.ts`: add and list newest first, entries may share a time, update keeps id and drops a cleared note, update of a missing entry is refused, delete, a damaged row is skipped and not deleted
- [x] Test `tests/backup/downtimeEntries.test.ts`: export and restore give the same entries, a version 7 backup restores with an empty log and the rest intact, a damaged downtime row refuses the file and leaves the device as it was
- [x] Run checks in order: typecheck → format → lint → build → test (all must pass)

## Group 2: Downtime form

Covers: AC 3 (adding), AC 4 (the Save rule), AC 5 (editing)

- [x] `src/downtime/format.ts`: how minutes are shown ("45 min", "1 h 30 min" for 90), reusing the date and time helpers from `src/mood/format.ts`
- [x] `src/downtime/ActivityPicker.tsx`: four radio chips in the style of the range toggle, one choice at a time, nothing chosen at first
- [x] `src/downtime/DowntimeForm.tsx`: date and time field starting at now (a time left untouched keeps its exact value), the picker, a minutes field, optional note with counter, Save and Cancel, plain error messages, focus moves in on opening, edit mode filled from an entry, "no longer exists" state with Cancel only; Save stays off until an activity and a whole number of minutes in range are given, and a hint says what to do
- [x] Test `tests/downtime/DowntimeForm.test.tsx`: choosing an activity and minutes and saving stores them, only one activity can be chosen, Save stays off with no activity or no minutes and a hint says what to do, minutes out of range or not whole are explained and nothing is stored, a time in the future is explained, a failed save keeps what was typed
- [x] Test `tests/downtime/DowntimeForm.edit.test.tsx`: the form opens filled, saving keeps the entry's id and an untouched time to the millisecond, an entry deleted meanwhile shows the message with only Cancel
- [x] Run checks in order: typecheck → format → lint → build → test (all must pass)

## Group 3: Downtime list and screen

Covers: AC 2 (the screen opens), AC 3, AC 5, AC 6

- [x] `src/downtime/useDowntimeEntries.ts`: live-query hook with loading, ready and error states
- [x] `src/downtime/DowntimeEntryItem.tsx`: activity, minutes, day and time of day, note, Edit and Delete with the shared delete question
- [x] `src/downtime/DowntimeList.tsx`: empty state, calm error message, one form or question at a time, announcements, focus handling like the movement list
- [x] `src/screens/DowntimeScreen.tsx`: "Downtime" heading, Add entry button, list
- [x] `src/navigation/paths.ts`: add `downtime` (`/routine/downtime`); `src/App.tsx`: add the route
- [x] Test `tests/downtime/DowntimeList.test.tsx`: empty state, newest first, a damaged row is not shown, unreadable list shows the calm message
- [x] Test `tests/screens/DowntimeScreen.test.tsx`: add an entry and see it in the list with its activity, minutes, day and time; edit it and see the change; delete it behind the question and see the empty state; Add entry and other actions are off while a form is open
- [x] Test `tests/navigation/paths.test.ts`: Downtime sits below Routine; `tests/navigation/current.test.ts`: Routine is current on the downtime address
- [x] Run checks in order: typecheck → format → lint → build → test (all must pass)

## Group 4: Third switcher entry

Covers: AC 1, AC 2

- [x] `src/navigation/RoutineSwitcher.tsx`: add Downtime as a third link, after Movement; the look and the current marking stay as they are
- [x] Show the switcher at the top of `DowntimeScreen`
- [x] Update `tests/navigation/RoutineSwitcher.test.tsx`: all three choices are shown, the current one is marked, choosing Downtime from Sleep and Movement (and back) changes the screen, and Routine stays current in the bottom bar on all three
- [x] Run checks in order: typecheck → format → lint → build → test (all must pass)
