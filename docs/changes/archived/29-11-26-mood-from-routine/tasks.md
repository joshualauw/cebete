# Tasks

Design notes (so the review has the whole picture):

- **Both-or-neither.** Saving writes the routine entry and its mood in one database transaction that covers the mood table and the three routine tables. The trackers' own add and update steps run their own small transactions, which join the outer one, so a failure in either part rolls back both. A new helper in `src/routine/` does this; the trackers' repositories are not changed.
- **What the helper is told.** A discriminated action: no mood, create a mood, or update the linked mood with a choice to follow the routine's time and note. The time of the mood is the routine entry's moment: the wake-up time for sleep, the time of the entry for movement and downtime. The note is the routine entry's saved note, so a blank note gives no mood note. The mood gets its source from the routine entry just saved.
- **Finding the mood of an entry.** The link is stored on the mood, so the routine side looks it up by scanning the mood entries for a matching source. There is no index, which is fine at this size. One mood per routine entry: if more than one ever matched, the earliest is used.
- **Editing.** The form looks up the linked mood when it opens and waits for that before Save can be used, so a save never misses a mood. The mood section then starts from its emotions. The update box starts ticked only if the mood's time and note equal the routine entry's saved ones, and unticked otherwise. If the mood has been deleted by the time Save is pressed, only the routine entry is saved and the mood is not recreated, since the user removed it on purpose.
- **Removing a mood** is not possible from the form: the emotions can be changed but at least one must stay. A mood is removed on the Mood screen.
- **Deleting.** The shared delete question gets an optional slot for an extra choice. The routine item fills it with "Also delete the mood entry" (off by default) only when the entry has a mood, found by a live lookup that runs only while the question is open. Left off, the mood loses its source and stays as an ordinary mood; ticked, it is deleted with the entry. Either way it happens in the same transaction as the delete.
- **Reuse.** The emotion chips and the sliders are the Mood log's own components, used as they are. A shared section and a small hook in `src/routine/` hold the state once for the three forms.
- **Unchanged.** The trackers' rules, the mood module's rules and the backup format do not change. A mood logged this way counts like any mood.

## Group 1: Saving and deleting entries together with a mood

Covers: the rules behind AC 2, 4, 5, 6

- [x] `src/mood/repository.ts`: add a step that takes the source off a mood entry, which does nothing if the entry is gone
- [x] `src/routine/moodLink.ts`: find the mood linked to a routine entry; save a routine entry together with its mood by the action given (none, create, update with the follow choice), all in one transaction, with the mood taking the routine's moment and saved note and its source; delete a routine entry together with its mood or after taking the source off it, in one transaction
- [x] Test `tests/mood/repository.source.test.ts`: taking the source off keeps everything else and does nothing for a missing entry
- [x] Test `tests/routine/moodLink.test.ts`: finding a linked mood for each tracker and none for an unlinked entry; creating uses the routine's moment (the wake-up time for sleep), its note, and sets the source; a blank note gives a mood without a note; an invalid mood leaves no routine entry, and an invalid routine entry leaves no mood; updating changes the emotions, copies the time and note only when asked, keeps the link, and does not recreate a mood that is gone; deleting without the choice leaves the mood with no source and with it removes both, and a failing delete changes nothing
- [x] Run checks in order: typecheck → format → lint → build → test (all must pass)

## Group 2: The mood section, in the Downtime form

Covers: AC 1, 2, 3, 4, 6

- [x] `src/routine/useMoodLog.ts`: the section's state for a form: on or off, the chosen emotions with their ratings, and the update box; when editing, it looks up the linked mood, starts from it, sets the update box by whether time and note still match, and reports whether Save may be used and the action to save
- [x] `src/routine/MoodLogSection.tsx`: the "Also log how I feel" box that reveals the Mood log's emotion chips and sliders, with no date or note field; unticking drops the chosen emotions; with a linked mood the section is always shown, with its emotions editable and the "Also update the mood's time and note" box; the hint "Choose how you feel to save your entry." while no emotion is chosen
- [x] `src/downtime/DowntimeForm.tsx`: show the section below the note; Save also waits for the section; save through the helper, so both entries are written together; a mood that breaks a rule is explained like the other errors and nothing is saved
- [x] Test `tests/routine/MoodLogSection.test.tsx`: ticking reveals chips and sliders and no second date or note field, unticking drops the choices, the chips stop at three, and the hint shows until an emotion is chosen
- [x] Test `tests/downtime/DowntimeForm.mood.test.tsx`: saving with the box ticked stores the downtime entry and a mood with its time and note and its source; with no emotion chosen Save stays off; unticked saves no mood; a failed save keeps everything typed and chosen; editing an entry with a mood shows its emotions, copies the new time and note when the update box is ticked and leaves the mood's own when it is not, and starts the box ticked only while they match; editing an entry with no mood offers the box and can add one
- [x] Test `tests/screens/DowntimeScreen.mood.test.tsx`: logging an entry with a mood from the screen shows the mood on the Mood screen with its "From Downtime" line, and a mood edited there may differ in time and note from the entry
- [x] Run checks in order: typecheck → format → lint → build → test (all must pass)

## Group 3: The mood section, in the Movement and Sleep forms

Covers: AC 1, 2, 3, 4

- [x] `src/movement/MovementForm.tsx`: show the section below the note and save through the helper, with the entry's time as the mood's time
- [x] `src/sleep/SleepForm.tsx`: show the section below the note and save through the helper, with the wake-up time as the mood's time; the overlap rule still refuses the save as before and leaves no mood
- [x] Test `tests/movement/MovementForm.mood.test.tsx`: the same cases as for Downtime, for a movement entry
- [x] Test `tests/sleep/SleepForm.mood.test.tsx`: the mood takes the wake-up time and not the bed time, an entry refused for overlapping leaves no mood, and editing follows the same rules as for Downtime
- [x] Run checks in order: typecheck → format → lint → build → test (all must pass)

## Group 4: Deleting an entry that has a mood

Covers: AC 5

- [x] `src/shared/ConfirmedRemove.tsx`: an optional slot for an extra choice, shown inside the open question above the buttons; nothing changes for the other users of the control
- [x] `src/routine/useLinkedMood.ts` and `src/routine/AlsoDeleteMoodOption.tsx`: a live lookup of an entry's mood and the "Also delete the mood entry" choice, off by default, shown only when a mood is linked
- [x] `src/sleep/SleepEntryItem.tsx`, `src/movement/MovementEntryItem.tsx` and `src/downtime/DowntimeEntryItem.tsx`: put the choice in the delete question and delete through the helper, resetting the choice when the question closes
- [x] Test `tests/shared/ConfirmedRemove.test.tsx`: the slot shows only while the question is open
- [x] Test `tests/routine/AlsoDeleteMoodOption.test.tsx`: shown for an entry with a mood and not for one without, and off until ticked
- [x] Test `tests/screens/RoutineDelete.mood.test.tsx`: for each tracker, deleting an entry whose mood is kept leaves an ordinary mood with no source line, and ticking the choice removes the mood too; an entry with no mood shows no choice
- [x] Run checks in order: typecheck → format → lint → build → test (all must pass)
