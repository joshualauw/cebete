# Tasks

### Group 1: Archive wording

- [x] Change every word the user sees from hide to archive: the Archive and Unarchive actions, the "Archived" heading, the announcements ("Archived Sport.", "Unarchived Sport."), the refusal about the last active chip, the list-limit messages ("archived ones included"), the hint under the last active chip, the Settings entry text and the intro of the Manage chips screen.
- [x] Bring the code's own vocabulary in line where it names these actions: the row's archive handler, the repository function that archives and unarchives, and the comments. The stored data keeps its names (the chip's `hidden` flag and the list names), and a short comment on the chip type says the user sees that flag as archived.

### Group 2: Active chip row

- [x] Rebuild the active row in two columns. On the left: the name on its own line (wrapping when long), then Rename and Archive side by side, then the hint for the last active chip. On the right: Move up and Move down as two icon-only chevron buttons, up above down. Their names read "Move Leg day up" and "Move Leg day down", they are at least 48 px tall, and each is off at its end of the list.
- [x] Keep focus working in the new layout: after a move, focus stays on the same chevron (or the other one when the chip reaches an end), after archiving it goes to the section heading, and after unarchiving or renaming it goes to the chip's Rename.

### Group 3: Archived chips

- [x] Replace the archived cards with slim one-line rows: no card, a thin divider between rows, the name on the left (wrapping onto further lines when too long, never cut off) and Unarchive on the right with its icon, at least 48 px tall. The "Archived" heading still shows only while something is archived.

### Group 4: Tests

- [x] Update the existing tests for the new words, button names and messages across the chips, screen, movement, downtime and backup tests, and the repository function that was renamed.
- [x] Add tests for the new layout and wording: Rename and Archive sit together under the name, the chevrons are two icon buttons with the new names and are off at the ends, an archived chip shows only its name and Unarchive, a long name stays whole, and no text on the screen, in the Settings entry or in the announcements says hide, hidden or show again.
- [x] Check the layout at 320 px in a production preview, on a port other than 4173 (that one is yours), and report it if no browser is available to do so.

### Checks

- [x] Run checks in order: typecheck → format → lint → build → test (all must pass)
