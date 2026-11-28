# Tasks

### Group 1: Sleep data, storage and backup

Nothing is visible yet; the app runs exactly as before. Covers: the rules behind AC 6, the data side of AC 7 and AC 8.

- [x] Add the sleep module's types in `src/sleep/`: an entry with an id, a bed time, a wake-up time and an optional note, plus the note limit (the same as the mood note) and the 24-hour maximum.
- [x] Add the time-asleep calculation (real elapsed time, from the two timestamps) and its wording, such as "7 h 30 min".
- [x] Add validation that returns a clean copy of an entry and explains each broken rule in plain words: wake-up after bed time, wake-up not in the future, at most 24 hours, note length, blank note left out. Add a check that tells whether a stored row is a complete, valid entry.
- [x] Add the repository: add, update, list (newest first by wake-up time) and delete. Adding and editing refuse an entry that overlaps another one, in the same transaction as the write; an entry may start exactly when another ends, and an edit ignores its own old row. An entry that is gone is never recreated on edit. Damaged rows are left out of the list, never deleted, and reported once.
- [x] Add the live-query hook with loading, ready and error states, in the same way as the mood entries.
- [x] Raise the database to version 6 with a sleep table listed by wake-up time. Keep versions 1 to 5 declared, and update the existing version expectations in the tests.
- [x] Join the backup registry (first existing in version 6, its labels, and its row check), so that older backups restore with no sleep entries and an older app still refuses a newer backup.
- [x] Write tests: time asleep and its wording, validation (each rule and the boundaries), the repository (add, edit, list order, overlap, touching entries, 24 hours, gone entry, damaged rows), the database upgrade from version 5 with an empty sleep table and existing data untouched, and the backup (registry covers every table, export and restore round trip, an older backup restoring with an empty log).
- [x] Run checks in order: typecheck → format → lint → build → test (all must pass)

### Group 2: The sleep screen with the list and the add form

The sleep screen works at its own address, `/routine/sleep`, with no bar item yet. Covers: AC 1, 2, 3, 6, 8.

- [x] Add the list: nothing while loading, a friendly empty state, a muted message when entries cannot be loaded, and entries newest first, each showing its date, "bed → wake", the time asleep and the note if any. Reuse the date helpers from the mood module.
- [x] Add the form: bed time, wake-up time and an optional note with a length counter. Wake-up starts at the moment of opening and bed time at yesterday 23:00, both changeable, and the time asleep is shown live from the two times. A time the user did not change is kept exactly, and an untouched wake-up is stamped when saving. Rejected entries show the plain-words reason and everything typed stays; a failed save shows a calm message. Focus moves into the form on opening and back to the opener on closing, and controls are at least 48 px tall.
- [x] Add the screen with the "Add entry" button and the list, add the sleep address to the paths, and add the route in the app.
- [x] Write tests: the empty, loading and error states, the list order and the shown wording, the form defaults, the live time asleep, saving with and without a note, each rejection reason shown, a failed save keeping the typed values, the entry still there after the screen is rendered again, and the new route.
- [x] Run checks in order: typecheck → format → lint → build → test (all must pass)

### Group 3: Editing and deleting

Covers: AC 4, 5.

- [x] Add editing in place: the same form, titled "Edit entry" and filled with the entry's values, saving keeps the entry's identity and moves it where its wake-up time places it, and a cleared note is removed. If the entry was deleted meanwhile, the form says so and offers only Cancel.
- [x] Add deleting with the inline question ("Delete this entry? This cannot be undone.") with Keep and Yes, delete, reusing the shared confirmed-remove control. A failed delete shows a calm message and keeps the question. Deletes and saves are announced politely.
- [x] Keep one form at a time: while a form is open, Add entry and the other Edit actions are off, and buttons are off while saving or deleting.
- [x] Write tests: editing (values filled, changed times reorder the list, cleared note, overlap refused, entry gone), deleting (confirm, keep, failure), the announcements, and the one-form-at-a-time rule.
- [x] Run checks in order: typecheck → format → lint → build → test (all must pass)
