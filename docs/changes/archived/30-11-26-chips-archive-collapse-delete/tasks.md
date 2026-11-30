# Tasks

### Group 1: Knowing what a chip is used by, and deleting it

- [x] Put the list of where entries use chips (movement entries name exercise chips, downtime entries name an activity chip) in one place in `src/chips/`, shared by the backup repair that already needs it and by the new check. A row counts as using a chip if it names it, even when the row is otherwise damaged, so a chip a recoverable row points at is never deleted.
- [x] Add a live check of which chips of a list are in use, as a hook like the other chip hooks, reading the entry tables so it follows entries as they change. While it is still loading, no chip is treated as unused.
- [x] Add deleting a chip to the chip changes, in one transaction over the chips and every table that can use them, so an entry saved in another tab cannot slip in between. Refuse in plain words a chip that is active ("archive it first"), a chip that an entry uses, and a chip that has already gone. A deleted chip frees its name and its place in the 30-chip limit.

### Group 2: The folded archived list

- [x] Replace the "Archived" heading with a button inside it that folds the archived chips away. Closed, it reads "Archived (3)" and shows no archived chip. Open, it reads "Archived" with no count and shows the slim rows. It starts closed every time the screen opens, is not remembered, works by keyboard, and tells assistive technology whether it is open. With nothing archived there is no button.
- [x] Keep it truthful while closed: archiving or unarchiving updates the count, the announcement still says what happened, and when the last archived chip is unarchived the button goes and focus lands on the chip's Rename as before.

### Group 3: Delete on archived rows

- [x] Give the archived row room for a second action: the name on the left and, on the right, Unarchive and, only when nothing uses the chip, Delete. The actions stay on the name's line when they fit and wrap under it when they do not, so a 320 px screen never cuts anything off. Active rows get no Delete.
- [x] Make Delete ask "Delete this chip? This cannot be undone." inside the row, with Keep and Yes, delete, reusing the shared confirmation control. One question is open at a time, with the other actions off. A failed or refused delete shows a calm message and keeps the question; a chip that turns out to be in use leaves the list as it was.
- [x] After a delete, announce it ("Deleted Yoga."), update the list and the count, and move focus to the Archived button, or to the section heading when that was the last archived chip.

### Group 4: Forms that are already open

- [x] Make the Movement and Downtime forms drop a chosen chip that no longer exists, unless it is one the entry being edited already holds, so a form never stays stuck on a deleted chip it can no longer show or untick.

### Group 5: Tests

- [x] Usage and delete tests: a chip is in use through a movement or a downtime entry (including an entry with several exercises, and a damaged row that names it), unused chips are not, delete works for an unused archived chip and frees its name and place, and it is refused for an active chip, a chip in use and a chip that has gone.
- [x] Screen tests for the folded list: the count shows closed and not open, no archived chip shows while closed, opening and closing work and are announced to assistive technology, the list starts closed on every visit, archiving while closed raises the count, and there is no button when nothing is archived.
- [x] Screen tests for delete: Delete shows only on archived chips nothing uses and never on active chips, the question appears with Keep and Yes, delete, Keep changes nothing, confirming removes the chip and lets its name be added again, the announcement and the focus land as described, a failed delete keeps the question open, and an entry saved meanwhile refuses the delete calmly.
- [x] Tests for the forms and the backup: an open form drops a chosen chip that was deleted, and keeps one that its own entry holds, and a backup made before a delete still restores with its chips and entries.
- [x] Check the layout at 320 px and 360 px in a production preview on a port other than 4173, with the list open, a long name and a Delete shown, and report it if no browser is available to do so.

### Checks

- [x] Run checks in order: typecheck → format → lint → build → test (all must pass)
