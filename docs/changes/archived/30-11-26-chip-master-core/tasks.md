# Tasks

### Group 1: Chip data and storage

- [x] Add a `src/chips/` module with the chip shape (stable string id, which list it belongs to, label, position, hidden flag), the two list names (exercise, activity), a guard that checks a stored row is a well-formed chip, and the default chips. A default's id is the value entries store today (`legDay`, `reading`, and so on), so existing entries already point at their chip and need no rewrite.
- [x] Add schema version 9 in `src/db/db.ts`: a `chips` table, seeded with the defaults when the database is created and again by the version 9 upgrade for every older device. Raise `SCHEMA_VERSION` to 9 and leave versions 1 to 8 declared. Seeding never runs on a plain reopen, so a hidden or renamed default is never restored.

### Group 2: Reading and checking chips

- [x] Add reading helpers in `src/chips/`: list a list's chips in order, a live hook that reports loading, ready or error like the entry hooks do, the chips a picker should offer (the active ones, plus any hidden chip the entry being edited already uses), and a label lookup that falls back to the stored id if a chip is somehow missing.
- [x] Add the write-time check in `src/chips/`: the chosen ids must exist, and must be active unless the entry being edited already uses them. It runs inside the same transaction as the save.

### Group 3: Movement on chips

- [x] Movement data: exercises become chip ids (plain strings). Validation keeps the count, no-repeat and note rules, and drops the fixed list. `addMovementEntry` and `updateMovementEntry` use the write-time check and refuse unknown or hidden chips with today's "Choose exercises from the list." message. Remove `exercises.ts`.
- [x] Movement screens: the exercise picker, the form, the list, the entry card and the joined wording read chips live and show current labels. A hidden chip an entry already uses stays visible and chosen while editing.

### Group 4: Downtime on chips

- [x] Downtime data: the activity becomes a chip id, with the same validation and write-time check as movement. Remove `activities.ts`.
- [x] Downtime screens: the activity picker, the form, the list and the entry card read chips live and show current labels, with the same hidden-chip behaviour.
- [x] Mood source lines in `src/routine/sources.ts` read the current chip labels for movement and downtime entries.

### Group 5: Backup

- [x] Register the `chips` table in the backup (first in version 9, row check from the chip guard). An older backup restores with the default chips: make parsing give an absent table its upgrade, so a missing chips table is filled with the defaults instead of left empty.
- [x] After parsing, any chip id used by an entry but missing from the chips becomes a hidden chip, so no entry is lost. Leave chips out of the "N entries saved or restored" counts and messages.

### Group 6: Tests

- [x] Database tests: a new database holds the defaults in order; versions 7 and 8 upgrade and keep their entries unchanged with the defaults added; a reopen does not reseed and keeps a hidden or renamed default; running the upgrade twice changes nothing.
- [x] Chips tests: the reading helpers, the picker offer list (hidden chips only when already used), the label fallback, and the write-time check for unknown, hidden and already-used chips.
- [x] Update and extend the movement and downtime tests: validation, repository (add and update with hidden and unknown chips), pickers, forms, lists and cards show a renamed label and a hidden chip, and a hidden chip is not offered when adding. Update the mood source line tests.
- [x] Update and extend the backup tests: the registry test for the new table, the export and restore round trip with chips, a version 7 or 8 backup restoring with defaults and the right entries, a backup with a malformed chip row refused with nothing changed, an entry with an unknown chip id restoring with a hidden chip, and chips not appearing in the counts or messages.

### Checks

- [x] Run checks in order: typecheck → format → lint → build → test (all must pass)
