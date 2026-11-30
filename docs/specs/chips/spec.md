## Summary

Chips are the named choices the user picks from in the Routine trackers and the mood log: the exercises of a movement entry, the activities of a downtime entry, and the emotions of a mood entry or a thought record. They are kept as a stored list, so an entry points at a chip by a stable identity and not by its text, and the user can add, rename, reorder and archive chips, and delete one that nothing uses, on a Manage chips screen in Settings without touching any entry. It does not cover body areas, which stay fixed, deleting a chip that an entry uses, undoing a delete, merging two chips, or adding a chip from inside a form.

## How it works

```mermaid
flowchart TD
    A[Database created, or upgraded from an older version] --> B[Default chips of both lists are stored]
    B --> C[Settings: Manage chips]
    C --> D[Add, rename, move, archive or unarchive]
    D --> E[Pickers read the active chips live, in list order]
    E --> F[Entry saved with the ids of the chosen chips]
    F --> G{Every chip exists, in the right list, and not archived unless the entry already uses it?}
    G -- no --> H[Plain-words refusal, nothing saved]
    G -- yes --> I[Entry stored]
    I --> J[Lists and cards look each id up and show the chip's current label]
    C --> K[Open the Archived list]
    K --> L{An archived chip that no entry uses?}
    L -- yes --> M[Delete, after a question]
    L -- no --> N[Unarchive only]
```

- **Three lists:** exercises, used by Movement, activities, used by Downtime, and emotions, used by Mood and Thoughts. Each chip belongs to one list and has a position in it.
- **Defaults:** a new database starts with Full body, Leg day, Core day, Jogging and Sport; Reading, Gaming, Writing and Meditation; and the twelve emotions Calm, Happy, Grateful, Hopeful, Content, Tired, Sad, Anxious, Stressed, Angry, Lonely and Overwhelmed, each list in that order. Seeding happens once, when the database is created or upgraded to the version that introduced each list, and never on a plain reopen, so a default that was renamed or archived does not come back.
- **The screen:** Settings has a Chips section, between Backup and About, with a "Manage chips" link to `/settings/chips` (see [app-shell](../app-shell/spec.md)). The screen has a link back to Settings and, under its heading and intro, a row of three tabs, Exercises, Activities and Emotions, that shows one list at a time. The tabs look and behave like the Routine tabs (see [app-shell](../app-shell/spec.md)), each with the icon of the part of the app its list feeds (the dumbbell of Movement, the open book of Downtime and the Mood icon), and form a navigation landmark named "Chip lists". Each tab has its own address, `/settings/chips/exercises`, `/activities` and `/emotions`, so a reload or Back stays on the tab. The plain `/settings/chips`, and any unknown address below it, leads to Exercises, replacing its own history entry. While the chips load nothing is shown, and if they cannot be read the open list says so calmly.
- **Each active chip:** a card with its name on a line of its own (wrapping when long, never cut off) and, under it, Rename and Archive side by side. On the right, two icon-only chevron buttons stacked, up above down, move the chip; each is named after the chip, such as "Move Leg day up", and is off at its end of the list. Archive is off on the last active chip, with a hint saying why. Rename and Archive show their icons only where there is room (from 480 px wide), so on a phone they fit on one line, except on the very narrowest screens, where they wrap onto two.
- **Add:** a field and an Add button under the list; the new chip joins the end of the list and is offered in the forms at once.
- **Rename:** the name becomes a field with Save and Cancel (Escape also cancels). The new name shows everywhere, on past entries too, because entries point at the chip.
- **Move:** the chevrons swap a chip with its neighbour among the active chips; the pickers follow the new order.
- **The Archived list:** when a list has archived chips, a button inside a quiet "Archived" heading, under the add field, folds them away. Closed, it reads "Archived (3)" and shows no archived chip; open, it reads just "Archived", without the count, and shows the chips. It starts closed every time its tab is shown, is not remembered, works by keyboard and says whether it is open. Archiving or unarchiving while it is closed changes the count. With nothing archived there is no button.
- **Archived chips:** each is a slim line with no card: its name, wrapping onto further lines when too long, and on the right an "Unarchive" action that returns the chip to its old place and, when no entry uses it, a "Delete" action. The actions share a line, under the name where there is not room beside it.
- **Delete:** it asks "Delete this chip? This cannot be undone." inside the row, with Keep and Yes, delete, taking the row's full width. One question is open at a time, and the other actions are off meanwhile. Folding the list closes the question. A chip that an entry starts using loses its Delete, and the question with it.
- **Feedback:** each change is announced politely ("Archived Sport.", "Unarchived Sport.", "Deleted Yoga."), and the announcement is cleared when the tab changes. Switching tabs also drops an open rename field or delete question. A refused name is explained in the field and what was typed stays. A change that cannot be saved shows a calm message and leaves the list as it was; a failed delete keeps its question open for another try. Buttons are off while a change is being saved. Focus stays where the user is after a move, archive, unarchive or delete: on the same chevron (or the other one at an end), on the section heading after archiving, on the chip's Rename after unarchiving or renaming, and after a delete on the Archived button, or on the section heading when that was the last archived chip.
- **What a picker offers:** the chips that are not archived, in the list's order, plus any archived chip that the entry being edited already uses, or that the user has already chosen in the open form, so it can still be taken back. Once taken back, it is no longer offered. A chip that is deleted while a form has it chosen is dropped from the form, unless the entry being edited holds it. For emotions the pickers are those of the mood form, the mood section of the routine forms and the thought record flow.
- **What an entry shows:** the chip's current label, archived or not. For emotions that holds wherever one shows: the Mood list, the mood line on a routine card, a thought record and its challenge, and the Home summary. If a chip is somehow missing, its stored id is shown instead.
- **Live:** pickers, lists, cards and the screen read chips, and which of them entries use, through live queries, so a change shows by itself. While chips are loading a picker is empty and a list shows nothing, and if they cannot be read the form or list says so calmly.
- **Backup:** the chips are saved and restored with everything else, but left out of the counts in messages such as "3 mood entries" (see [backup](../backup/spec.md)).

