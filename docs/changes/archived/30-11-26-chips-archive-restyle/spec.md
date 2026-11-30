---
title: Archive wording and a tidier chips screen
type: refactor
priority: medium
status: done
date: 2026-11-30
modules: [chips, movement, downtime, backup, app-shell]
synced: true
depends_on: [30-11-26-manage-chips-screen]
epic: chip-master
---

## User Story

As a user, I want to archive and unarchive my chips on a tidier screen, so that managing them is clearer and quicker to scan.

## Goal

Say "archive" instead of "hide" everywhere the user sees it, and give the Manage chips screen a cleaner row layout: Rename and Archive together, chevron buttons to reorder, and a lean list of archived chips.

## Scope

In scope: the wording of the Manage chips screen, its Settings entry and its announcements; the layout of the active and archived rows.

Out of scope: any change to behavior, rules or limits; the section names (Exercises and Activities stay); renaming stored data, so no database or backup change. Related work: `30-11-26-manage-chips-screen`, archived.

## Behavior

- **Wording:** Hide becomes Archive, Show again becomes Unarchive, and the "Hidden" heading becomes "Archived". The screen's text, the Settings entry, the announcements ("Archived Sport.") and the messages follow, including the rule that at least one chip must stay active.
- **Active chip:** its name keeps a line of its own. Under it, Rename and Archive sit side by side. Move up and Move down become two icon-only chevron buttons stacked at the right edge, up above down, each still named after what it does and the chip, such as "Move Leg day up".
- **Archived chips:** each is a slim one-line row, with no card around it: the name on the left and Unarchive on the right. A name too long for the line wraps onto further lines, and the button stays at the right.
- Everything else works as it does today.

## Decisions

- Archived chips still count towards the 30-chip limit, and their names stay taken.
- The stored data keeps its current names. Only the words the user sees change.
- Rejected: renaming the sections after the tabs, since a tab is the log and the chips are only its choices; renaming stored data, which needs an upgrade and a backup conversion for vocabulary alone.

## Constraints and edge cases

- Every control, the chevrons included, is at least 48 px tall, and nothing is cut off down to a 320 px screen.
- Chevrons are off at the ends of the list. Archiving the last active chip is still refused with a plain message.
- Focus and announcements behave as before.
- "Hide" and "hidden" no longer appear for chips anywhere in the app.

## Risks and open questions

- Many tests find buttons by their old names.
- The layout needs a check in a real browser at narrow widths.

## Acceptance Criteria

- [x] When the user opens Manage chips, each active chip shows its name, Rename and Archive side by side below it, and up and down chevron buttons stacked at the right.
- [x] When the user moves a chip with a chevron, the order changes as before, and the chevron that cannot move is off.
- [x] When the user archives a chip, it leaves the pickers and appears under an "Archived" heading, and past entries still show it.
- [x] When the user opens the Archived list, each chip is one slim line with its name and Unarchive, and a long name wraps instead of being cut off.
- [x] When the user unarchives a chip, it returns to its old place in the list and in the pickers.
- [x] The screen, the Settings entry and the announcements say archive and unarchive, and never hide or show again.
