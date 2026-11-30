# Development 4.8 — local timetable import

Updated: 30 November 2026.

This feature branch builds on the Moodle Focus 4.7 [privacy policy](PRIVACY_STORE.md). It adds a user-initiated local timetable import. It has not been submitted as a new Chrome Web Store version.

The user may paste a timetable or choose a UTF-8 CSV/TSV file. The source text is held in the current tab's memory for preview. After the user selects rows and saves, the extension stores only course title/code, semester, weekday, start/end time, classroom, lecturer and campus, together with the chosen date range and an import timestamp. Other table columns are discarded. The importer does not evaluate formulas, load cell links, or send data to a server.

Imported lessons are stored locally under the current Moodle account's study profile. A new import replaces that account's previous imported timetable; personal lessons remain separate. The imported timetable can be deleted from the Mida-net import screen. It is included in a user-requested local backup and can remain after logout.

This version does not access authenticated Mida-net pages, request new host permissions, import grades/exam records, or automatically refresh the imported data. Opening the official portal is a separate action in a normal browser tab.

Demo imports use fictional data and an in-memory store. Public source code, fixtures and screenshots used for development do not contain the user's real academic data.
