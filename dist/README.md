# Moodle Focus packages

## Encrypted preview 4.10 — user Chrome check pending

`Moodle_Focus_4.10_Encrypted_Preview.zip` contains 41 files, 420,850 bytes, with manifest version `0.4.10` and version name `4.10`.

SHA-256: `36d67f099df8a9db4456447a8fe836dd6fb155c7891349ba53ab60e5b9487cdf`.

This version adds a separate local unlock passphrase, encrypted application storage, a verified migration of existing data, encrypted all-account backups, and locked-state pause/cleanup. Offline viewing remains available after unlocking. Old exported files are not changed. There is no developer password-recovery service.

All 229 Node tests passed across 14 files; 26 runtime JavaScript files passed syntax checks. Source equality, the complete package file list, CRC, manifest/HTML/worker asset references and vault loader order passed. Permissions are unchanged from 4.9.2. These are code and synthetic-platform checks: real Chrome installation, data migration and browser restart behavior still require user validation. See [validation record](../docs/validation-4.10.md) and [machine-readable package proof](../docs/package-4.10.json).

For an existing unpacked installation, extract **every file into the SAME directory already loaded in Chrome**, reload the extension, and refresh Moodle pages. Do not uninstall to apply the update. Open the full workspace tab, set the local passphrase, and check the preserved information. The included `README.txt` and [encrypted-storage guide](../docs/encrypted-storage-4.10.md) describe migration and backup behavior.

This ZIP has **not** been uploaded, reviewed or published in Chrome Web Store. The staged 4.7 item remains unchanged. The historical 4.9.2 candidate below remains a separate checkpoint with its original, unencrypted storage model.

## Store candidate 4.9.2 — not submitted

`Moodle_Focus_Chrome_Store_4.9.2.zip` is a complete store candidate built on development commit `228e8a7401b478004e8eedc314df3eab4c04afb7`. It contains 35 runtime files, 329,492 bytes.

SHA-256: `1f544c9d4fdd38fd840da7bd8ccfa23525fda80f098bf3ae3410ba088d12fd33`.

All 22 JavaScript files match the user-confirmed development version exactly. Only the manifest description/version name and footer labels in popup, workspace and demo differ. Permissions are unchanged from development 4.9.2. Source-to-ZIP, CRC, complete file-list and 51 HTML asset-reference checks passed. Its build script is retained on `release/store-4.9.2`; the current branch's `python3 scripts/package-extension.py` builds the 4.10 preview.

This candidate has **not** been uploaded or submitted. Local user data and JSON backups in **4.9.2** are unencrypted by the extension; the at-rest requirement in Chrome's User Data FAQ was recorded as unresolved. The user chose to develop the separate encrypted 4.10 preview before a new submission. See [preparation record](../docs/store-release-4.9.2.md), [draft submission fields](../docs/store-submission-4.9.2.md) and [the immutable 4.9.2 policy](https://github.com/tomer669-svg/moodle-focus/blob/c3d0e70e5587266440151c5901fc07fe5f64942a/PRIVACY_STORE.md). Do not interpret a package filename as approval or as a readiness certification.

## Development 4.9.2

`Moodle_Focus_4.9.2_Development.zip` is a complete unpacked development build with `manifest.json` and `popup.html` at its root. It contains 35 runtime files (329,534 bytes). Git blob: `4a038dd96a7acdbbb068bb705770f63fe407d51b`. Source branch: `feature/midanet-schedule-import`; its original packaging script and source are retained at commit `228e8a7401b478004e8eedc314df3eab4c04afb7`.

This build preserves the real Moodle navbar on dashboard and course pages, reserves its measured space above Focus, and keeps standard Boost message/notification/dialog layers above the Focus panel. Native nodes, unread badges, click handlers and message state remain owned by Moodle. On 3 December the user reported that 4.9.2 works in their Chrome. This is a general user confirmation, not a recorded assertion that every layout or keyboard interaction was tested.

The reported `ERR_FILE_NOT_FOUND` popup was not found to be a defect in the 4.9.1 package: its root-level popup and all linked assets were present. Restore all extracted files into the SAME directory used by the existing unpacked installation, reload the extension, then refresh Moodle. Keep `manifest.json` and `popup.html` directly beside each other. There is no need to uninstall or create a second installation to apply this update.

See [toolbar and recovery instructions](../docs/moodle-native-ui.md) and [the validation record](../docs/validation-4.9.2.md). The first full Node rerun was interrupted by an execution-environment outage. After recovery, all 178 Node tests passed on the immutable development commit; no tests failed or were skipped. The final package was recovered from immutable source, uses deterministic ZIP_STORED encoding, and passed content/CRC/header checks. It has not been submitted to Chrome Web Store.

The Mida-net timetable, account-identification, grade-import and optional appearance features are retained from 4.9.1. Original grade-export compatibility and native Mida-net appearance remain pending user-side verification.

## Retained development packages

- `Moodle_Focus_4.9.1_Development.zip`: account identification and exact-date timetable recovery.
- `Moodle_Focus_4.9_Development.zip`: initial Mida-net center.
- `Moodle_Focus_4.8.1_Development.zip`: direct XLSX timetable import.
- `Moodle_Focus_4.8_Development.zip`: paste / CSV / TSV timetable import.

## Chrome Web Store 4.7

`Moodle_Focus_Chrome_Store_4.7.zip` remains unchanged from `store-4.7`, commit `d77ec5b1cf90f6c63e3ba74a12f87308868a2cc8`.

SHA-256: `357a4d65e0257ba52fe3b3ee7dde453b7f89a38863eccbea8622a03654fd2e4c`.

The user screenshot supplied on 3 December shows version 0.4.7 as Ready to publish, retained until 31 December 2026. That is staged approval for 4.7; public availability is not established. The existing item has not been changed during 4.9.2 preparation. Store-native updates are used; the external GitHub checker is absent.
