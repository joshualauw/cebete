## Summary

The movement log is a private record, kept only on the device, of the exercise the user does. Each entry is one moment, one to three exercises chosen from the exercise chips (see [chips](../chips/spec.md)), and an optional short note. It is a plain record, like the sleep log, and stays one tap from it inside Routine. The form can also log how the user feels, as a mood entry linked to the workout (see [mood-log](../mood-log/spec.md)). It does not cover duration, calories or intensity, targets, streaks, advice, a summary, any link to sleep, or reminders. The user shapes the list of exercises on the Manage chips screen (see [chips](../chips/spec.md)). Entries are included in backups (see [backup](../backup/spec.md)).

## How it works

```mermaid
flowchart TD
    A[User opens Movement in Routine] --> B{Entries loaded?}
    B -- loading --> C[Nothing shown yet]
    B -- none --> D[Friendly empty state]
    B -- some --> E[List, newest first]
    B -- cannot load --> F[Calm message]
    E --> G[Add entry]
    D --> G
    G --> H[Date and time, exercise chips, optional note]
    H --> I[Checks pass: entry appears where its time places it]
    E --> M[Edit: same form, in place, filled]
    M --> I
    E --> J[Delete: inline question]
    J --> L[Entry removed]
```

- **The screen:** "Movement", at `/routine/movement`, reached from the Routine switcher at the top of Routine (see [app-shell](../app-shell/spec.md)). The Routine item in the bottom bar stays current on it.
- **The exercises:** the active exercise chips, in the list's order (a new database starts with Full body, Leg day, Core day, Jogging and Sport), shown as chips in the style of the mood picker. One to three can be chosen; once three are chosen the others are switched off until one is taken back, and a polite message says so. An archived chip is not offered, except on an entry that already uses it, or that the user already chose in the open form, where it stays shown and chosen so it can be taken back. A rename shows in the open form at once. While the chips load the picker is empty, and if they cannot be read a muted message takes its place.
- **The list:** newest first, updating by itself when stored data changes. Each entry shows its exercises by their current names, the day and the time of day, and the note if any. While the first read of the entries and of the chips is under way nothing is shown, so the empty state never flashes. If entries cannot be loaded, a muted message appears and the rest of the screen keeps working.
- **Adding:** "Add entry" opens a form with the date and time at the current moment, the exercise chips and the note. Save stays off until an exercise is chosen, and a hint says what to do. A time the user leaves alone is stamped with the moment of saving. If saving fails, a calm message appears and everything chosen and typed stays.
- **Logging a mood:** below the note, an "Also log how I feel" box reveals the Mood log's emotion chips and sliders. The mood takes the entry's time and note, with no second date or note field, and one Save writes both entries or neither (see [mood-log](../mood-log/spec.md)).
- **The mood on the card:** an entry that has a mood shows a quiet line under its note: the emotions with their ratings as small, softly tinted chips, and a "See mood" link to that mood on the Mood screen. A card can also be the target of a jump from a mood entry, and is then scrolled into view and focused (see [mood-log](../mood-log/spec.md)).
- **Editing:** the same form opens in place of the entry, titled "Edit entry" and filled with its values. A time the user does not change is kept exactly, to the millisecond. Saving keeps the entry's identity and moves it if its time changed; a cleared note is removed. If the entry was deleted meanwhile, the form says so and offers only Cancel. An entry that has a mood also shows its emotions, with a box to copy the new time and note to the mood.
- **Deleting:** asks "Delete this entry? This cannot be undone." inside the entry, with Keep and Yes, delete. A failed delete shows a calm message and keeps the question. If the entry has a mood, the question also offers "Also delete the mood entry", off by default; left off, the mood stays as an ordinary mood entry.
- **One at a time:** while a form or a delete question is open, Add entry and the other Edit and Delete actions are off.
- **Keyboard and screen readers:** focus moves into the form on opening and back to the opener on closing; the delete question starts on Keep; additions, updates and deletes are announced politely, with how many entries are left after a delete.

## Data and files

- **Entry:** an id, a time, one to three exercise chip ids in the order chosen, and an optional note, in the `movementEntries` table listed by time (see [storage](../storage/spec.md)).
- **Reused from other modules:** the exercise chips and what a picker offers (see [chips](../chips/spec.md)), the date and time field helpers and the note length limit, and the emotion chips and sliders of the mood section (see [mood-log](../mood-log/spec.md)), and the shared delete-confirmation control.
- **Code:** `src/movement/` holds the types, validation, reading and writing, the live-query hook, and the picker, form, list and entry components. `src/screens/MovementScreen.tsx` is the screen. The switcher is in `src/navigation/`. The form's mood section, and saving and deleting an entry together with its mood, are in `src/routine/` (see [mood-log](../mood-log/spec.md)). Tests are in `tests/movement/`, `tests/routine/`, `tests/screens/`, `tests/navigation/` and `tests/backup/`.

## Rules and edge cases

- **Checks:** the time must be a real moment and cannot be in the future; one to three different exercises must be chosen, and when the entry is saved each must be an exercise chip that is not archived unless the entry already uses it (see [chips](../chips/spec.md)); the note is at most as long as a mood note, and a blank note is left out. The rules apply to adding and editing alike, and a rejected entry is explained in plain words and not saved.
- **No overlap rule:** unlike sleep, entries may share a time, since workouts are moments and not spans.
- **Unreadable rows:** a damaged row is left out of the list, never deleted, and reported once per page load in the console. A stored time is not judged by the clock.
- **Double taps and undo:** buttons are off while saving or deleting, so two taps make one change. Deleting cannot be undone, and an edit replaces the old values.
- **Backup reminder:** movement entries do not count towards the Home backup reminder (see [backup](../backup/spec.md)).
- **Touch and look:** controls are at least 48 px tall, and warnings use the calm muted theme. Everything works offline.

## Related

- [storage](../storage/spec.md): the table that holds the entries.
- [chips](../chips/spec.md): the exercise list an entry chooses from.
- [backup](../backup/spec.md): entries are exported and restored with everything else.
- [mood-log](../mood-log/spec.md): the date helpers and note limit this module reuses, the chip style of its picker, and the emotion chips, sliders and mood entries behind its mood section.
- [sleep](../sleep/spec.md) and [downtime](../downtime/spec.md): the neighbouring trackers in Routine.
- [app-shell](../app-shell/spec.md): the switcher, the screen's address and the theme.
