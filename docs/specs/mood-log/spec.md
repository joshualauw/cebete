## Summary

The mood log is cebete's first CBT feature: a private log, kept only on the device, of how the user feels. Each entry records one to three emotions, chosen from the emotion chips (see [chips](../chips/spec.md)) and each rated 0 to 10, with an optional short note and the time it happened, which the user can choose. Entries can be added, edited and deleted. An entry can also be logged together with a sleep, movement or downtime entry, and then points back to it, shown as a muted line on its card. Each side links to the other, and following a link lands on the exact entry. It does not cover an edit history, trends and insights, or linking entries to thoughts. Entries are included in backups (see [backup](../backup/spec.md)).

## How it works

```mermaid
flowchart TD
    A[User opens Mood] --> B{Entries loaded?}
    B -- loading --> C[Nothing shown yet]
    B -- none --> D[Friendly empty state]
    B -- some --> E[List, newest first]
    B -- cannot load --> F[Calm message]
    E --> G[Add entry]
    D --> G
    G --> H[Choose up to 3 emotions, rate each, add a note, optionally change the time]
    H --> I[Save: entry appears where its time places it]
    E --> M[Edit: same form, in place, filled]
    M --> I
    E --> J[Delete: inline question]
    J --> L[Entry removed]
```

- **The list:** newest first by the entry's time, updating by itself when stored data changes. Each entry shows every emotion, under its current name, with its rating out of 10, the note if any, and the time. While the first read of the entries and of the emotion chips is under way nothing is shown, so the empty state never flashes. If entries cannot be loaded, a muted message appears and the rest of the screen keeps working.
- **The source line:** an entry that has a source shows a muted line under its note naming the tracker and the routine entry, such as "From Downtime · Gaming, 45 min", "From Movement · Leg day and Core day" or "From Sleep · 7 h 30 min". It follows that entry by itself, so it changes or disappears when the routine entry is changed or deleted, and it is not shown while the first read is under way. A "See entry" link on the same row opens that routine entry.
- **Jumping between a mood and its routine entry:** the "See entry" link on a mood card, and the "See mood" link on a routine card (see [sleep](../sleep/spec.md), [movement](../movement/spec.md) and [downtime](../downtime/spec.md)), each open the other screen with the entry in view and focused, with a visible outline while the card keeps that focus.
  - The jump is a one-time request carried by the navigation, as Home's quick actions are (see [app-shell](../app-shell/spec.md)), so Back returns to where the user was and a reload does not jump again. Focusing scrolls at once, so nothing animates.
  - If the entry is gone, the screen opens as usual with no error. The links are real links, at least 48 px tall and named after the entry they open, and a link that cannot be followed is not shown.
- **From a routine form:** the Sleep, Movement and Downtime forms have an "Also log how I feel" box below the note (see [sleep](../sleep/spec.md), [movement](../movement/spec.md) and [downtime](../downtime/spec.md)).
  - Ticking it reveals this module's emotion chips and 0 to 10 sliders, with no date or note field: the mood takes the routine entry's time (the wake-up time for sleep) and its note, and a blank note gives a mood without one. With the box ticked, Save needs an emotion and says so.
  - One Save writes the routine entry and the mood, linked, or neither. If it fails, a calm message appears and everything chosen and typed stays.
  - Editing a routine entry that has a mood shows the mood's emotions. They can be changed but not all taken away, since a mood is removed on the Mood screen. An "Also update the mood's time and note" box starts ticked only while they still match the entry's saved ones. Ticked, Save copies the new time and note to the mood; unticked, the mood keeps its own. Editing an entry that has no mood offers the box, so one can be added afterwards. A mood that is gone by the time of Save is not brought back.
  - Deleting a routine entry that has a mood offers "Also delete the mood entry", off by default. Left off, the mood stays as an ordinary mood with its source taken off; ticked, both go in one step.
- **Adding:** "Add entry" opens the form. The "Log how I feel" quick action on Home opens Mood with the form already open (see [app-shell](../app-shell/spec.md)); Cancel then leaves the user on Mood with the list.
  - The user taps up to three emotions from the active emotion chips, in the master's order (tap again to remove). An archived emotion is not offered, except one the entry being edited already holds or the user has already chosen in the form; an emotion deleted meanwhile is dropped from it. While the chips load the picker is empty, and if they cannot be read a calm message takes its place. At three, the others fade and a calm message says that is the most.
  - Each chosen emotion gets a 0 to 10 slider starting at 5. Removing an emotion drops its rating.
  - An optional note has a length counter. A "Date and time" picker starts at the current moment; left alone, the entry is stamped with the moment it is saved, otherwise with the chosen time.
  - Save is available once one emotion is chosen. If saving fails, a calm message appears and everything typed stays.
