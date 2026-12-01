---
title: Show the Manage chips lists as tabs
type: refactor
priority: medium
status: done
date: 2026-11-30
modules: [chips, app-shell]
synced: true
---

## User Story

As a user, I want the Manage chips screen to show one list at a time behind tabs, so that I do not have to scroll through every list to reach the one I want.

## Goal

The Manage chips screen is about 5,500 px tall on a 320 px phone, with Emotions alone taking about half. Showing one list per tab shortens the scroll and reuses the pattern the user already knows from Routine.

## Scope

In scope: a tab row for Exercises, Activities and Emotions, an address for each tab, and showing only the chosen list.

Out of scope: a more compact active chip row (to be judged after the tabs are used), remembering the last tab, and collapsible sections.

Related work, all archived: `30-11-26-manage-chips-screen`, `30-11-26-chips-archive-restyle`, `30-11-26-chips-archive-collapse-delete` and `30-11-26-emotions-on-chip-master`.

## Behavior

- Under the heading and intro text, a row of three tabs: Exercises, Activities and Emotions. Each carries a small icon beside its label, the one of the part of the app it feeds: the dumbbell of Movement, the open book of Downtime and the Mood icon of the bottom bar.
- The tabs look and behave like the Routine tabs: equal width, a soft tint and bold text on the current tab, and muted others. Each is a link to its own address, so a reload or the browser's back and forward buttons keep the user on their tab. The row is a navigation landmark named "Chip lists".
- The addresses are `/settings/chips/exercises`, `/settings/chips/activities` and `/settings/chips/emotions`. The bare `/settings/chips` leads to the Exercises tab, replacing its own history entry so Back returns to where the user came from.
- Only the chosen list is shown. Adding, renaming, moving, archiving, unarchiving and deleting chips work as before, within that list.
- The Archived list of a tab starts folded each time the tab is shown.
- The spoken announcements stay on the screen. Switching tabs clears the last one.
- The link back to Settings and the highlight of Settings in the bottom bar are unchanged.

## Decisions

- One tab per list, Exercises first and the default. The last tab is not remembered, which keeps it simple and predictable.
- Tabs over collapsible sections: they match Routine, and collapsible sections keep one long page.
- Tabs do not shorten the Emotions list itself, which is still twelve tall cards. A compact row (for example Rename and Archive behind one button) is a possible later ticket.

## Constraints and edge cases

- The three tabs keep icon and label on one line, with nothing cut off or wrapped, down to a 320 px screen. Each is at least 48 px tall. The fit is checked in a production preview in a real browser.
- An unknown address below `/settings/chips` leads to the Exercises tab.
- Switching tabs while a rename field or a delete question is open discards it, as leaving the screen does today.
- Pickers, entries and backups are untouched.
- Tests that render the whole screen move to one tab at a time.

## Risks and open questions

- Test churn: many screen tests expect all three lists at once.

## Acceptance Criteria

- [x] When the user opens Manage chips, a row of three tabs, Exercises, Activities and Emotions, is shown, each with an icon, and the Exercises list is shown.
- [x] When the user taps a tab, only that list is shown and the tab is marked as current.
- [x] When the user reloads, or uses Back and forward, they stay on the tab they chose.
- [x] When the user opens the plain Manage chips address, they are taken to Exercises and Back returns them to where they came from.
- [x] Adding, renaming, moving, archiving, unarchiving and deleting a chip still work in each tab.
- [x] When the user switches tabs, the Archived list of the new tab is folded.
- [x] On a 320 px phone the three tabs fit on one row, with no label cut off.
