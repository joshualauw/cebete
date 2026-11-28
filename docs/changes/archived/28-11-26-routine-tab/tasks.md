# Tasks

### Group 1: The Routine address and bar item

The bar gains its fifth item and the plain Routine address leads to the sleep screen. Covers: AC 1, 2, 3, 4, 5.

- [x] Add the Routine address to the paths, and a route in the app that sends it to the sleep screen by replacing the history entry, so Back never lands on a page that bounces the user forward again.
- [x] Add a "Routine" item to the bar between Thoughts and Settings, with a neutral calendar-and-clock icon and not a moon.
- [x] Check that the current-section rule already keeps Routine current on its address and everything below it, including the sleep screen, and leaves Home not current there. Change the rule only if it does not.
- [x] Update the existing tests that name four items: the bar's order, links and icon count, and the app test that counts the links.
- [x] Write tests: the bar lists Home, Mood, Thoughts, Routine and Settings in that order, Routine points at its own address, it is the only current item on the Routine address and on the sleep address, Home is not current there, the plain Routine address ends on the sleep screen with the address replaced, tapping Routine opens the sleep screen, and unknown addresses still go to Home.
- [x] Run checks in order: typecheck → format → lint → build → test (all must pass)

### Group 2: Five items fit on a phone

Covers: AC 6.

- [x] Let the bar's items share the width evenly and shrink below their content, keep each label on one line, and use a slightly smaller label on the narrowest phones, while each item stays at least 56 px tall.
- [x] Look at the bar at 320 px and 360 px wide in a production preview on a port other than 4173 (the user's own preview must never be stopped or reused). If no browser is available here, say so in the final report and leave the result for the user to confirm.
- [x] Write the tests jsdom can prove: every item is still a link with its visible label, and the bar's height stays at least 56 px.
- [x] Run checks in order: typecheck → format → lint → build → test (all must pass)
