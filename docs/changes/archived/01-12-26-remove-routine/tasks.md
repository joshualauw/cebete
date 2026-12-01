# Tasks

### Group 1: Routine out of the shell

- [x] Drop the Routine item from the bottom bar items and its addresses (routine, sleep, movement, downtime) from the paths, and remove the Routine routes from `App`, so an old Routine address falls to the Home catch-all
- [x] Update the bar's "at most five items" comment, and check the rule for the current item and the bar's sizing still hold for four items
- [x] Delete the sleep, movement and downtime screens and the Routine switcher

### Group 2: Mood no longer knows routine entries

- [x] Remove the source from the mood types, from the entry check and from reading and saving in the mood repository, including the clear-source function and the source parser
- [x] Remove the source line from the mood card, the "See entry" link, and the land-on-an-entry request on the Mood screen and list (the focus request, the request hook and the jump-focus hook)
- [x] Check the mood form, picker and ratings still stand alone with no routine module importing them

### Group 3: Chips with emotions only

- [x] Narrow the chip lists to emotion only, and remove the exercise and activity defaults and their places in the "where entries use chips" list
- [x] Remove the chip list tabs and the shared tab link, and show the emotion list directly on Manage chips, with no per-list addresses
- [x] Make `/settings/chips` render the screen, and make the old `/exercises`, `/activities` and `/emotions` addresses lead to it, replacing their history entry
- [x] Reword the Manage chips intro and the Settings Chips blurb so they no longer mention exercises, activities, Movement or Downtime
- [x] Clean the leftover list wording ("exercise" examples in comments and props) in the chip components

### Group 4: Database upgrade

- [x] Add schema version 11 that drops the sleep, movement and downtime tables, deletes the exercise and activity chips, and takes the source off every mood entry, leaving everything else as it is
- [x] Keep the upgrade safe: it never throws, ignores rows it does not recognise, and changes nothing when run again
- [x] Remove the routine tables from the database class and from the seed at creation, and keep versions 1 to 10 declared

### Group 5: Backup

- [x] Remove the three routine tables from the backup registry, so a new backup holds no routine data and the "every table is registered" rule still holds
- [x] Make restoring accept a backup that names the removed tables, with or without rows, and ignore them
- [x] Make the chips upgrade drop rows of the removed lists in any older backup, so such a backup is not refused as damaged, and strip a mood entry's source on the way in
- [x] Update the counts, messages and "is there anything to lose" check so none mentions routine entries

### Group 6: Delete the routine code

- [x] Delete the routine, sleep, movement and downtime source folders
- [x] Remove the routine and chip-list icons, helpers and exports that nothing uses any more, and fix any import left dangling

### Group 7: Tests

- [x] Delete the tests that only cover routine: the sleep, movement, downtime and routine folders, the three routine screen tests, the switcher test, the routine backup tests and the routine-mood-link tests
- [x] Trim the tests that mention routine in a wider setting (App, bar, paths, current section, chips, entry jump, manage chips, backup, db, seed)
- [x] Test the bar: four items, no Routine, and an old Routine address leads Home
- [x] Test the Mood screen: no routine choice or link, and a formerly linked entry shown as ordinary
- [x] Test Manage chips: emotions shown directly with no tabs, old per-list addresses lead to it, and add, rename, move, archive and delete still work
- [x] Test the version 11 upgrade against `fake-indexeddb` from an older layout: routine tables and chips gone, mood entries kept without their source, other data intact, and a second run changing nothing
- [x] Test backup: a new backup has no routine data, and an older backup, with or without routine rows, chips of the removed lists and a mood source, restores with those parts ignored
- [x] Sweep the source and tests for any remaining mention of Routine, sleep, movement, downtime, exercises or activities

### Checks

- [x] Run checks in order: typecheck → format → lint → build → test (all must pass)
