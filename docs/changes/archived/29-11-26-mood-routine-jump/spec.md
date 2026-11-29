---
title: Jump between a mood and its routine entry
type: feat
priority: medium
status: done
date: 2026-11-29
modules: [mood-log, sleep, movement, downtime, app-shell]
synced: true
depends_on: [29-11-26-mood-from-routine]
epic: routine-mood-link
---

## User Story

As a user, I want to see an entry's mood beside it and jump between the two, so that I can read what I did and how I felt together.

## Goal

Show the mood on its routine card, and let the user jump both ways to the exact entry.

## Scope

In scope:

- A quiet mood line on routine cards, with a link.
- Turning the mood card's "From …" line into a link.
- Opening the other screen with the entry in view and focused.

Out of scope: changing any data, insights or correlations, addresses for single entries, animated scrolling or colour flashes, and several moods per entry. Needs `29-11-26-mood-from-routine` first.

## Behavior

- **On a routine card:** when the entry has a mood, a line under the note shows its emotions with their ratings as compact, softly tinted chips, smaller and calmer than the mood picker, so they never outshine the entry. A "See mood" link follows. The mood's note is not repeated.
- **On a mood card:** the "From Downtime · Gaming, 45 min" line becomes a link, "See entry".
- **Jumping:** a link opens the other screen (Mood, or the tracker's screen), scrolls the entry into view and moves focus onto it. The bottom bar follows, with Mood or Routine current.
- **Back and reload:** the jump is a one-time request carried by the navigation, as Home's quick actions are. Back returns to where the user was, and a reload does not jump again.
- **Missing target:** if the entry is gone, the screen opens as usual with no error and no scroll.
- **Deletes:** when a mood is deleted, its routine card loses the line. When a routine entry is deleted, its mood loses the link, and the line is gone.

## Decisions

- Scroll and focus is the accepted simple version, with no per-entry address, so the feature can be tried out. Lists are not paged, so the entry may be far down.
- Rejected for now: a flash of colour on arrival, since it would break the calm look.

## Constraints and edge cases

- Links are real links, reachable by keyboard, at least 48 px tall, with a name that says which entry they open.
- No animated scrolling when the user prefers reduced motion; focus alone shows where they landed.
- A link that cannot be resolved is hidden and never breaks a list.
- The chips never rely on colour alone: each says its emotion and rating in words.
- Works offline.

## Acceptance Criteria

- [x] When a routine entry has a mood, its card shows the emotions with their ratings and a "See mood" link.
- [x] When the user follows "See mood", the Mood screen opens with that mood in view and focused.
- [x] When the user follows "See entry" on a mood card, the tracker's screen opens with that entry in view and focused.
- [x] After a jump, Back returns to where the user was, and a reload does not jump again.
- [x] When the mood or the routine entry is deleted, the other no longer shows the line.
- [x] When the target entry no longer exists, the screen opens normally.
