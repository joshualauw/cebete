---
title: Add a Routine item to the bottom bar
type: feat
priority: medium
status: done
date: 2026-11-28
modules: [app-shell]
synced: true
depends_on: [28-11-26-sleep-log]
epic: sleep-tracking
---

## User Story

As a user, I want a Routine item in the bottom bar, so that I can reach my sleep log in one tap and there is a home for the movement and meditation trackers that may follow.

## Goal

Give the daily-routine trackers a place in the main navigation, starting with sleep, without crowding the bar.

## Scope

In scope:

- A fifth bar item, "Routine", that opens the sleep screen built in `28-11-26-sleep-log` (see [app-shell](../../specs/app-shell/spec.md)).
- The plain Routine address going to the sleep screen.
- Routine shown as current on any address under it.

Out of scope: movement and meditation, the switcher between trackers, a hub page, a Home quick action, and any change to the sleep log itself. This ticket needs the sleep log finished first.

## Behavior

- **The bar:** it shows five items: Home, Mood, Thoughts, Routine and Settings. Routine has a neutral routine or clock icon and not a moon, since it will hold more than sleep.
- **Opening Routine:** tapping it opens the sleep screen. The plain `/routine` address leads to the same screen, so a reload or the browser's back and forward buttons keep the user in place.
- **Current item:** Routine is highlighted and marked as current on the sleep screen and on any address below `/routine`. Home stays current only on Home and the screens it hosts.
- **Later:** when movement exists, a switcher at the top of Routine (Sleep, Movement, Meditation) will appear, in the style of the 7 or 30 day toggle. It is not built now.

## Decisions

- Routine opens straight onto Sleep. A hub with one card would be an empty page. Rejected.
- Routine earns the fifth place because it will hold three trackers, one tap from the bar.

## Constraints and edge cases

- The bar is now full. The shell rule changes from "at most five items (four used)" to five used, so any later section needs the bar rethought, for example by moving Settings.
- Five items must fit a small phone with tap targets still at least 56 px tall and every label readable.
- The address works offline through the service worker, and unknown addresses still go to Home.

## Risks and open questions

- Meditation overlaps with the coping library and settle screen (see [coping](../../specs/coping/spec.md)). That is for a later conversation.

## Acceptance Criteria

- [x] When the user opens the app, the bottom bar shows five items, with Routine among them.
- [x] When the user taps Routine, the sleep screen opens.
- [x] While the user is on the sleep screen, Routine is highlighted as the current section and no other item is.
- [x] When the user goes to the plain Routine address, they land on the sleep screen.
- [x] When the user reloads the sleep screen, or uses Back and Forward, they stay where they are.
- [x] On a phone, all five items fit and stay easy to tap.
