---
title: A mood entry can come from a routine entry
type: feat
priority: medium
status: done
date: 2026-11-29
modules: [mood-log, storage, backup]
synced: true
epic: routine-mood-link
---

## User Story

As a user, I want a mood entry to remember which routine entry it came from, so that I can see what I was doing when I felt it.

## Goal

Let a mood entry carry an optional source (a sleep, movement or downtime entry), keep it in backups, and show it on the mood card. This is the foundation for logging a mood from a routine form.

## Scope

In scope:

- An optional source on a mood entry: which tracker and which entry.
- A plain "From …" line on the mood card.
- The source saved in backups and restored with them.

Out of scope: creating a source (`29-11-26-mood-from-routine`), links and jumping (`29-11-26-mood-routine-jump`), showing the mood on routine cards, removing a source by hand, and any insight built on it. Nothing in the app creates a source until the next ticket, so this one is proved with stored data.

## Behavior

- **No source:** a mood entry looks and behaves exactly as today.
- **With a source:** a muted line sits under the note, with the tracker and a short description of that entry: "From Sleep · 7 h 30 min", "From Movement · Leg day and Core day" or "From Downtime · Gaming, 45 min". It is plain text for now.
- **Missing source:** if the source entry no longer exists, the line is not shown and the mood is unaffected.
- **Editing:** editing a mood on the Mood screen keeps its source. Its time and note stay freely editable, so they may differ from the routine entry's.
- **Backup:** the source travels with the mood and is restored with it. A backup made before this change restores with moods unchanged and without sources.

## Decisions

- The source is stored on the mood, in one direction. The routine side is found by lookup in a later ticket.
- The mood keeps its own time and note, so ordering, ranges and the Home summary work as today.
- Rejected: a mood with no time or note of its own that reads them from the routine entry and is deleted with it. It would touch every reader of moods, need cross-table checks in backups, and put the ratings at risk when a routine entry is deleted.
- Each tracker supplies its own name and short description, so the mood module stays generic and a new tracker can join without changing it.

## Constraints and edge cases

- A source points to exactly one entry of one of the three trackers.
- A malformed source never hides or breaks the mood: it is ignored and the mood shows as an ordinary entry.
- Existing entries need no conversion.
- The Home summary and the backup reminder count a mood with a source like any other.

## Acceptance Criteria

- [x] When a mood entry has a source, its card shows a muted "From …" line naming the tracker and the entry.
- [x] A mood entry without a source looks as it did before.
- [x] When the source entry no longer exists, the mood is shown without the line.
- [x] When the user edits a mood that has a source, the source line stays.
- [x] After a backup is exported and restored, moods keep their sources.
- [x] A backup made before this change restores with its moods intact and no sources.
