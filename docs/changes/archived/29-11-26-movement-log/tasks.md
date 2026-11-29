# Tasks

Design notes (so the review has the whole picture):

- **Mirrors the sleep log.** `src/movement/` copies the sleep pattern (types, hand-written validation, repository, live-query hook, form, list, entry item) so the two trackers behave the same. Nothing is extracted from `src/sleep/` in this ticket; shared pieces already reused are `ConfirmedRemove`, the date helpers and the note limit from `src/mood/`.
- **Storage.** New table `movementEntries` (`++id, movedAt`) in schema version 7. It joins the backup registry with `since: 7`, so backups from version 6 and older restore with an empty log. Movement does not count towards the Home backup reminder, like sleep.
- **Exercises** are stored as fixed ids (`fullBody`, `legDay`, `coreDay`, `jogging`, `sport`) and shown as "Full body", "Leg day", "Core day", "Jogging", "Sport".
- **Switcher.** A small component in `src/navigation/` made of two links (Sleep, Movement) styled as chips like the 7/30 day toggle, marked `aria-current="page"` on the active one. Links are used, not radios, because choosing one changes the address. It sits at the top of both screens. Each screen keeps its own heading ("Sleep", "Movement"), so the title question from the spec is settled as: no "Routine" title.
- **Routing.** `/routine/movement` is added; `/routine` still redirects to sleep. The bar's current-item rule already covers any address under `/routine`, so it needs no change.
- **Known duplication.** The chip look now exists in three places (emotions, range, exercises). Left as is; a candidate for a later clean-up.

## Group 1: Movement data and storage

Covers: AC 6 (and the rules behind AC 3 to 5)

- [x] `src/movement/exercises.ts`: the five exercise ids as a const list, the `Exercise` type, `isExercise`, `exerciseLabel`
- [x] `src/movement/types.ts`: `MAX_EXERCISES = 3`, `NewMovementEntry` (`movedAt`, `exercises`, optional `note`), `MovementEntry` (adds `id`)
- [x] `src/movement/validation.ts`: `InvalidMovementEntryError`, `validateMovementEntry` (a real moment not in the future, 1 to 3 exercises from the list with no repeats, note trimmed and limited to the mood note length, blank note left out) and `isMovementEntry` for rows read back
- [x] `src/movement/errors.ts`: `MovementEntryNotFoundError`
- [x] `src/movement/repository.ts`: add, update (keeps id, refuses a missing entry, drops a cleared note), list (newest first, damaged rows skipped and reported once, never deleted), delete
- [x] `src/db/db.ts`: declare version 7 with `movementEntries: '++id, movedAt'`, raise `SCHEMA_VERSION` to 7, keep versions 1 to 6
- [x] `src/backup/registry.ts`: register `movementEntries` (`since: 7`, labels "movement entry" / "movement entries", `isValidRow: isMovementEntry`)
- [x] Update test helpers and tests that depend on the schema version: `currentTables` in `tests/helpers/backup.ts` gets a movement argument, the "newer version is refused" test moves to version 8, the db tests expect the new table and an upgrade from version 6 with an empty movement table
- [x] Test `tests/movement/validation.test.ts`: each rule that rejects (future time, no exercise, four exercises, unknown exercise, repeated exercise, long note) with `it.each`, and a blank note left out
- [x] Test `tests/movement/repository.test.ts`: add and list newest first, update keeps id and drops a cleared note, update of a missing entry is refused, delete, a damaged row is skipped and not deleted
- [x] Test `tests/backup/movementEntries.test.ts`: export and restore give the same entries, a version 6 backup restores with an empty log and the rest intact, a damaged movement row refuses the file and leaves the device as it was
- [x] Run checks in order: typecheck → format → lint → build → test (all must pass)

## Group 2: Movement form

Covers: AC 3 (adding), AC 4 (editing)

- [x] `src/movement/format.ts`: `joinExerciseLabels` ("Leg day and Core day"), reusing the date and time helpers from `src/mood/format.ts`
- [x] `src/movement/ExercisePicker.tsx`: checkbox chips in the style of the emotion picker, up to three, the rest switched off at the limit, polite message at the limit
- [x] `src/movement/MovementForm.tsx`: date and time field starting at now (a time left untouched keeps its exact value), the picker, optional note with counter, Save and Cancel, plain error messages, focus moves in on opening, edit mode filled from an entry, "no longer exists" state with Cancel only
- [x] Test `tests/movement/MovementForm.test.tsx`: choosing exercises and saving stores them, the picker stops at three, Save stays off with none chosen and a hint says what to do, a time in the future is explained and nothing is stored, a failed save keeps what was typed
- [x] Test `tests/movement/MovementForm.edit.test.tsx`: the form opens filled, saving keeps the entry's id and an untouched time to the millisecond, an entry deleted meanwhile shows the message with only Cancel
- [x] Run checks in order: typecheck → format → lint → build → test (all must pass)

## Group 3: Movement list and screen

Covers: AC 3, AC 4, AC 5

- [x] `src/movement/useMovementEntries.ts`: live-query hook with loading, ready and error states
- [x] `src/movement/MovementEntryItem.tsx`: exercises, day and time of day, note, Edit and Delete with the shared delete question
- [x] `src/movement/MovementList.tsx`: empty state, calm error message, one form or question at a time, announcements, focus handling like the sleep list
- [x] `src/screens/MovementScreen.tsx`: "Movement" heading, Add entry button, list
- [x] `src/navigation/paths.ts`: add `movement` (`/routine/movement`); `src/App.tsx`: add the route
- [x] Test `tests/movement/MovementList.test.tsx`: empty state, newest first, a damaged row is not shown, unreadable list shows the calm message
- [x] Test `tests/screens/MovementScreen.test.tsx`: add an entry and see it in the list with its exercises, day and time; edit it and see the change; delete it behind the question and see the empty state; Add entry and other actions are off while a form is open
- [x] Test `tests/navigation/paths.test.ts`: Movement sits below Routine; `tests/navigation/current.test.ts`: Routine is current on the movement address
- [x] Run checks in order: typecheck → format → lint → build → test (all must pass)

## Group 4: Routine switcher

Covers: AC 1, AC 2

- [x] `src/navigation/RoutineSwitcher.tsx`: a labelled navigation with two links, Sleep and Movement, styled as chips, the current one marked `aria-current="page"`, each at least 48 px tall
- [x] Show the switcher at the top of `SleepScreen` and `MovementScreen`
- [x] Test `tests/navigation/RoutineSwitcher.test.tsx`: both choices are shown, the current one is marked, choosing Movement from Sleep (and back) changes the screen, and Routine stays current in the bottom bar on both
- [x] Run checks in order: typecheck → format → lint → build → test (all must pass)

### Findings

None yet.
