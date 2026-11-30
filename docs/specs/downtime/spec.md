## Summary

The downtime log is a private record, kept only on the device, of how the user spends free time. Each entry is one moment, one activity chosen from the activity chips (see [chips](../chips/spec.md)), the minutes spent, and an optional short note. It is a plain record, like the sleep and movement logs, and sits beside them in Routine. The form can also log how the user feels, as a mood entry linked to the entry (see [mood-log](../mood-log/spec.md)). It does not cover timers, targets, streaks, advice, an "Other" activity, a summary, any link to sleep, movement or coping, or reminders. The user shapes the list of activities on the Manage chips screen (see [chips](../chips/spec.md)). Entries are included in backups (see [backup](../backup/spec.md)).

## How it works

```mermaid
flowchart TD
    A[User opens Downtime in Routine] --> B{Entries loaded?}
    B -- loading --> C[Nothing shown yet]
    B -- none --> D[Friendly empty state]
    B -- some --> E[List, newest first]
    B -- cannot load --> F[Calm message]
    E --> G[Add entry]
    D --> G
    G --> H[Activity chip, minutes, date and time, optional note]
    H --> I[Checks pass: entry appears where its time places it]
    E --> M[Edit: same form, in place, filled]
    M --> I
    E --> J[Delete: inline question]
    J --> L[Entry removed]
```

- **The screen:** "Downtime", at `/routine/downtime`, reached from the Routine switcher at the top of Routine (see [app-shell](../app-shell/spec.md)). The Routine item in the bottom bar stays current on it.
- **The activities:** the active activity chips, in the list's order (a new database starts with Reading, Gaming, Writing and Meditation), shown as chips in the style of the 7 or 30 day toggle. Exactly one is chosen, and none is chosen when the form opens. An archived chip is not offered, except on an entry that already uses it, or that the user already chose in the open form, where it stays shown and chosen so it can be taken back. A rename shows in the open form at once. While the chips load the picker is empty, and if they cannot be read a muted message takes its place.
- **The minutes:** a whole number from 1 to 720, typed in a text field that opens a numeric keyboard.
- **The time:** one moment, starting at the current moment and editable. The app does not treat it as a start or an end, and works out nothing from it and the minutes.
- **The list:** newest first, updating by itself when stored data changes. Each entry shows its activity by its current name, the minutes (such as "1 h 30 min"), the day and the time of day, and the note if any. While the first read of the entries and of the chips is under way nothing is shown, so the empty state never flashes. If entries cannot be loaded, a muted message appears and the rest of the screen keeps working.
- **Adding:** "Add entry" opens a form with the activity chips, the minutes, the date and time and the note. Save stays off until an activity is chosen and minutes are typed, and a hint says what to do. A time the user leaves alone is stamped with the moment of saving. If saving fails, a calm message appears and everything chosen and typed stays.
- **Logging a mood:** below the note, an "Also log how I feel" box reveals the Mood log's emotion chips and sliders. The mood takes the entry's time and note, with no second date or note field, and one Save writes both entries or neither (see [mood-log](../mood-log/spec.md)).
- **The mood on the card:** an entry that has a mood shows a quiet line under its note: the emotions with their ratings as small, softly tinted chips, and a "See mood" link to that mood on the Mood screen. A card can also be the target of a jump from a mood entry, and is then scrolled into view and focused (see [mood-log](../mood-log/spec.md)).
- **Editing:** the same form opens in place of the entry, titled "Edit entry" and filled with its values. A time the user does not change is kept exactly, to the millisecond. Saving keeps the entry's identity and moves it if its time changed; a cleared note is removed. If the entry was deleted meanwhile, the form says so and offers only Cancel. An entry that has a mood also shows its emotions, with a box to copy the new time and note to the mood.
- **Deleting:** asks "Delete this entry? This cannot be undone." inside the entry, with Keep and Yes, delete. A failed delete shows a calm message and keeps the question. If the entry has a mood, the question also offers "Also delete the mood entry", off by default; left off, the mood stays as an ordinary mood entry.
- **One at a time:** while a form or a delete question is open, Add entry and the other Edit and Delete actions are off.
- **Keyboard and screen readers:** focus moves into the form on opening and back to the opener on closing; the delete question starts on Keep; additions, updates and deletes are announced politely, with how many entries are left after a delete.

## Data and files

- **Entry:** an id, a time, one activity chip id, the minutes and an optional note, in the `downtimeEntries` table listed by time (see [storage](../storage/spec.md)).
- **Reused from other modules:** the activity chips and what a picker offers (see [chips](../chips/spec.md)), the date and time field helpers and the note length limit, and the emotion chips and sliders of the mood section (see [mood-log](../mood-log/spec.md)), and the shared delete-confirmation control.
- **Code:** `src/downtime/` holds the types, validation, reading and writing, the minutes wording, the live-query hook, and the picker, form, list and entry components. `src/screens/DowntimeScreen.tsx` is the screen. The switcher is in `src/navigation/`. The form's mood section, and saving and deleting an entry together with its mood, are in `src/routine/` (see [mood-log](../mood-log/spec.md)). Tests are in `tests/downtime/`, `tests/routine/`, `tests/screens/`, `tests/navigation/` and `tests/backup/`.

## Rules and edge cases

- **Checks:** the time must be a real moment and cannot be in the future; an activity must be chosen, and when the entry is saved it must be an activity chip that is not archived unless the entry already uses it (see [chips](../chips/spec.md)); the minutes must be a whole number from 1 to 720, so a fraction, text or a negative number is refused and never silently reshaped; the note is at most as long as a mood note, and a blank note is left out. The rules apply to adding and editing alike, and a rejected entry is explained in plain words and not saved.
- **No overlap rule:** entries may share a time, as in movement. Two activities in one session are two entries.
- **Unreadable rows:** a damaged row is left out of the list, never deleted, and reported once per page load in the console. A stored time is not judged by the clock.
- **Double taps and undo:** buttons are off while saving or deleting, so two taps make one change. Deleting cannot be undone, and an edit replaces the old values.
- **Backup reminder:** downtime entries do not count towards the Home backup reminder (see [backup](../backup/spec.md)).
- **Touch and look:** controls are at least 48 px tall, and warnings use the calm muted theme. Everything works offline.

## Related

- [storage](../storage/spec.md): the table that holds the entries.
- [chips](../chips/spec.md): the activity list an entry chooses from.
- [backup](../backup/spec.md): entries are exported and restored with everything else.
- [mood-log](../mood-log/spec.md): the date helpers and note limit this module reuses, and the emotion chips, sliders and mood entries behind its mood section.
- [sleep](../sleep/spec.md) and [movement](../movement/spec.md): the neighbouring trackers in Routine.
- [app-shell](../app-shell/spec.md): the switcher, the screen's address and the theme.
