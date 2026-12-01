---
title: Manage chips screen
type: feat
priority: medium
status: done
date: 2026-11-30
modules: [app-shell, movement, downtime]
synced: true
depends_on: [30-11-26-chip-master-core]
epic: chip-master
---

## User Story

As a user, I want to add, rename, reorder and hide my exercises and downtime activities, so that the choices match what I actually do and I no longer put "other" things in the note.

## Goal

Give the stored chip master from `30-11-26-chip-master-core` a screen, so the user can shape the exercise and activity lists to their own life.

## Scope

In scope: a "Manage chips" screen reached from Settings, with a section for exercises and one for activities, each supporting add, rename, reorder and hide/show.

Out of scope: emotions (see `30-11-26-emotions-on-chip-master`), body areas, adding chips from inside a form, deleting chips for good, merging chips, and any change to the bottom bar. It needs the master from `30-11-26-chip-master-core`.

## Behavior

- Settings shows a "Manage chips" entry below Backup that opens the screen. It has its own address, so a reload and Back keep the user in place, and it works offline.
- Each section lists its chips in order. Hidden chips sit below under a quiet "Hidden" heading, each with a "Show again" action.
- **Add:** the user types a label; it joins the end of the list and is offered in the form at once.
- **Rename:** the label changes everywhere it is shown, old entries included.
- **Reorder:** the user moves a chip up or down; pickers follow the new order.
- **Hide / show:** a hidden chip leaves the pickers, but entries that used it still show it.
- Changes save as they are made and are announced politely. A failed save shows a calm message and the list stays as it was.
- The Movement and Downtime screens stop saying that anything else goes in the note.

## Decisions

- Settings, not the bottom bar: the bar is full, and Settings already holds Backup and About.
- Reorder with up and down buttons, not drag, so it works by keyboard and screen reader.
- Rejected: adding inside forms for now, since it clashes with the three-chip limit and the one-form-at-a-time rule.

## Constraints and edge cases

- A label is trimmed, not blank, at most 24 characters, and unique within its list ignoring case, hidden chips included. A refused label is explained in plain words.
- Each list holds at most 30 chips; at the limit, adding is off and a calm message says why.
- The last active chip of a list cannot be hidden, so a form never has nothing to choose.
- A form already open keeps working if a chip it uses is hidden or renamed elsewhere.
- Controls are at least 48 px tall, labels fit on one line down to 320 px, and warnings use the calm muted theme.

## Acceptance Criteria

- [x] When the user opens Settings, a "Manage chips" entry leads to a screen with the exercises and the activities.
- [x] When the user adds a chip, it appears in the Movement or Downtime form.
- [x] When the user renames a chip, the new name shows on the form and on past entries.
- [x] When the user moves a chip, the form offers the chips in the new order.
- [x] When the user hides a chip, it is no longer offered, past entries still show it, and showing it again brings it back.
- [x] When the user types a label that is empty, too long or already used, it is refused with a clear message.
