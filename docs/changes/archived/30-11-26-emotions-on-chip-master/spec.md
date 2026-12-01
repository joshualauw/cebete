---
title: Emotions on the chip master
type: feat
priority: medium
status: done
date: 2026-11-30
modules: [mood-log, thoughts, insights, storage, backup, app-shell]
synced: true
depends_on: [30-11-26-chip-master-core, 30-11-26-manage-chips-screen]
epic: chip-master
---

## User Story

As a user, I want to manage my own list of emotions like my exercises and activities, so that I can name my feelings in my own words.

## Goal

Move the twelve preset emotions onto the chip master and let the user manage them, with a rename showing in every mood entry and thought record.

## Scope

In scope: emotions as a third list in the master; moving mood entries and thought records onto it; insights following it; backups; an Emotions section on the "Manage chips" screen.

Out of scope: body areas, any change to ratings (still 0 to 10), and merging chips. It needs `30-11-26-chip-master-core` and `30-11-26-manage-chips-screen`.

## Behavior

- A new database starts with the twelve current emotions, in order.
- On upgrade, every stored emotion is pointed at its chip, in mood entries and in thought records (at capture, after a challenge and in tests). What the user sees stays the same.
- The mood form, the routine forms' mood section and the thought record flow offer the active emotions in the master's order. Everything that shows an emotion uses its current label.
- The "Manage chips" screen gets an Emotions section with the same actions, wording and rules as the other lists.
- An archived emotion is not offered, but entries and records that used it keep showing it, and it keeps counting in the Home summary.
- The Home summary's most frequent emotions follow the master: ties keep the master's order, and each row shows the current label.
- Backups carry the emotion list. A backup made before this change restores correctly, each label matched to the default of the same name; a label that matches none becomes an archived chip so nothing is lost.

## Decisions

- Same pattern as the other lists: stable identity, editable label, archive and never delete.
- Emotions come last, as their reach is wide.

## Constraints and edge cases

- The upgrade must cover every place an emotion is stored; a missed place would silently drop an emotion from history. Tests run it on old data and check only the representation changes.
- The upgrade never stops the app opening, leaves unrecognised rows alone, and is harmless to run twice.
- The one-to-three rule, ratings and validation are unchanged. An entry with an archived emotion can be edited and keeps it.
- Labels follow the other lists' rules, and the last active emotion cannot be archived. Pickers must fit down to 320 px.
- Old backups still import.

## Risks and open questions

- If planning shows this is too large, split the data move from the screen.
- Build after `30-11-26-chips-archive-restyle`, so the section matches it.

## Acceptance Criteria

- [x] When the user opens the mood form after the upgrade, they see the same twelve emotions in the same order.
- [x] When the user opens past mood entries and thought records, every emotion and rating looks as before.
- [x] When the user adds an emotion on the "Manage chips" screen, it can be chosen in the mood form and the thought record.
- [x] When the user renames an emotion, the new name shows on past entries, thought records and the Home summary.
- [x] When the user archives an emotion, it is no longer offered, yet past entries still show it and the Home summary still counts it.
- [x] When the user restores a backup made before this change, all mood entries and thought records come back with the right emotions.
