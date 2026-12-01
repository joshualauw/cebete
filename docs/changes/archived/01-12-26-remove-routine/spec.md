---
title: Remove the Routine feature
type: refactor
priority: medium
status: done
date: 2026-12-01
modules: [app-shell, chips, mood-log, storage, backup, sleep, movement, downtime]
synced: true
---

## User Story

As the only user of cebete, I want the Routine feature removed entirely, so that the app is focused on mood and thoughts again.

## Goal

The sleep, movement and downtime logs go unused. Removing them, with everything that exists only for them, leaves a smaller app centred on mood and thoughts, while keeping Manage chips for emotions.

## Scope

In scope:

- The Routine section: its sleep, movement and downtime screens and the switcher between them.
- The link between a mood entry and a routine entry: the "Also log how I feel" box, the source line, and the "See entry" and "See mood" links.
- The exercise and activity chip lists. Manage chips keeps the emotion list only.
- The stored routine data, in the database and in backups.
- The docs: the sleep, movement and downtime specs are deleted, and every other spec that mentions Routine is updated.

Out of scope: any change to how mood entries, thought records, coping items or emotion chips work; bumping the app version. The archived Routine tickets stay untouched as records and are related work (for example `28-11-26-routine-tab` and `29-11-26-mood-from-routine`).

## Behavior

- The bottom bar shows four items: Home, Mood, Thoughts and Settings. Routine addresses no longer exist and lead Home like any unknown address.
- The Mood screen and its form know nothing of routine entries. A mood entry that used to be linked to one is shown as an ordinary entry.
- Settings still has a Chips section. Its "Manage chips" screen shows the emotion list directly, with no tabs, and still lets the user add, rename, reorder, archive and delete emotions. The old per-list addresses lead to it, and the section's wording no longer mentions exercises or activities.
- When the app opens a database that holds routine data, that data is deleted for good: every sleep, movement and downtime entry, and the exercise and activity chips. Mood entries, thought records, coping items and emotion chips are kept.
- A new backup holds no routine data.

## Decisions

- **Delete the data, no safety net:** the user chose plain removal, with no export or warning first.
- **Old backups still restore:** the user has no backup with routine entries, but a backup file lists every table, even an empty one. Earlier backups are therefore still accepted, with their routine parts ignored. Rejected: refusing them, which would strand every earlier backup.
- **One ticket:** a split would leave the data layer pointing at deleted screens, or screens reading tables that are gone.
- **Manage chips without tabs:** a tab row with one tab adds nothing.
- **Chips otherwise unchanged:** only the exercise and activity rows go, avoiding a second migration.

## Constraints and edge cases

- The upgrade must never stop the app from opening, must be safe to run again, and must leave rows it does not recognise as they are.
- A formerly linked mood entry loses only its link. Id, emotions, ratings, note and time stay.
- The rule that every database table is registered for backup still holds, and a backup made at any earlier version still upgrades and restores.
- Backup counts and messages no longer mention routine entries.
- Apart from the archived tickets, nothing in the app or the docs may still refer to Routine, sleep, movement, downtime, exercises or activities.

## Risks and open questions

- The deletion cannot be undone. Anyone who wants that data must back it up with the earlier app version first.

## Acceptance Criteria

- [x] When the user opens the app, the bottom bar shows Home, Mood, Thoughts and Settings and no Routine item, and an old Routine address leads Home.
- [x] When the user logs, edits or deletes a mood entry, nothing about a routine entry is offered, and an entry that used to be linked is shown as an ordinary one.
- [x] When the user opens Settings and then Manage chips, the emotion list is shown directly with no tabs, and adding, renaming, reordering, archiving and deleting an emotion still work.
- [x] When an existing database with sleep, movement and downtime entries is opened, those entries and the exercise and activity chips are gone, and every mood entry, thought record, coping item and emotion chip is still there.
- [x] When the user exports a backup, it holds no routine data.
- [x] When the user restores a backup made before this change, it restores, the routine parts are ignored, and everything else in it comes back.
- [x] The docs describe an app without Routine, and the sleep, movement and downtime specs no longer exist.
