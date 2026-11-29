---
title: Add a movement log to Routine
type: feat
priority: medium
status: done
date: 2026-11-29
modules: [movement, app-shell, storage, backup]
synced: true
---

## User Story

As a user, I want to log the exercise I do, so that I can see when I moved and what I did, next to my sleep.

## Goal

Add a movement log to Routine as a plain, private record, and give Routine a switcher so Sleep and Movement share the tab.

## Scope

In scope:

- A Sleep / Movement switcher at the top of Routine, in the style of the 7 or 30 day toggle.
- A movement screen to add, view, edit and delete entries.
- Movement entries kept on the device and included in backups.

Out of scope: duration, calories, targets, streaks, advice, custom exercise types, any summary or link to mood or sleep, a Meditation entry in the switcher, and any change to the sleep log itself.

Related work, already closed: `28-11-26-routine-tab` (the Routine item and its plan for a switcher) and `28-11-26-sleep-log`.

## Behavior

- **Switcher:** Routine shows Sleep and Movement at the top. Sleep stays where it is (`/routine` and `/routine/sleep`); Movement opens at `/routine/movement`. Routine in the bottom bar is highlighted on both. The screen title may become "Routine", with the switcher under it.
- **An entry:** one moment (date and time, starting at now and editable), one to three exercises, and an optional note with the same length limit as mood and sleep notes.
- **Exercises:** chosen from chips in the style of the mood picker: Full body, Leg day, Core day, Jogging, Sport. The list is fixed.
- **The list:** newest first, updating by itself. Each entry shows its exercises, the day and the time of day, and the note if any. There is a calm empty state, and a calm message if entries cannot be loaded.
- **Adding, editing, deleting:** the same flow as the sleep log: "Add entry" opens a form, editing reopens it filled in place, and deleting asks a question inside the entry. Only one form or question is open at a time.

## Decisions

- One moment per entry, not a start and end, because a workout is a moment and not a span like sleep.
- Several exercises allowed, since days are mixed (for example core after a jog). Capped at three, like mood.
- Switcher on one screen per tracker, not one combined feed or stacked sections: simpler, and each tracker keeps its own list and form.
- A new ticket, not a reopening of the closed Routine tab ticket.

## Constraints and edge cases

- An entry needs at least one exercise and cannot be in the future. Rejections are explained in plain, calm words.
- A damaged stored entry is left out of the list, never deleted.
- Works offline. Touch targets stay comfortably large on a phone.
- Switching trackers, reloading, and Back and Forward keep the user where they were.
- Old backups without movement still restore.

## Risks and trade-offs

- A fixed list of five exercises will miss some activities. Users can add a note for the rest; a custom list can come later.
- Without duration or intensity, the record says little about effort. This is deliberate, to stay a plain log.

## Acceptance Criteria

- [x] When the user opens Routine, a switcher offers Sleep and Movement, and Sleep is shown as before.
- [x] When the user picks Movement, the movement screen opens and Routine stays highlighted in the bottom bar.
- [x] When the user adds an entry with one to three exercises, a time and an optional note, it appears at the right place in the list with its exercises, day and time.
- [x] When the user edits or deletes an entry, the list shows the change.
- [x] When there are no entries, a friendly empty state is shown.
- [x] After a backup is exported and restored, the movement entries are back.
