## Summary

The app shell is the frame of cebete: a React single-page app, built with Vite, with a calm teal look and a bottom navigation bar between its sections. It installs as a PWA, opens offline, and carries its own identity (name and icon). It does not cover the content of the CBT features (see [mood-log](../mood-log/spec.md), [thoughts](../thoughts/spec.md), [coping](../coping/spec.md) and [backup](../backup/spec.md)) or the local database (see [storage](../storage/spec.md)).

## How it works

```mermaid
flowchart TD
    A[User opens cebete] --> B[Browser loads page and scripts]
    B --> C[Service worker registers and precaches the app]
    B --> D[Router reads the address and shows that section]
    B --> E[Storage starts in the background]
    D --> G[Bottom bar shows on every screen]
    C --> F[Later visits: app and section addresses open from cache, no network needed]
```

- **Sections and addresses:** Home (`/`), Mood (`/mood`), Thoughts (`/thoughts`, with one record at `/thoughts/:id`) and Settings (`/settings`, with the Manage chips screen below it, one tab per list at `/settings/chips/exercises`, `/activities` and `/emotions`, and the plain `/settings/chips` leading to the first, see [chips](../chips/spec.md)). The section is part of the address, so a reload or the browser's back and forward buttons keep the user in place. The coping library (`/coping`) and the quick "Need to settle?" screen (`/settle`) have no bar item. The settle screen is entered from Home, and the library only from the settle screen. Routine (`/routine`) has no screen of its own: it leads straight to the sleep log (`/routine/sleep`, see [sleep](../sleep/spec.md)), replacing its own history entry so Back returns to where the user came from. The movement log lives beside it at `/routine/movement` (see [movement](../movement/spec.md)) and the downtime log at `/routine/downtime` (see [downtime](../downtime/spec.md)). Unknown addresses go to Home. Home shows the app logo beside the "cebete" heading, a short welcome, a calm "Need to settle?" card (always first), two quick actions, "Log how I feel" and "Write down a thought", a gentle backup reminder when one is due (see [backup](../backup/spec.md)), and a short summary of the last week or month (see [insights](../insights/spec.md)); the other screens host their features.
- **Quick actions:** each opens its section with the entry form already open: Mood with the new-entry form (see [mood-log](../mood-log/spec.md)), Thoughts with the guided capture (see [thoughts](../thoughts/spec.md)). The request travels in the navigation history entry, is read once when the section appears, and is then cleared by replacing the entry, so one tap of Back returns to Home and a reload does not reopen the form. A section opened from the bottom bar or by its address never shows a form, and the form opens even while the list is loading or cannot be loaded.
- **Landing on an entry:** the links between a mood entry and the routine entry it came from open the other screen asking it to land on one entry (see [mood-log](../mood-log/spec.md)). The request travels in the history entry like a quick action's, is read once when the screen appears and then cleared by replacing the entry, so Back returns to where the user was and a reload does not jump again. The list holds the request until that entry's card appears, and the card takes focus, which scrolls it into view at once, with a visible outline while it keeps the focus and room left clear of the bottom bar. For a moment after landing it keeps itself in view if late content makes it grow. Once used, the request is dropped, so closing an edit form on the card later does not pull focus back to it. If the entry is gone, the screen opens as usual.
- **Bottom bar:** fixed on every screen, with an icon and a label per section. The items are Home, Mood, Thoughts, Routine and Settings. The current section is highlighted and marked as current, also on an address below it such as one thought record, the sleep, movement and downtime logs under Routine, or the Manage chips screen under Settings. Home is also current on the coping library and the settle screen, which it hosts. It is a navigation landmark named "Main" and holds at most five items, all five now used, so a new section needs the bar rethought (for example by moving Settings) or must live inside an existing section. Routine holds the daily-routine trackers: sleep, movement and downtime.
- **Routine switcher:** at the top of the sleep, movement and downtime screens, three tabs, Sleep, Movement and Downtime, each with a small icon beside its label (a moon, a dumbbell and an open book, from the same icon set as the bar). The tabs share the row equally and stay inside the page's side padding; the current tab is highlighted with a soft tint and bold text, as the current item in the bar is, and the others are muted. Each tab is a link to its own address, so a reload or the browser's back and forward buttons keep the user in place, and the current one is marked as current. Each screen keeps its own heading. The switcher is a navigation landmark named "Routine". The tabs of the Manage chips screen (see [chips](../chips/spec.md)) share this look and these rules, in a landmark named "Chip lists".
- **Chips:** Settings shows a Chips section between Backup and About, with a short line about its purpose and a "Manage chips" link to the screen where the user adds, renames, reorders and archives their exercises, activities and emotions (see [chips](../chips/spec.md)).
- **About:** Settings shows an About section below Chips: the app name and its version, a short privacy statement (everything stays on the device, nothing is sent anywhere, no analytics, and backup files are plain text so should be kept safe) and a note that cebete is a self-help tool, not a substitute for professional care or emergency help. It holds no link, so it works fully offline. The version is the one in `package.json`, passed to the app at build time.
- **Look:** Chakra UI with a calm teal main colour on faint teal-tinted surfaces and soft dark text. Light only. The theme is defined in one place.
- **Install:** the manifest names the app "cebete", opens it standalone from `/`, uses the brand teal as theme colour, and declares the standard, 512 and maskable icons.
- **Offline:** after the first visit the service worker serves the whole app, including every section and record address, from its cache. New versions install quietly and take over on the next visit.
- **Storage startup:** runs next to rendering and never blocks it (see [storage](../storage/spec.md)).
- **Identity:** a teal tile with an open "c" ring and a small dot, drawn by a one-time development script that is not part of the running app. The same icon is shown beside the title on Home, as a decorative image.

