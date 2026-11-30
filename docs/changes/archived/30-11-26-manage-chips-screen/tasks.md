# Tasks

### Group 1: Chip rules and changes

- [x] Add the chip rules in `src/chips/`: the label limits (at most 24 characters, trimmed, not blank), the list limit (30 chips, hidden ones included), and a plain-words error type that says which rule was broken. A label must be unique within its list ignoring case, hidden chips included, and a chip renamed to its own name (or just a change of case) is allowed.
- [x] Add the changes the screen needs to the chips repository, each one in a single transaction that re-reads the list so it never works from stale data: add a chip (new id, joins the end of its list), rename, move up or down by swapping with the neighbouring active chip, hide, and show again. Hiding the last active chip of a list is refused, and a chip that has gone is reported calmly.

### Group 2: The screen and its address

- [x] Add the Manage chips address under Settings and its route, and make sure the Settings item in the bottom bar stays current on it, like any address below a section.
- [x] Add a "Manage chips" entry to Settings, between Backup and About: a short line saying what it is for, and a link to the screen.
- [x] Add the Manage chips screen: its own heading, a link back to Settings, a polite announcement area, and one section for exercises and one for activities. While a list loads nothing is shown, and if it cannot be read a muted message appears.

### Group 3: Managing one list

- [x] Build the list section: the active chips in order, each with its label, Rename, Move up, Move down and Hide, all named after the chip. Move up is off on the first chip and Move down on the last. Hide is off on the last active chip, with a short hint saying why.
- [x] Rename in place: the label becomes a field with Save and Cancel, saves on Save, explains a refused label in plain words and keeps what was typed, and returns focus to the chip's Rename when it closes.
- [x] Add a chip: a field and an Add button under the list. A refused label is explained and kept in the field. When the list is full, Add is off and a calm message says the limit has been reached.
- [x] Hidden chips: below the active ones, under a quiet "Hidden" heading shown only when there are hidden chips, each with a "Show again" action.
- [x] Announce each change politely (added, renamed, moved, hidden, showing again), show a calm message when a change fails to save and leave the list as it was, keep focus where the user is after a move, hide or show, and make every control at least 48 px tall with labels that fit on one line down to 320 px.

### Group 4: Open forms

- [x] Make the Movement and Downtime pickers keep a chip the user has already chosen in the open form on offer, even if it is hidden elsewhere meanwhile, so it can still be taken back. A rename shows in the form at once.

### Group 5: Tests

- [x] Rules and repository tests: label checks (blank, too long, same name in another case, hidden chip's name, own name), the 30-chip limit, add (end of list, unique ids), rename, move (ends of the list, with a hidden chip in between), hide (including the last active chip), show again, and a chip that is gone.
- [x] Screen tests: Settings shows the entry and the link opens the screen, the bottom bar keeps Settings current, both sections list the defaults, and add, rename, move, hide and show again each work with their announcement. A refused label, the full list, the last active chip and a failed save show their messages.
- [x] Tests that join the screen to the trackers: a chip added here appears in the Movement and Downtime forms, a rename shows on the form and on past entries, a move changes the order the form offers, a hidden chip is no longer offered while past entries still show it, and showing it again brings it back. An open form keeps a chosen chip that gets hidden.

### Checks

- [x] Run checks in order: typecheck → format → lint → build → test (all must pass)
