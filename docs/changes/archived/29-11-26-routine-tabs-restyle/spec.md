---
title: Restyle the Routine switcher as icon tabs
type: refactor
priority: low
status: done
date: 2026-11-29
modules: [app-shell]
synced: true
depends_on: [29-11-26-downtime-log]
---

## User Story

As a user, I want the Routine switcher to look like tabs with icons that share the width, so that the three trackers are easy to tell apart and the row looks balanced.

## Goal

Replace the pill-shaped switcher with underline-style tabs, each with an icon, filling the row evenly now that Routine has three trackers.

## Scope

In scope:

- The Routine switcher's look: tabs in place of pills, an icon beside each label, and an equal share of the row for each.
- The wording in the app-shell spec that describes the switcher.

Out of scope: how the switcher works (each choice still opens its own address), the 7 or 30 day toggle (stays as pills), the mood picker and other chips, the bottom bar, and any change to the trackers themselves.

Needs `29-11-26-downtime-log` done first, so the three tabs exist. Related work, already closed: `29-11-26-movement-log`, which introduced the switcher.

## Behavior

- **Tabs:** Sleep, Movement and Downtime appear as tabs in one row, each taking an equal third of the width. There is no pill, border or box around a tab.
- **Current tab:** shown with a coloured underline and bolder text. The other tabs are muted.
- **Icons:** each tab has a small icon beside its label, from the same icon set as the bottom bar: a moon for Sleep, a dumbbell for Movement, an open book for Downtime.
- **Placement:** the row stays inside the page's side padding, not edge to edge like the bottom bar.
- **Small phones:** icon and text are sized so the icon and label of all three tabs fit on one line within their third. The label is never cut off or wrapped.
- **Unchanged:** choosing a tab opens its screen, the current one is marked as current for assistive technology, and Back, Forward and reload keep the user in place.

## Decisions

- Icon beside the label, not stacked above it, to keep the tabs low and the row compact.
- Real links styled as tabs, not a tab-panel control: each choice is a separate address, and the current-page marking stays correct.
- The 7 or 30 day toggle stays as pills: it picks a value on one screen, while the switcher moves between screens.
- A new ticket, not an update of the downtime ticket: a different story, and that spec is near the word cap.

## Constraints and edge cases

- Each tab is at least 48 px tall, with a visible keyboard focus.
- The current tab is told apart by more than colour: weight and underline as well.
- Longest label ("Movement") with its icon must fit a third of a narrow phone at the smallest supported width; if it cannot at the normal size, the text and icon shrink a little, but never below a readable size.
- The row works in the light and dark themes and offline.

## Risks and open questions

- Fitting icon and label in a third of a very narrow screen may force small text; the size is judged on a real phone.

## Acceptance Criteria

- [x] When the user opens Routine, Sleep, Movement and Downtime appear as tabs sharing the row evenly, each with an icon and its label.
- [x] The current tab is clearly marked with an underline and bolder text, and the others look muted.
- [x] When the user taps a tab, that tracker opens and the current mark moves to it.
- [x] On a small phone, all three tabs fit on one line with no label cut off or wrapped, and stay easy to tap.
- [x] The tabs sit inside the page's side padding.
- [x] The 7 or 30 day toggle still looks as it did.
