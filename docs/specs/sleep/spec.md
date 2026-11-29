## Summary

The sleep log is a private record, kept only on the device, of when the user went to bed and when they woke up. Each entry is one sleep period with an optional short note, and the time asleep is worked out from the two times. It is modelled on the book's Sleep Schedule page and stays a plain record of numbers. The form can also log how the user feels, as a mood entry linked to the night (see [mood-log](../mood-log/spec.md)). It does not cover a summary or averages, targets or advice, scores, reminders, or other trackers (movement and downtime have their own logs, see [movement](../movement/spec.md) and [downtime](../downtime/spec.md)). Entries are included in backups (see [backup](../backup/spec.md)).

## How it works

```mermaid
flowchart TD
    A[User opens the sleep log] --> B{Entries loaded?}
    B -- loading --> C[Nothing shown yet]
    B -- none --> D[Friendly empty state]
    B -- some --> E[List, newest wake-up first]
    B -- cannot load --> F[Calm message]
    E --> G[Add entry]
    D --> G
    G --> H[Bed time, wake-up time, optional note]
    H --> I[Checks pass: entry appears where its wake-up places it]
    E --> M[Edit: same form, in place, filled]
    M --> I
    E --> J[Delete: inline question]
    J --> L[Entry removed]
```

- **The screen:** "Sleep", at `/routine/sleep`. It is opened by the Routine item in the bottom bar, and `/routine` leads straight to it. The Routine switcher sits at the top (see [app-shell](../app-shell/spec.md)).
- **The list:** newest first by wake-up time, updating by itself when stored data changes. Each entry shows the time asleep (such as "7 h 30 min"), the day the user woke up, "bed → wake" as times of day, and the note if any. While the first read is under way nothing is shown, so the empty state never flashes. If entries cannot be loaded, a muted message appears and the rest of the screen keeps working.
- **Adding:** "Add entry" opens a form made for the morning. Wake-up starts at the current moment and bed time at 23:00 the evening before, and both can be changed. If that is more than 24 hours back (late in the evening), bed time starts at 23:00 today, so the form never opens with a time it would refuse. The time asleep is shown from the two times as they change, and is never typed. A wake-up the user leaves alone is stamped with the moment of saving. If saving fails, a calm message appears and everything typed stays.
- **Logging a mood:** below the note, an "Also log how I feel" box reveals the Mood log's emotion chips and sliders. The mood takes the wake-up time and the note, with no second date or note field, and one Save writes both entries or neither (see [mood-log](../mood-log/spec.md)).
- **The mood on the card:** a night that has a mood shows a quiet line under its note: the emotions with their ratings as small, softly tinted chips, and a "See mood" link to that mood on the Mood screen. A card can also be the target of a jump from a mood entry, and is then scrolled into view and focused (see [mood-log](../mood-log/spec.md)).
- **Editing:** the same form opens in place of the entry, titled "Edit entry" and filled with its values. A time the user does not change is kept exactly, to the millisecond. Saving keeps the entry's identity and moves it if its wake-up changed; a cleared note is removed. If the entry was deleted meanwhile, the form says so and offers only Cancel. An entry that has a mood also shows its emotions, with a box to copy the new wake-up time and note to the mood.
- **Deleting:** asks "Delete this entry? This cannot be undone." inside the entry, with Keep and Yes, delete. A failed delete shows a calm message and keeps the question. If the entry has a mood, the question also offers "Also delete the mood entry", off by default; left off, the mood stays as an ordinary mood entry.
- **One at a time:** while a form or a delete question is open, Add entry and the other Edit and Delete actions are off.
- **Keyboard and screen readers:** focus moves into the form on opening and back to the opener on closing; the delete question starts on Keep; additions, updates and deletes are announced politely, with how many entries are left after a delete.

## Data and files

- **Entry:** an id, a bed time, a wake-up time and an optional note, in the `sleepEntries` table listed by wake-up time (see [storage](../storage/spec.md)). A night belongs to the day the user woke up.
- **Reused from Mood:** the date and time field helpers and the note length limit, and the emotion chips and sliders of the mood section (see [mood-log](../mood-log/spec.md)), and the shared delete-confirmation control.
- **Code:** `src/sleep/` holds the types, validation, time asleep and its wording, default bed time, reading and writing, the live-query hook, and the form, list and entry components. `src/screens/SleepScreen.tsx` is the screen. The form's mood section, and saving and deleting an entry together with its mood, are in `src/routine/` (see [mood-log](../mood-log/spec.md)). Tests are in `tests/sleep/`, `tests/routine/`, `tests/screens/` and `tests/backup/`.

## Rules and edge cases

- **Checks:** the wake-up must be after the bed time, cannot be in the future, and an entry covers at most 24 hours. The note is at most as long as a mood note, and a blank note is left out. The rules apply to adding and editing alike, and a rejected entry is explained in plain words and not saved.
- **No overlaps:** an entry cannot share time with another one. One may start exactly when another ends, and an edit ignores its own old values. The check runs in the same step as the save, and a night refused for overlapping saves no mood either.
- **Naps:** a nap is an ordinary entry; there is no flag.
- **Real time:** the time asleep is real elapsed time, so a clock change does not distort it.
- **Unreadable rows:** a damaged row is left out of the list, never deleted, and reported once per page load in the console. A stored row is not judged by the clock, so none is dropped as "in the future".
- **Double taps and undo:** buttons are off while saving or deleting, so two taps make one change. Deleting cannot be undone, and an edit replaces the old values.
- **Touch and look:** controls are at least 48 px tall, and warnings use the calm muted theme (see [app-shell](../app-shell/spec.md)). Everything works offline.

## Related

- [storage](../storage/spec.md): the table that holds the entries.
- [backup](../backup/spec.md): entries are exported and restored with everything else.
- [mood-log](../mood-log/spec.md): the date helpers and note limit this module reuses, and the emotion chips, sliders and mood entries behind its mood section.
- [movement](../movement/spec.md) and [downtime](../downtime/spec.md): the neighbouring trackers in Routine.
- [app-shell](../app-shell/spec.md): the Routine item in the bar, the switcher, the screen's address and the theme.
