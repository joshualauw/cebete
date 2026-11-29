# Tasks

Design notes (so the review has the whole picture):

- **The jump is a one-time request in the history entry**, the same way Home's quick actions ask a section to open its form. It names the entry to land on (`{ focusEntry: id }`) and is read once when the screen appears, then cleared by replacing the history entry, so Back returns to where the user was and a reload does not jump again. A new small file in `src/navigation/` holds the request and its reader, and one hook reads and clears it for the four screens.
- **Landing on the entry.** The list puts the id in a pending slot, and the entry's card, when it appears, takes focus and the slot is emptied. Focusing an element makes the browser scroll it into view at once, so there is no animation to switch off for people who prefer reduced motion, and focus alone shows where the user landed. The card gets a visible focus outline and some scroll margin, so the fixed bottom bar never covers it. The slot is emptied after the first landing, so closing an edit form later does not pull focus back to the card.
- **If the entry is gone,** no card claims the request and the screen simply opens as usual, with no error and no scroll.
- **Cheap lookup for the routine cards.** Every routine card needs to know its mood. One live query per list builds a map from entry id to mood in a single pass over the mood entries, and the list hands each card its own mood. A query per card would scan all moods once per card.
- **The mood line on a routine card** shows the emotions with their ratings as small, softly tinted chips, smaller and calmer than the mood picker, then the "See mood" link. Each chip says its emotion and rating in words, and nothing relies on colour. The mood's note is not repeated.
- **The mood card's line** keeps its "From …" text and gains a "See entry" link on the same row. Each tracker's address comes from the same small list that already names the trackers, so the mood module stays generic. Because the line is shown only when the routine entry is found, a link that cannot be followed is never shown.
- **Links are real links** to the other screen, with the request carried in the link's state. Each is at least 48 px tall and has a name that says which entry it opens.
- **No data changes.** Nothing is stored or migrated, and backups are untouched.

## Group 1: Landing on a chosen entry

Covers: the rules behind AC 2, 3, 4, 6

- [x] `src/navigation/focusEntry.ts`: the request that names an entry to land on, and a reader that accepts only a whole-number id and ignores anything else
- [x] `src/navigation/useEntryFocusRequest.ts`: read the request once when a screen appears and clear it by replacing the history entry, without disturbing a request to open a form
- [x] `src/navigation/useJumpFocus.ts`: a hook for a card that is the target: it focuses the card once it appears, then tells its list to forget the request
- [x] The four lists (`MoodList`, `SleepList`, `MovementList`, `DowntimeList`) take the id to land on, hold it until it has been used, and mark the matching card; the four cards (`MoodEntryItem`, `SleepEntryItem`, `MovementEntryItem`, `DowntimeEntryItem`) can be focused, show a visible outline, and keep clear of the bottom bar; the four screens read the request and pass it on
- [x] Test `tests/navigation/focusEntry.test.ts`: the request is read back, and a flag that is missing, not a whole number, negative text or another note is ignored, even next to the open-the-form note
- [x] Test `tests/screens/EntryJump.test.tsx`: for each of the four screens, arriving with the request focuses that entry's card; arriving without it focuses nothing; an id that does not exist opens the screen normally with no error; the request is gone from the history entry afterwards; closing an edit form on that card later puts focus back on its Edit action, not on the card
- [x] Run checks in order: typecheck → format → lint → build → test (all must pass)

## Group 2: The mood on a routine card, and the link to it

Covers: AC 1, 2, 5

- [x] `src/routine/useLinkedMoods.ts`: a live map from routine entry id to its mood for one tracker, built in one pass over the mood entries and ignoring a bad source
- [x] `src/routine/RoutineMoodLine.tsx`: the quiet line with the emotions and ratings as compact, softly tinted chips, each with its rating said in words, and the "See mood" link to the Mood screen carrying the request for that mood
- [x] `SleepList`, `MovementList` and `DowntimeList` build the map and give each card its mood; `SleepEntryItem`, `MovementEntryItem` and `DowntimeEntryItem` show the line under the note when they have one
- [x] Test `tests/routine/RoutineMoodLine.test.tsx`: the emotions and their ratings are shown in words, the link goes to the Mood screen, and the mood's note is not repeated
- [x] Test `tests/routine/useLinkedMoods.test.tsx`: the map holds the mood of each entry for the right tracker only, the same id in another tracker is not a match, and it updates by itself when a mood is added, changed or deleted
- [x] Test `tests/screens/RoutineMoodLine.screens.test.tsx`: on each routine screen a card with a mood shows the line and one without shows none; deleting the mood removes the line by itself; following "See mood" opens the Mood screen with that mood in view and focused, and Routine is no longer current in the bottom bar
- [x] Run checks in order: typecheck → format → lint → build → test (all must pass)

## Group 3: The link back from a mood card

Covers: AC 3, 4, 5, 6

- [x] `src/routine/sources.ts`: each tracker also gives the address of its screen
- [x] `src/mood/MoodSourceLine.tsx`: keep the "From …" text and add the "See entry" link to the tracker's screen on the same row, with the request for that entry, at least 48 px tall and named after the entry it opens; still nothing at all while the source entry is missing
- [x] Update `tests/mood/MoodSourceLine.test.tsx`: the link is there for each of the three trackers, points at the right screen, is named after the entry, and is absent whenever the line is absent
- [x] Test `tests/screens/EntryJump.back.test.tsx`: following "See entry" opens the tracker's screen with that entry in view and focused, and Routine is current in the bottom bar; Back after a jump returns to the screen the user came from; a reload of the screen after a jump does not jump again; after the routine entry is deleted its mood loses the line and the link
- [x] Check in a production preview, on an emulated phone, that after a jump in each direction the entry is in view, focused and clear of the bottom bar, and that the routine card's chips look calm and fit a narrow screen; stop the preview when done
- [x] Run checks in order: typecheck → format → lint → build → test (all must pass)
