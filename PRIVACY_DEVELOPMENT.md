# Development 4.9.1 — Mida-net center

> Historical development-policy record. For the consolidated policy describing the 4.9.2 candidate, including local imports, retention and unencrypted storage/backups, read [PRIVACY_STORE.md](PRIVACY_STORE.md). Preparing that candidate does not mean it has been submitted or approved.

Updated: 2 December 2026.

This feature branch builds on the Moodle Focus 4.7 [privacy policy](PRIVACY_STORE.md). It adds user-initiated local timetable and grade imports and an optional appearance feature for the Mida-net website. It has not been submitted as a new Chrome Web Store version. The store package and its existing privacy policy remain unchanged.

The user may choose a local XLSX workbook, paste a timetable, or choose a UTF-8 CSV/TSV file. File bytes, decoded cells and pasted text are processed in the current tab's memory for preview. After the user selects rows and saves, the extension stores only course title/code, semester, weekday, explicit occurrence date when supplied, start/end time, classroom, lecturer and campus, together with the chosen date range and an import timestamp. Other table columns, preambles, workbook properties and the original file name are not saved. The importer does not evaluate formulas, load cell links, or send data to a server.

A dated export retains each explicit occurrence date; it is not converted into a weekly recurrence. File/paste preview is available before Moodle account identification, but saving remains blocked. Identifying or changing an account clears that unbound preview rather than attaching it silently.

Imported lessons are stored locally under the current Moodle account's study profile. A new import replaces that account's previous imported timetable; personal lessons remain separate. The imported timetable can be deleted from the Mida-net import screen. It is included in a user-requested local backup and can remain after logout.

Grade imports are separate account-scoped batches containing course title/code, displayed grade, semester/year, recognized credits, source status and attempt when supplied, plus the user's list label and import time. Other columns and original workbook metadata are discarded. A grade import replaces only that account's prior imported grades, and grades can be deleted separately. Saved grade values are hidden until the user reveals them; leaving the screen hides them again and clears an unsaved grade preview. Hiding does not encrypt or delete stored grades. Imported grades are included in a user-requested local backup and can remain after logout.

The main sync action is explicitly labeled Moodle synchronization. The extension does not automatically retrieve grades, timetables or exam records from Mida-net. Opening the official portal is a separate action in a normal browser tab.

The optional appearance feature declares the `scripting` permission and the exact optional host origin `https://wwwi.colman.ac.il/*`. Host access is requested only when the user chooses to apply a website appearance. The resulting local content script is restricted to top-level pages matching `https://wwwi.colman.ac.il/yedion/*`. It changes colors, typography and table presentation, reads only its own appearance settings, and skips pages containing password or one-time-code fields without reading their values. It does not extract academic tables, load remote scripts, fetch external resources or send page data to a server. The appearance preference is stored locally as mode and font size, separately from academic profiles. The user can restore the original appearance and remove the optional permission. When permission is revoked outside the extension, a page reload may be needed to remove styling already injected into that page.

Demo imports use fictional data and an in-memory store. Public source code, fixtures and screenshots used for development do not contain the user's real academic data.
