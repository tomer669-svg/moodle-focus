# Moodle Focus packages

## Development 4.9.1

`Moodle_Focus_4.9.1_Development.zip` is an unpacked development build with `manifest.json` at its root. Source: `feature/midanet-schedule-import`; build command: `python3 scripts/package-extension.py`.

Fixes standard Moodle account identification and keeps file preview available while identification is missing. Adds exact-date homepage timetable exports without weekly recurrence. Builds on a primary Mida-net center, clearer timetable import status and calendar navigation, local grade imports with private display controls, and an optional website appearance. The timetable reader was checked against an original export; the grade schema and native website appearance still require user-side validation. It has not been submitted to Chrome Web Store. Read [the center guide](../docs/midanet-center.md), [privacy details](../PRIVACY_DEVELOPMENT.md) and [validation record](../docs/validation-4.9.1.md).

`Moodle_Focus_4.9_Development.zip` is retained as the initial Mida-net center build. `Moodle_Focus_4.8.1_Development.zip` is retained as the earlier direct XLSX timetable build. `Moodle_Focus_4.8_Development.zip` is the earlier paste / CSV / TSV build.

## Chrome Web Store 4.7

`Moodle_Focus_Chrome_Store_4.7.zip` remains byte-for-byte unchanged from `store-4.7` commit `d77ec5b1cf90f6c63e3ba74a12f87308868a2cc8`.

SHA-256: `357a4d65e0257ba52fe3b3ee7dde453b7f89a38863eccbea8622a03654fd2e4c`.

The user reported submitting this package for review. Approval and public availability have not been independently confirmed. Store-native updates are used; the external GitHub checker is absent.
