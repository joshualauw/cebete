---
title: Add a sleep log
type: feat
priority: medium
status: done
date: 2026-11-28
modules: [sleep, storage, backup]
synced: true
epic: sleep-tracking
---

## User Story

As someone practising CBT, I want to log when I went to bed and when I woke up, so that I can see how much I really sleep, as the book's Sleep Schedule page asks.

## Goal

Give the user a private sleep log kept on the device, modelled on the book's Sleep Schedule page: bed time, wake-up time and time asleep. It is a plain record of numbers, with no mood link and no judgement.

## Scope

In scope:

- Adding, listing, editing and deleting sleep entries, each with an optional note.
- Keeping entries on the device and including them in backups (see [storage](../../specs/storage/spec.md) and [backup](../../specs/backup/spec.md)).
- A sleep screen reachable at its own address, `/routine/sleep`.

Out of scope: the bottom-bar item (the follow-up ticket `28-11-26-routine-tab`), a week summary, movement and meditation, any comparison or correlation with mood, scores, sleep targets or advice, bedtime-routine prompts, reminders, a Home quick action, and changes to Insights or Home.

## Behavior

- **The list:** newest first by wake-up time. Each entry shows its date, "bed → wake", the time asleep such as "7 h 30 min", and the note if any. While the first read is under way nothing is shown; with no entries a friendly empty state appears; if entries cannot be loaded, a muted message appears.
- **Adding:** a form with a bed time, a wake-up time and an optional note with a length counter. It is built for the morning: wake-up starts at the current moment and bed time at last night, and both can be changed. The time asleep is shown from the two times and never typed.
- **Which day:** a night belongs to the day the user woke up.
- **Editing and deleting:** the same pattern as the mood log (see [mood-log](../../specs/mood-log/spec.md)): edit in place with the form filled, delete with an inline question, one form open at a time, calm messages, and saves and deletes announced politely.
- **Backups:** sleep entries are saved in a backup and restored from one. A backup made before sleep existed restores with an empty log.

## Decisions

- A nap is an ordinary entry; there is no nap flag.
- Rejected: correlating sleep with mood through a computed score (emotions are counted, not scored, and the result would suggest a cause), a "how rested" rating or emotions on each night, and a hub page holding one card.
- The week summary is left for later; only the log is built now.

## Constraints and edge cases

- Wake-up must be after bed time and not in the future.
- Entries cannot overlap; one may start exactly when another ends.
- One entry is at most 24 hours long.
- A rejected entry is explained in plain words and nothing is saved. The rules apply to adding and editing alike.
- The time asleep is real elapsed time, so a clock change does not distort it.
- The note follows the mood note's limit, and a blank note is left out.
- A damaged row is left out of the list, never deleted.
- The new table raises the database version to 6; an older database opens with an empty log, and an older app refuses a newer backup.
- The table must be registered for backup, or the backup test fails.
- Controls are at least 48 px tall, the look stays calm, and everything works offline.

## Acceptance Criteria

- [x] When the user opens the sleep screen with no entries, a friendly empty state is shown.
- [x] When the user opens the form, wake-up is set to now and bed time to last night, and the time asleep shown follows the two times.
- [x] When the user saves bed and wake-up times, with or without a note, the entry appears in the list with its date, times and time asleep.
- [x] When the user edits an entry, the changes show and the entry sits where its wake-up time places it.
- [x] When the user confirms deleting an entry, it disappears from the list.
- [x] When the times make no sense (wake-up before bed time, in the future, or overlapping another entry), nothing is saved and the reason is explained in plain words.
- [x] After the user exports a backup and restores it, the sleep entries are back; a backup from before sleep restores with an empty log.
- [x] After the app is reloaded, the saved entries are still there.