## Data and files

| Concern    | Choice                                                                                  |
| ---------- | --------------------------------------------------------------------------------------- |
| UI         | React 19, strict TypeScript                                                             |
| Styling    | Chakra UI 3 with Emotion, themed centrally                                              |
| Routing    | React Router, normal (non-hash) addresses                                               |
| Icons      | `react-icons` (Lucide set)                                                              |
| Data views | `dexie-react-hooks`, so lists update when stored data changes                           |
| Build      | Vite, with a PWA plugin (generated service worker, precache of app files and icons)     |
| Tests      | Vitest with Testing Library and jsdom; a fake IndexedDB for database tests              |
| Quality    | Prettier, and ESLint 9 with type-checked TypeScript, React hooks and accessibility rules |
| Icons tool | Script that draws the SVG master and renders PNGs with `sharp` (dev only)               |

| Where                       | What                                                                 |
| --------------------------- | -------------------------------------------------------------------- |
| `src/main.tsx`, `src/App.tsx` | Entry point (theme, router, storage startup) and the page frame with the routes and bar |
| `src/screens/`              | The Home, Mood, Thoughts, thought record, coping library, settle, sleep, movement, downtime, Settings and Manage chips screens |
| `src/mood/`, `src/thoughts/`, `src/coping/`, `src/backup/`, `src/insights/`, `src/sleep/`, `src/movement/`, `src/downtime/`, `src/chips/` | The feature modules |
| `src/routine/`              | What the Routine trackers share with Mood: their names and short descriptions, the mood section of their forms, and saving and deleting an entry together with its mood |
| `src/about/`, `src/env.d.ts` | The About section and the build-time version constant it shows |
| `src/shared/`               | Controls used by more than one feature module                        |
| `src/navigation/`           | Addresses, the bar's items, the rule for the current item, the open-form and land-on-an-entry requests, the bar and its sizing, the Routine switcher and the tab link it shares with the chip list tabs |
| `src/theme/`                | The palettes and the theme definition                                |
| `pwa.config.ts`, `vite.config.ts` | Manifest and service worker settings; Vite and Vitest configuration, including the version constant |
| `public/`, `scripts/`       | Generated icons and the icon generator (`npm run icons`), and the README banner generator (see [deployment](../deployment/spec.md)) |
| `tests/`                    | All tests, mirroring `src/`                                          |

The five checks are the npm scripts `typecheck`, `format`, `lint`, `build` and `test`, run in that order (see the project's code conventions in `.claude/rules/`).

## Rules and edge cases

- **Calm colours:** warnings and errors use muted tones, never a vivid red. Key text and background pairs must meet a 4.5:1 contrast ratio; tests enforce it.
- **Light only:** the page declares a light colour scheme, so the browser's dark preference changes nothing.
- **Bar and phones:** the five items share the width evenly and each label stays on one line, in a slightly smaller size on screens narrower than 360 px. Tap targets are at least 56 px tall, the bar stays clear of a notch or home indicator, and the page reserves room so the bar never covers content. Home is current only on Home itself and on the addresses it hosts, never on another section.
- **Routine tabs and phones:** the three Routine tabs, and likewise the three chip list tabs, each keep icon and label on one line, with no label cut off or wrapped, down to a 320 px screen. Text and icon are slightly smaller on screens narrower than 360 px, and each tab is at least 48 px tall. The fit is checked in a production preview, since unit tests cannot judge layout.
- **Clean addresses need host support:** reloading on `/mood` or `/thoughts/7` works offline through the service worker and in the preview server, but a plain static host must send every address to `index.html`. The production host does this (see [deployment](../deployment/spec.md)).
- **Bundle size:** a single script of roughly 600 kB (about 180 kB compressed), mostly Chakra UI. The build's chunk-size warning is not suppressed.
- Every icon in the manifest must be a real PNG of the declared size; a test enforces this.
- ESLint is pinned to version 9 because the accessibility plugin does not yet support version 10.
- `npm audit` reports moderate findings in build-time tooling of the PWA plugin. They do not ship, and the fix is a breaking downgrade, so it is not applied.
- Layout, installability and offline behaviour cannot be proven by unit tests; they are checked against a production preview in a real browser.

## Related

- [storage](../storage/spec.md): the local database opened at startup.
- [mood-log](../mood-log/spec.md): the feature shown in the Mood section.
- [thoughts](../thoughts/spec.md): the feature shown in the Thoughts section.
- [coping](../coping/spec.md): the feature entered from Home through the settle screen.
- [backup](../backup/spec.md): the feature shown in the Settings section.
- [insights](../insights/spec.md): the summary panel shown on Home.
- [sleep](../sleep/spec.md): a feature shown in the Routine section.
- [movement](../movement/spec.md): another feature shown in the Routine section.
- [downtime](../downtime/spec.md): the third feature shown in the Routine section.
- [chips](../chips/spec.md): the lists of exercises, activities and emotions that Movement, Downtime, Mood and Thoughts choose from, and the Manage chips screen reached from Settings.
- [deployment](../deployment/spec.md): how the app is hosted and checked on a device.