## Data and files

- **Chip:** a text id, the list it belongs to, a label, a position and an archived flag, stored as `hidden`, in the `chips` table, listed by list (see [storage](../storage/spec.md)).
- **Ids:** the defaults keep the values that movement and downtime entries stored before chips existed, such as `legDay` and `reading`, so older entries already point at their chip. A chip the user adds gets a generated id of its own.
- **Where entries use chips:** one list names, for each chip list, the entry table and the field that holds its chips (the exercises of a movement entry, the activity of a downtime entry, the emotions of a mood entry, and, in a thought record, both its own emotions and those re-rated in its challenge). The Archived list's Delete and the backup repair both read it, so a new place that uses chips is added there once.
- **Code:** `src/chips/` holds the types, the defaults, the check that a stored row is a well-formed chip, reading and the choice check, the label and list rules with their plain-words errors, the changes (add, rename, move, archive and unarchive, and delete, each in one transaction), the list of where entries use chips with the live check of which chips are in use, the live-query hook, the helpers for what a picker offers and for dropping chips that no longer exist, and the components of the Settings entry and of the screen (the tabs, the list section, the active row, the archived row and the add form). The delete question reuses the shared confirmation control in `src/shared/`. The emotion chips are read by `src/mood/`, `src/routine/`, `src/thoughts/` and `src/insights/`. `src/screens/ManageChipsScreen.tsx` is the screen, and its address is in `src/navigation/`. Tests are in `tests/chips/`, `tests/db/`, `tests/screens/`, `tests/shared/`, `tests/movement/`, `tests/downtime/` and `tests/backup/`.

## Rules and edge cases

- **Archive first, delete only what nothing uses:** a chip that is no longer wanted is archived, so history never points at nothing. Only an archived chip that no entry uses can be deleted. A chip counts as used when a movement entry lists it as an exercise, a downtime entry has it as its activity, a mood entry names it, or a thought record names it in its emotions or in its challenge, even if that entry is damaged in some other way, so a chip a recoverable entry points at is never deleted. Deleting frees the chip's name and a place in the list's limit.
- **How a delete is checked:** the check that nothing uses the chip and the delete run in one transaction over the chips and the entry tables, so an entry saved in another tab cannot slip in between. An active chip, a chip an entry uses and a chip that has gone are each refused in plain words and nothing changes. While it cannot be told whether entries use a chip, no Delete is offered.
- **Archived chips still count:** an archived chip counts towards the list limit, and its name is still taken, until it is deleted.
- **Names:** trimmed, not blank, at most 24 characters, and different from every other chip in the same list, ignoring case, archived chips included. A chip may keep its own name or change only its case. The same name can be used in the other list.
- **Size:** a list holds at most 30 chips, archived ones included. At the limit Add is off and a calm message says why.
- **The last active chip:** it cannot be archived, so a form always has something to choose, and so it can never be deleted. Unarchiving a chip is always allowed.
- **Fresh reads:** every change runs in one transaction that reads the list again first, so it never works from a list that has changed in the meantime. A chip that has gone is reported calmly.
- **Moving:** archived chips keep their own places between the others. The places are written out again as 0, 1, 2 and so on, so the order holds even if two chips ever shared a position.
- **The choice check:** when an entry is saved, in the same transaction, every chosen id must be a chip of the right list, and must not be archived unless the entry already uses it. A chip of the other list, an unknown id or an archived one is refused with the tracker's usual message and nothing is saved. Mood entries and thought records are checked the same way, and the emotions an entry or record already holds, a record's challenge included, stay allowed. A challenge's feelings must equal the record's own, so they are not checked again and a record whose emotions were archived can still be challenged. A form that still holds a chip archived since it was chosen is refused the same way, and the chip can be taken back.
- **Unreadable rows:** a chip row that is not well formed is left out of every list and never deleted.
- **Old backups:** a backup made before chips existed restores with the default chips, one made before emotions were chips gets the default emotions added to the chips it holds, and a backup made before a chip was deleted brings that chip back. An entry that names a chip the backup does not hold, in any version, gets an archived chip labelled with that id, so the entry is kept. An id that already belongs to a chip, in whatever list, is never added twice. A file with a malformed chip row, or two chips with the same id, is refused as damaged and nothing changes.
- **Older entries need no change:** entries made before chips existed already hold the default ids: the exercise and activity keys, and the emotion names.
- **Touch and look:** controls, the chevrons and the tabs included, are at least 48 px tall, nothing is cut off down to a 320 px screen, the three tabs keep icon and label on one line, and warnings use the calm muted theme. Everything works offline.

## Related

- [storage](../storage/spec.md): the table that holds the chips, and how it is created and seeded.
- [backup](../backup/spec.md): chips are exported and restored, and repaired when an entry points at a missing one.
- [movement](../movement/spec.md): its exercises are the exercise chips.
- [downtime](../downtime/spec.md): its activities are the activity chips.
- [app-shell](../app-shell/spec.md): Settings and the address of the Manage chips screen.
- [mood-log](../mood-log/spec.md): its entries and forms choose emotions from the emotion chips.
- [thoughts](../thoughts/spec.md): its records and their challenges name emotion chips.
- [insights](../insights/spec.md): counts emotions by chip and shows their current names.
