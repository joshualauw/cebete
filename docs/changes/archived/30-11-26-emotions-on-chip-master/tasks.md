# Tasks

### Group 1: Emotions as chips

- [x] Add an emotion list to the chips in `src/chips/`, with the twelve default emotions in today's order. Each default's id is the name entries already store (`calm`, `anxious`, and so on) and its label is the same name with a capital, so every stored mood entry and thought record already points at its chip and needs no rewrite.
- [x] Add schema version 10: no new table, and an upgrade that stores the twelve default emotion chips and nothing else, so exercise and activity chips the user has changed are never touched. A new database already seeds every list. Raise `SCHEMA_VERSION` to 10 and keep the older versions declared.
- [x] Extend the shared list of where entries use chips with the two kinds of emotion use: the emotions of a mood entry, and, in a thought record, its own emotions and the ones re-rated in its challenge. A row counts as using a chip as soon as it names it, even if it is damaged otherwise.

### Group 2: Checking and saving emotions

- [x] Drop the fixed emotion list from the rules: an emotion in an entry or a record only has to be non-blank text, and the one-to-three, no-repeat and 0 to 10 rules stay. The conversion of old single-emotion entries keeps working without the list. Remove the fixed list and its label helper, and let the rating helpers and types speak of chip ids.
- [x] Check the chosen emotions against the chips when a mood entry or a thought record is added or edited, inside the same transaction as the save, with the same refusal as the other lists ("Choose emotions from the list."): each must be an emotion chip, and not archived unless the entry or record already uses it. The mood and thought transactions take in the chips, and the routine forms' combined save keeps working.

### Group 3: Offering and showing emotions

- [x] Make the emotion picker and the ratings read chips instead of the fixed list. The mood form, the mood section of the routine forms and the thought record flow offer the active emotions in the master's order, plus any archived one the entry or record already uses or the user has already chosen; the loading and cannot-be-read states match the other pickers, and an emotion deleted while a form is open is dropped from it.
- [x] Show current labels everywhere an emotion appears: the Mood list and its cards, the mood line on the Sleep, Movement and Downtime cards and its link name, and the parts and sections of a thought record. The lists read the emotion chips once and pass the names down; a mood line waits until the names are known, so no id ever flashes.
- [x] Make the Home summary follow the chips: emotions are counted by chip, ties keep the master's order (stable between visits), each row shows the current label, and an archived emotion still counts. The summary waits for the chips as it waits for the entries.

### Group 4: Backup

- [x] Carry the emotion chips in backups. A backup made before this change restores with the default emotion chips added to the chips it holds (and with all defaults when it predates chips), and an emotion that an entry or record names but the file lacks becomes an archived chip, so nothing is lost. Backups of every earlier version still import.

### Group 5: The Manage chips screen

- [x] Add an Emotions section to the Manage chips screen, below Activities, using the same list section, so add, rename, move, archive, the folded Archived list and delete all work for emotions. Delete is offered only for an archived emotion that no mood entry and no thought record uses, and its check and delete run together as for the other lists.

### Group 6: Tests

- [x] Data tests: the emotion defaults and their ids, the version 9 to 10 upgrade (defaults added, changed exercise and activity chips untouched, entries unchanged, a second open changes nothing), the new emotion rules, the save-time check for mood entries and thought records (unknown, archived, already used, and a thought record whose challenge names the emotions), and the usage check and delete across mood entries, records and challenges.
- [x] Update the existing tests that the change reaches: the pickers and forms now fill in after the chips load, helpers and label functions changed shape, chip and table counts grew by twelve, and the Home summary reads the chips. Cover the mood, thoughts, routine, insights, db and backup tests.
- [x] Screen and integration tests: the Emotions section works like the other lists; a new emotion can be chosen in the mood form and the thought record; a rename shows on past mood entries, thought records, routine mood lines and the Home summary; an archived emotion is no longer offered but still shown and counted; delete follows the rules; an open form drops a deleted emotion; and a backup made before this change restores with the right emotions in entries and records.
- [x] Check the layout at 320 px and 360 px in a production preview, on a port other than 4173, with an emotion picker holding long names and the Emotions section with its folded list open, and report it if no browser is available to do so.

### Checks

- [x] Run checks in order: typecheck → format → lint → build → test (all must pass)
