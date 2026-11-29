# Tasks

Design notes (so the review has the whole picture):

- **The source** is `{ tracker, id }` on a mood entry, where `tracker` is `sleep`, `movement` or `downtime` and `id` is the routine entry's id. It lives on the mood row, in one direction. It is optional, so existing rows need no conversion and no new stored version: the database schema and the backup registry stay as they are. Export already copies rows as stored, so the source travels with them.
- **Tolerant reading.** A source that is not well formed (unknown tracker, id not a whole number, wrong type) is ignored. The mood is still valid, still listed and still backed up. Row validation (`isMoodEntry`) is therefore not made stricter, and the list returns entries with a clean source or none.
- **Editing must not lose it.** The edit form never sends a source, and the update builds the saved row from the checked fields only, so the update has to carry over the source of the row it replaces. Without that, editing a mood would silently remove its source.
- **Generic mood module.** `src/mood/` owns the shape of the source. A small new folder, `src/routine/`, holds what the three trackers add: each one's name, and how to read one of its entries by id and describe it in a few words (Sleep: the time asleep, such as "7 h 30 min"; Movement: the exercises; Downtime: the activity and the minutes). The mood card only asks it for a line. A fourth tracker would join by adding itself there.
- **Live line.** The mood card reads its source entry through a live query, so the line appears, changes or disappears by itself when the routine entry is added, edited or deleted. While the first read is under way the line is not shown, and a missing or unreadable source shows nothing.
- **No way to create a source in the app yet.** `29-11-26-mood-from-routine` does that. Tests here store moods with a source directly.

## Group 1: A source on mood entries

Covers: AC 5, 6 (and the rules behind AC 2, 3, 4)

- [x] `src/mood/source.ts`: the three tracker names as a const list, the `SourceTracker` and `MoodSource` types, and a reader that turns an unknown value into a `MoodSource` or nothing when it is not well formed
- [x] `src/mood/types.ts`: `NewMoodEntry` gets an optional `source`
- [x] `src/mood/validation.ts`: `validateNewMoodEntry` keeps a well-formed source and drops a malformed one, without failing the entry; `isMoodEntry` stays as tolerant as it is
- [x] `src/mood/repository.ts`: adding keeps the source; an update keeps the source of the row it replaces (the edit never sends one); the list returns each entry with a clean source or none, and never leaves a mood out because of its source
- [x] Test `tests/mood/source.test.ts`: the reader accepts each tracker with a whole-number id, and ignores an unknown tracker, a fractional or text id, a missing field and a non-object
- [x] Test `tests/mood/repository.source.test.ts`: an added mood is stored and listed with its source, an entry without one has none, an update keeps the stored source, a stored row with a malformed source is still listed without it and is not deleted or reported as unreadable
- [x] Test `tests/backup/moodSource.test.ts`: export and restore give back the same moods with their sources, a backup made before this change restores with its moods intact and no sources, and a mood with a malformed source still restores
- [x] Run checks in order: typecheck → format → lint → build → test (all must pass)

## Group 2: The "From …" line on the mood card

Covers: AC 1, 2, 3, 4

- [x] `src/routine/sources.ts`: for each tracker, its name and a reader that finds one of its entries by id and describes it in a few words, or gives nothing when the entry is gone or unreadable; it reuses the trackers' own checks and wording
- [x] `src/routine/useSourceDescription.ts`: a live-query hook that reports loading, found with the line, or missing
- [x] `src/mood/MoodSourceLine.tsx`: the muted line "From Downtime · Gaming, 45 min", shown only when the source entry is found
- [x] `src/mood/MoodEntryItem.tsx`: show the line under the note when the mood has a source; moods without one render exactly as before
- [x] Test `tests/routine/sources.test.ts`: the description for a sleep, a movement and a downtime entry, and nothing for an id that does not exist or a damaged row
- [x] Test `tests/mood/MoodSourceLine.test.tsx`: the line shows for each of the three trackers, is absent without a source, is absent while the source is missing, and disappears by itself when the routine entry is deleted
- [x] Test `tests/screens/MoodScreen.source.test.tsx`: editing a mood that has a source keeps its source line, and its time and note stay editable
- [x] Run checks in order: typecheck → format → lint → build → test (all must pass)
