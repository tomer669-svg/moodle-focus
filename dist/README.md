# Moodle Focus packages

## Development 4.8.1

`Moodle_Focus_4.8.1_Development.zip` is an unpacked development build with `manifest.json` at its root. Source: `feature/midanet-schedule-import`; build command: `python3 scripts/package-extension.py`.

Adds direct local XLSX import to the existing paste / CSV / TSV workflow, including Excel time conversion, explicit selection across semester labels, and protection against stale file reads. It has not been submitted to Chrome Web Store. The format was adapted to an original college export; end-to-end browser operation remains unverified in this environment. Read [the import guide](../docs/midanet-import.md) and [validation record](../docs/validation-4.8.1.md).

`Moodle_Focus_4.8_Development.zip` is retained as the earlier paste / CSV / TSV build.

## Chrome Web Store 4.7

`Moodle_Focus_Chrome_Store_4.7.zip` remains byte-for-byte unchanged from `store-4.7` commit `d77ec5b1cf90f6c63e3ba74a12f87308868a2cc8`.

SHA-256: `357a4d65e0257ba52fe3b3ee7dde453b7f89a38863eccbea8622a03654fd2e4c`.

The user reported submitting this package for review. Approval and public availability have not been independently confirmed. Store-native updates are used; the external GitHub checker is absent.
