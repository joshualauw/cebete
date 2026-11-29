---
title: Log a mood from a routine form
type: feat
priority: medium
status: done
date: 2026-11-29
modules: [sleep, movement, downtime, mood-log]
synced: true
depends_on: [29-11-26-mood-source-link]
epic: routine-mood-link
---

## User Story

As a user, I want to log how I feel while I log a sleep, movement or downtime entry, so that I record the activity and the feeling together in one go.

## Goal

One form and one Save create a routine entry and a linked mood entry, reusing the routine's time and note.

## Scope

In scope: an "Also log how I feel" option in the Sleep, Movement and Downtime forms, and the choices when editing or deleting an entry that has a mood.

Out of scope: showing the mood on routine cards and jumping between them (`29-11-26-mood-routine-jump`), prompts after saving, guessing emotions from text, several moods per entry, and insights. Needs `29-11-26-mood-source-link` first.

## Behavior

- **Adding:** the form shows an unticked "Also log how I feel" box below the note. Ticking it reveals the Mood log's emotion chips (up to three) and 0 to 10 sliders. There is no second date or note field: the mood takes the routine's time and note, with the wake-up time for sleep. A blank note gives a mood without a note.
- **Saving:** with the box ticked, Save stays off until an emotion is chosen, with a hint. One Save creates both entries, linked, or neither. If it fails, a calm message appears and everything stays. Unticking drops the chosen emotions.
- **Editing an entry that has a mood:** its emotions show and can be changed. A second box, "Also update the mood's time and note", starts ticked only if they still match the entry's saved ones. Ticked, Save copies the new time and note to the mood; unticked, the mood keeps its own. The link stays either way.
- **Editing an entry with no mood:** the box is offered, so a mood can be added afterwards. A mood is removed on the Mood screen, not here.
- **Deleting an entry that has a mood:** the question offers "Also delete the mood entry", off by default. Left off, the mood stays as an ordinary mood. Ticked, both go in one step.
- **Drift:** a mood edited on the Mood screen may differ from its routine entry until the update box is used.

## Decisions

- The update and delete boxes are one-off choices at save time; nothing remembers them.
- Rejected: a stored "synced" setting, read-only time and note on linked moods, a prompt after every save, and a mood derived from the routine entry.
- One mood per routine entry.

## Constraints and edge cases

- The mood follows the Mood log's rules: one to three different emotions, a note no longer than a mood note, and a time not in the future.
- If the routine entry was deleted meanwhile, its "no longer exists" message applies and nothing is created.
- A mood logged this way counts like any mood, including for the Home backup reminder.

## Acceptance Criteria

- [x] When the user ticks "Also log how I feel" in a routine form, emotion chips and sliders appear, with no second date or note field.
- [x] When the user saves with an emotion chosen, the routine entry and a mood both appear, the mood with the routine's time (wake-up time for sleep) and note.
- [x] With the box ticked and no emotion chosen, the entry cannot be saved.
- [x] When the user edits an entry that has a mood, they can change its emotions and choose whether its time and note follow.
- [x] When the user deletes an entry that has a mood, they can delete the mood too; otherwise it stays.
- [x] A mood edited on the Mood screen may differ in time and note from its routine entry.
