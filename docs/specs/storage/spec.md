## Summary

Storage is cebete's local-only data layer: an IndexedDB database managed through Dexie, with a versioned schema that feature modules extend. All user data lives on the device and is never sent to a server. It holds the mood entries (see [mood-log](../mood-log/spec.md)), the thought records (see [thoughts](../thoughts/spec.md)), the coping items (see [coping](../coping/spec.md)) and the emotion chips that Mood and Thoughts choose from (see [chips](../chips/spec.md)). It does not include sync; backup and restore are in [backup](../backup/spec.md).

## How it works

```mermaid
flowchart LR
    A[App starts] --> B[Open local database]
    B --> C{Browser already keeps data persistently?}
    C -- yes --> E[Done]
    C -- no --> D[Ask browser to persist]
    D -- granted --> E
    D -- refused or unsupported --> E
```

- **Startup:** the app opens the database and asks the browser to keep the data instead of evicting it under storage pressure. This runs alongside rendering and never delays the first screen.
- **Refusal is fine:** if the browser refuses, does not support the request, or it fails, the app carries on. The request repeats at each start until granted.
- **Growing the schema:** a feature module adds tables by declaring a new schema version, and Dexie migrates existing data.
- **Starter items:** when the database is first created, the coping library is filled once with three starter techniques (see [coping](../coping/spec.md)), and the chip lists with their defaults (see [chips](../chips/spec.md)). This runs only at creation, never when an existing database opens or upgrades, so nothing the user edits or deletes comes back. A database created again, for example after the site's data was cleared, is seeded again.
- **Adding the chips:** the upgrade to version 9 added the chips table and the upgrade to version 10 stores the twelve default emotion chips, leaving every chip the user changed as it was. Existing entries already hold the ids of the defaults (the emotion names), so they need no conversion.
- **Removing the Routine feature:** the upgrade to version 11 drops the sleep, movement and downtime tables with their entries, deletes the exercise and activity chips, and takes the link to a routine entry off every mood entry. It changes nothing else, never throws, leaves a row it does not recognise as it is, and does nothing the second time.
- **Upgrading entries:** going from version 2 to 3 converts each mood entry with one emotion rated 0 to 100 into one rated 0 to 10 (divided by 10, rounded, kept within range). Id, note and time are kept.
- **Failure to open:** the error is reported to the console and the app still renders.

## Data and files

- **Library:** Dexie on IndexedDB, database named `cebete`.
- **Schema:** version 11, with four tables. `moodEntries` and `thoughtRecords` are each listed by the time their rows were recorded; `copingItems` is ordered by id alone, since items keep the order they were added; `chips` is keyed by a text id and listed by the chip list they belong to, which is now only the emotions. A thought record's challenge, test and body notes live inside the same row and needed no new version. Versions 1 to 10 stay declared, because a device may still hold an older database, and they still name the removed tables so their data can be upgraded and then dropped. A database from version 4 opens with an empty coping table and one from version 9 with the default emotion chips, and any database that held routine data loses it when it reaches version 11.
- **Code:** `src/db/` holds the database definition, the persistence request, and the startup routine called from `src/main.tsx`. The conversion of old entries is a pure function in `src/mood/migration.ts`, and the cleanup of what the Routine feature left behind is in `src/db/removedRoutine.ts`, shared with backup. Tests are in `tests/db/`, against `fake-indexeddb`, including upgrades from the older layouts.

## Rules and edge cases

- The schema is versioned from the start; later changes add a version instead of editing an old one.
- **Every table must be registered for backup**, or a test fails (see [backup](../backup/spec.md)). A new version also means older backups need a conversion.
- **An upgrade must never stop the app from opening.** The conversion never throws; a row it does not recognise is left exactly as it is, never deleted, and running it again changes nothing.
- **The conversion is lossy and cannot be undone:** old ratings of 1 to 4 become 0 and 5 becomes 1. Exporting a backup first keeps the old ratings.
- Two small device preferences, the time of the last backup and the reminder snooze, live in the browser's own storage, outside the database and outside backups (see [backup](../backup/spec.md)).
- No user data leaves the device.
- Clearing site data erases everything. Persistent storage lowers the risk of eviction but does not remove it.

## Related

- [app-shell](../app-shell/spec.md): starts storage and provides the offline-capable app around it.
- [mood-log](../mood-log/spec.md): stores its entries here.
- [thoughts](../thoughts/spec.md): stores its records here.
- [coping](../coping/spec.md): stores its items here.
- [chips](../chips/spec.md): stores the emotion chips here.
- [backup](../backup/spec.md): exports and restores everything stored here.