- **Editing:** the same form opens in place of the entry, titled "Edit entry", filled with its values. Saving keeps the entry's identity and moves it if its time changed; a cleared note is removed. If the entry was deleted meanwhile, the form says so and offers only Cancel.
- **Deleting:** asks "Delete this entry? This cannot be undone." inside the entry, with Keep and Yes, delete. A failed delete shows a calm message and keeps the question.
- **One form at a time:** while a form is open, Add entry and the other Edit actions are off, so typed work is never lost silently.
- **Keyboard and screen readers:** focus moves into the form on opening and back to the opener on closing; the delete question starts on Keep; saves and deletes are announced politely. Emotions are real checkboxes and ratings are named sliders with spoken values.

## Data and files

- **Entry:** an id, one to three emotion-and-rating pairs in the order chosen, an optional note, the time, and an optional source: the tracker (sleep, movement or downtime) and the id of the routine entry it came from. It lives in the `moodEntries` table (see [storage](../storage/spec.md)). The source is stored on the mood entry in one direction, and the entry keeps its own time and note.
- **Emotion-and-rating pair:** a standalone shape. The thought record (see [thoughts](../thoughts/spec.md)) reuses it, with the emotion picker, rating sliders, emotion and time checks and date helpers, which stay in this module. The sleep log (see [sleep](../sleep/spec.md)) reuses the date helpers and the note limit.
- **Emotions:** the emotion chips, a list the user manages on the Manage chips screen (see [chips](../chips/spec.md)). A new database starts with twelve: calm, happy, grateful, hopeful, content, tired, sad, anxious, stressed, angry, lonely and overwhelmed. An entry stores a chip's id, which for these defaults is the name entries have always held, and shows the chip's current name, archived or not.
- **Code:** `src/mood/` holds the types, validation, reading and writing, date helpers, the conversion of old entries (there is no fixed emotion list: the choices are the chips), the live-query hook, the source and its line, the rules for choosing and rating emotions (shared by this form and the routine forms), and the form, picker, ratings, list and entry components. `src/routine/` holds what the trackers add around mood entries: each one's name and a short description of an entry, the mood section of their forms with its state, finding the mood of an entry, saving and deleting an entry together with its mood in one transaction, the delete choice, the mood line shown on a routine card with its link, and one live lookup of the moods of a whole list. The mood module stays free of any one tracker. `src/screens/MoodScreen.tsx` is the screen. Tests are in `tests/mood/`, `tests/routine/`, `tests/screens/` and `tests/backup/`.

## Rules and edge cases

- **Limits:** one to three distinct emotions, each an emotion chip that is not archived unless the entry already uses it, which is checked when the entry is saved; ratings are whole numbers 0 to 10; a note is at most 500 characters after trimming, and a blank note is left out. The rules apply to adding and editing alike, and a rejected entry is explained in plain words and not saved.
- **The time:** a chosen time must be real and not in the future. A time the user did not change is kept exactly, to the millisecond. Entries with the same time keep their save order.
- **Unreadable rows:** a damaged row is left out of the list, never deleted, and reported once per page load in the console.
- **Older entries:** entries saved when the log held one emotion rated 0 to 100 are converted automatically (see [storage](../storage/spec.md)), whatever the emotion was called, since the chips decide what is on offer.
- **Sources:** a source points at exactly one entry of one tracker. A source that is not well formed is ignored: the entry still shows, is still backed up, and is never deleted or reported as unreadable. Editing an entry keeps its source and never gives or removes one, and its time and note stay freely editable, so they may differ from the routine entry's. A source whose routine entry is gone or cannot be read shows no line, and deleting a mood entry changes nothing else. A source is set when a mood is logged from a routine form, and one routine entry has at most one mood.
- **Double taps and undo:** buttons are off while saving, editing or deleting, so two taps make one change. Deleting cannot be undone, and an edit replaces the old values.
- **Touch and look:** controls are at least 48 px tall, and warnings use the calm muted theme (see [app-shell](../app-shell/spec.md)). Everything works offline.

## Related

- [storage](../storage/spec.md): the table that holds the entries, and how older entries are upgraded.
- [app-shell](../app-shell/spec.md): the Mood section, the theme, the bottom bar, and the request that makes a screen land on an entry.
- [thoughts](../thoughts/spec.md): reuses the emotion picker, sliders and checks.
- [chips](../chips/spec.md): the emotion chips an entry chooses from, and where the user manages them.
- [insights](../insights/spec.md): counts the entries and their emotions in the Home summary.
- [sleep](../sleep/spec.md): reuses the date helpers and the note limit, and its form can log a mood, so its entries can be a mood entry's source.
- [movement](../movement/spec.md) and [downtime](../downtime/spec.md): their forms can log a mood, so their entries can be a mood entry's source.
- [backup](../backup/spec.md): a source is saved and restored with its mood entry.
