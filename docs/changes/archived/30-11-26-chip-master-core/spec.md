---
title: Chip master core
type: feat
priority: medium
status: done
date: 2026-11-30
modules: [storage, backup, movement, downtime]
synced: true
epic: chip-master
---

## User Story

As a user, I want the exercise and activity choices kept as a stored list of my own, so that I can later change them without losing or breaking my history.

## Goal

Replace the fixed exercise and activity lists with a stored master list, so later tickets can let the user manage it. This ticket changes how choices are kept; it adds no new screen.

## Scope

In scope: a stored master for exercises (movement) and activities (downtime); seeding it with today's defaults; moving existing entries onto it; saving it in backups.

Out of scope: any screen to manage chips (see `30-11-26-manage-chips-screen`), emotions (see `30-11-26-emotions-on-chip-master`), body areas, and any change to the forms' look or wording.

## Behavior

- Exercises and activities each become a list of chips with a stable identity and a label. Entries point to a chip, not to its text.
- A new database starts with today's defaults, in today's order: Full body, Leg day, Core day, Jogging and Sport; Reading, Gaming, Writing and Meditation.
- The movement and downtime forms, lists and cards work as today. Pickers show the active chips in the master's order, and entries show the chip's current label.
- A device that already holds entries is upgraded on open: the defaults are seeded and every entry is pointed at its chip, with nothing visibly changed.
- A chip can be hidden. A hidden chip is not offered in pickers, but entries that use it keep showing it, and editing such an entry keeps it.
- Backups carry the chip lists. A backup made before this change restores correctly: each saved label is matched to the default chip of the same name, and a label that matches none becomes a hidden chip so the entry is kept.

## Decisions

- Hide, never delete, so history never points at nothing.
- Stable identity plus editable label, so a later rename shows everywhere, old entries included.
- Rejected: keeping entries as plain text (a rename would leave history stale) and hard deletion.

## Constraints and edge cases

- The upgrade must never stop the app opening; a row it does not recognise is left as it is, and running it twice changes nothing.
- Seeding runs once, when the lists are first created, and never restores a default the user later hides or renames.
- The "must come from the list" check becomes: the chip exists, and is active unless the entry already uses it.
- Old backups of every earlier version still import. A file with a malformed chip row is refused with a plain message and nothing changes.
- Chips are registered for backup, as every table must be.
- Insights and the Home summary do not use these lists.
- Two labels in an old backup that differ only in case map to the same chip.

## Acceptance Criteria

- [x] When the user opens Movement or Downtime after the upgrade, their existing entries look exactly as before.
- [x] When the user adds an entry, the same exercises and activities are offered, in the same order, as before.
- [x] When the user exports a backup and restores it, the entries and chip lists come back unchanged.
- [x] When the user restores a backup made before this change, every entry appears with the right exercise or activity.
- [x] A hidden chip is no longer offered when adding an entry, yet entries that used it still show it.
