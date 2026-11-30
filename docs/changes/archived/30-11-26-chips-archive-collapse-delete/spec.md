---
title: Collapsible archive and deleting unused chips
type: feat
priority: medium
status: done
date: 2026-11-30
modules: [chips]
synced: true
depends_on: [30-11-26-chips-archive-restyle]
epic: chip-master
---

## User Story

As a user, I want archived chips tucked away until I open them, and to delete a chip that nothing uses, so that the screen stays tidy and a mistaken chip can be removed for good.

## Goal

Keep the Manage chips screen short, and let the user remove a chip nothing uses, such as a typo.

## Scope

In scope: a collapsible archived list that shows its count while closed; a Delete action on archived chips that no entry uses.

Out of scope: deleting active chips or chips in use, undoing a delete, remembering whether the list was open, and emotions (`30-11-26-emotions-on-chip-master` applies the same rules to them later, checking mood entries and thought records). It builds on `30-11-26-chips-archive-restyle`.

## Behavior

- **Folded list:** when a list has archived chips, a button under the add field reads "Archived (3)" while closed, and no archived chip shows. Opening it shows the slim rows and the button reads just "Archived", without the count. Closing brings the count back, and archiving or unarchiving while closed changes it. It starts closed every time the screen opens. With nothing archived there is no button.
- **Delete:** an archived row shows Delete next to Unarchive only when no entry uses the chip, meaning no movement entry lists it as an exercise and no downtime entry has it as its activity. Delete asks "Delete this chip? This cannot be undone." inside the row, with Keep and Yes, delete.
- **After deleting:** the chip is gone, its name and a place in the 30-chip limit are free, the change is announced ("Deleted Yoga."), and focus goes to the Archived button. When the last archived chip goes, so does the button.

## Decisions

- Delete is only on archived rows: a mistaken chip is archived, then deleted. Active rows stay uncluttered, and the last active chip can never be deleted.
- This refines "archive, never delete": history never points at nothing, as only unused chips can go.
- Rejected: Delete on active rows (it crowds them), and remembering the open state.

## Constraints and edge cases

- The check that nothing uses the chip and the delete happen together, so an entry saved in another tab cannot slip in between. If the chip turns out to be in use, the delete is refused with a calm message and the chip stays.
- A failed delete shows a calm message, and the question stays open.
- A form open in another tab that had chosen the deleted chip drops it instead of staying stuck.
- An older backup still restores: an entry naming a deleted chip gets an archived chip back.
- Controls are at least 48 px tall and work down to 320 px. The folded list's button works by keyboard and says whether it is open.

## Acceptance Criteria

- [x] When a list has archived chips, the screen shows an "Archived" button with their count, and no archived chip.
- [x] When the user opens it, the archived chips appear and the count is gone; closing it brings the count back.
- [x] When an archived chip is used by no entry, it shows Delete next to Unarchive; a chip in use has none, and an active chip never has one.
- [x] When the user confirms the question, the chip is deleted and its name can be used again.
- [x] When the user chooses Keep, nothing changes.
- [x] When the user archives a chip while the list is closed, the count goes up.
