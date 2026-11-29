---
title: Add a downtime log to Routine
type: feat
priority: medium
status: done
date: 2026-11-29
modules: [downtime, app-shell, storage, backup]
synced: true
---

## User Story

As a user, I want to log how I spend my free time and for how long, so that I can see when I rested or did what I enjoy, next to my sleep and movement.

## Goal

Add a downtime log to Routine as a plain, private record of one activity and its minutes, as the third tracker in the Routine switcher.

## Scope

In scope:

- Downtime as a third entry in the Routine switcher, after Sleep and Movement.
- A downtime screen to add, view, edit and delete entries.
- Downtime entries kept on the device and included in backups.

Out of scope: timers, streaks, targets, reminders, a summary, custom activities, an "Other" activity, and any link to mood, sleep, movement or coping.

Related work, already closed: `29-11-26-movement-log` (the switcher and the entry flow this copies) and `28-11-26-routine-tab` (which reserved a third slot, then called Meditation).

## Behavior

- **Switcher:** Routine shows Sleep, Movement and Downtime. Downtime opens at `/routine/downtime`, and Routine stays highlighted in the bottom bar.
- **An entry:** one moment (date and time, starting at now and editable), exactly one activity, the minutes spent, and an optional note with the same length limit as other notes.
- **Activities:** chosen from chips in the style of the mood picker, but one at a time: Reading, Gaming, Writing, Meditation. The list is fixed; anything else goes in the note.
- **Minutes:** a whole number, required, from 1 to 720.
- **The list:** newest first, updating by itself. Each entry shows its activity, the minutes, the day and the time of day, and the note if any. There is a calm empty state, and a calm message if entries cannot be loaded.
- **Adding, editing, deleting:** the same flow as the movement log. Save stays off until an activity and valid minutes are given.

## Decisions

- Named Downtime, not Mindfulness or Meditation: reading, gaming and writing are not mindfulness practices.
- One activity per entry, because only one can be done at a time. Two activities in a session means two entries.
- Minutes are required, since they are the point of the record. Optional minutes were rejected.
- A fixed list only, with no "Other"; the note covers the rest.
- Entries may share a time, as in movement.

## Constraints and edge cases

- An entry cannot be in the future. Minutes outside 1 to 720, or not whole, are explained in plain, calm words and nothing is saved.
- A damaged stored entry is left out of the list, never deleted.
- Downtime entries do not count towards the Home backup reminder.
- Works offline. Touch targets stay comfortably large on a phone.
- Switching trackers, reloading, and Back and Forward keep the user where they were.
- Old backups without downtime still restore.

## Risks and open questions

- Four fixed activities will miss some hobbies. The note covers them; a custom list can come later.

## Acceptance Criteria

- [x] When the user opens Routine, the switcher offers Sleep, Movement and Downtime, and the other two work as before.
- [x] When the user picks Downtime, the downtime screen opens and Routine stays highlighted in the bottom bar.
- [x] When the user adds an entry with one activity, minutes, a time and an optional note, it appears at the right place in the list with its activity, minutes, day and time.
- [x] While no activity is chosen or the minutes are missing, the entry cannot be saved.
- [x] When the user edits or deletes an entry, the list shows the change.
- [x] When there are no entries, a friendly empty state is shown.
- [x] After a backup is exported and restored, the downtime entries are back.
