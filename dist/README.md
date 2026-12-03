# Moodle Focus packages

## Development 4.9.2

`Moodle_Focus_4.9.2_Development.zip` is a complete unpacked development build with `manifest.json` and `popup.html` at its root. It contains 35 runtime files (329,534 bytes). Git blob: `4a038dd96a7acdbbb068bb705770f63fe407d51b`. Source branch: `feature/midanet-schedule-import`; build command: `python3 scripts/package-extension.py`.

This build preserves the real Moodle navbar on dashboard and course pages, reserves its measured space above Focus, and keeps standard Boost message/notification/dialog layers above the Focus panel. Native nodes, unread badges, click handlers and message state remain owned by Moodle. Actual Colman theme layout and keyboard interaction still need browser validation.

The reported `ERR_FILE_NOT_FOUND` popup was not found to be a defect in the 4.9.1 package: its root-level popup and all linked assets were present. Restore all extracted files into the SAME directory used by the existing unpacked installation, reload the extension, then refresh Moodle. Keep `manifest.json` and `popup.html` directly beside each other. There is no need to uninstall or create a second installation to apply this update.

See [toolbar and recovery instructions](../docs/moodle-native-ui.md) and [the validation record](../docs/validation-4.9.2.md). Nine focused checks passed; the full Node regression rerun was interrupted by an execution-environment outage. The final package was recovered from immutable source, uses deterministic ZIP_STORED encoding, and passed content/CRC/header checks. It has not been submitted to Chrome Web Store.

The Mida-net timetable, account-identification, grade-import and optional appearance features are retained from 4.9.1. Original grade-export compatibility and native Mida-net appearance remain pending user-side verification.

## Retained development packages

- `Moodle_Focus_4.9.1_Development.zip`: account identification and exact-date timetable recovery.
- `Moodle_Focus_4.9_Development.zip`: initial Mida-net center.
- `Moodle_Focus_4.8.1_Development.zip`: direct XLSX timetable import.
- `Moodle_Focus_4.8_Development.zip`: paste / CSV / TSV timetable import.

## Chrome Web Store 4.7

`Moodle_Focus_Chrome_Store_4.7.zip` remains unchanged from `store-4.7`, commit `d77ec5b1cf90f6c63e3ba74a12f87308868a2cc8`.

SHA-256: `357a4d65e0257ba52fe3b3ee7dde453b7f89a38863eccbea8622a03654fd2e4c`.

The user reported submitting this package for review. Approval and public availability have not been independently confirmed. Store-native updates are used; the external GitHub checker is absent.
