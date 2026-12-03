# Moodle Focus – Colman | Privacy Policy

Updated: 3 December 2026. Applies to the 4.9.2 release candidate.

Moodle Focus is an independent, free extension for organizing a student's learning information and personalizing the Moodle and optional Mida-net experience at the College of Management. It is not affiliated with the college or Moodle. This policy describes the candidate's implemented data handling; it does not certify Chrome Web Store approval or compliance with every store requirement.

## Moodle access and authentication

The extension reads academic information available to the signed-in user at https://moodle.colman.ac.il/: course and activity titles and links, material titles and links, identified academic dates, submission status, completion/progress indicators and relevant event text. It uses a numeric Moodle account identifier to associate synchronized information and study profiles with the appropriate account. Assignment metadata can also be refreshed when the user opens an official assignment page. Material indexing uses titles and links, without downloading the contents of learning files for search.

Authentication takes place on the official Moodle website. The extension uses the user's existing authenticated session. HTTPS requests to the official Moodle origin can include browser-managed session cookies. A Moodle session key (sesskey) can be read temporarily and sent back to that origin for a read-only enrolled-course lookup. The extension does not ask for passwords or deliberately save passwords, session cookies or session keys in extension storage or backups.

Moodle synchronization reads information; it does not submit assignments or change official academic records. It can run when the extension interface is opened, at startup and approximately every ten minutes while the browser is running and the connection is available. Moodle may log these requests under its own policies.

## Personal study information

The extension stores local display preferences, course colors, layout, hidden-course choices, personal tasks and completion marks. The study features also store notes, favorites, material titles and links, personal learning marks, personal timetable entries and reminder preferences. Free-text fields retain what the user enters; avoid entering information that is unnecessary for these learning features.

Study profiles and imported academic batches are associated with the current Moodle account identifier. Some general preferences and personal tasks are shared within the browser profile. Account association is not encryption or a separate secure account system.

## User-initiated timetable and grade imports

The user can select a local XLSX workbook or UTF-8 CSV/TSV/text file, or paste a supported table. The file bytes, pasted text and decoded cells are processed in the current tab's memory for preview. The extension does not upload these inputs. Preview is available before a Moodle account has been identified, but saving is blocked until an account is identified. Identifying or changing the account clears the unbound preview so that it is not silently assigned to another account.

After the user reviews the preview, selects records and saves, the extension retains the following recognized fields:

| Import | Saved information |
| --- | --- |
| Timetable | Course title/code, semester, weekday, start/end time, classroom, lecturer and campus; an explicit occurrence date when supplied; the user's batch label and date range; an import timestamp and generated record identifiers. |
| Grades | Course title/code, semester and academic year, displayed grade, recognized credits, source status and attempt when supplied; the user's batch label; an import timestamp and generated record identifiers. |

An explicitly dated timetable session keeps its date and is not converted into a weekly recurrence. Grade values are displayed as imported; the extension does not infer a GPA or pass/fail result. Classroom and campus names may be part of imported records, but the extension does not obtain the device's geolocation.

Other table columns, preambles, workbook properties and the original filename are not saved with the imported batch. The importer does not evaluate formulas or open cell links. Original files are not modified. A new timetable import replaces that account's previous imported timetable, while personal timetable entries remain separate. A new grade import replaces only that account's previous imported grade batch.

Saved grades are concealed until the user chooses to reveal them. Leaving the grade section conceals them again and clears its unsaved preview. **Concealing grades does not encrypt or delete the stored records.**

These are manual file/paste imports. The extension does not automatically retrieve grades, timetables or exam records from Mida-net. Opening the official Mida-net portal is a separate user action in a normal browser tab.

## Local storage, retention, deletion and backups

Data is stored in the Chrome extension's local storage within the user's browser profile. **The extension does not encrypt its stored data or its JSON backup files.** Local storage is not a claim of confidentiality or encryption. Anyone with sufficient access to the browser profile or an exported backup may be able to read the information. Do not use a shared browser profile for private academic records.

Stored information can remain after logout; the extension does not apply an automatic time-based expiry. Controls have different scopes:

- The settings control for clearing Moodle data removes the synchronized Moodle cache and synchronization state. It does not delete separately stored imported timetables, imported grades, notes, personal tasks or display preferences. A later synchronization can repopulate the cache.
- The Mida-net screens provide separate controls to delete the current account's imported timetable and imported grades. Deleting one batch does not delete the other batch or personal timetable entries.
- Personal entries can be managed through their corresponding study controls. Uninstalling the extension normally removes its local extension storage, but does not remove backup files already exported to the device.

A user-requested backup exports a local, unencrypted JSON file containing the account identifier, display preferences, personal tasks and marks, and the selected account's study profile, including notes, favorites, personal timetable entries and imported timetable and grade records. It does not include passwords, session cookies, session keys, the synchronized Moodle cache, original import workbooks or the contents of learning files. The extension does not automatically upload backups.

Restoring a backup checks its account association and asks for confirmation before replacing the relevant settings and personal study data. Deleting records in the extension does not delete copies in previously exported backups. Keep those files private and remove unwanted copies separately.

## Optional Mida-net appearance and permissions

The appearance feature offers original, light or dark presentation and a font-size choice. It stores only these appearance preferences under its own local settings key, separately from academic profiles.

The extension declares the `scripting` API permission and the optional host permission `https://wwwi.colman.ac.il/*`. Host access is requested only when the user chooses to apply an appearance to the website. Timetable and grade file imports do not require this host permission. After access is granted, the extension registers a packaged local script for top-level pages matching `https://wwwi.colman.ac.il/yedion/*` and can apply it to matching tabs already open.

The script changes colors, typography and table presentation. It reads its own appearance settings and checks field metadata to identify password or one-time-code forms, without reading field values. Pages with recognized credential fields retain the original appearance. The script does not extract academic tables, read grades or credentials, load external resources or send page data to a server.

The user can restore the original appearance and revoke the optional host access. Revocation stops future registered injection; if Chrome prevents the extension from reaching an already styled tab, reloading that tab may be needed to finish restoring its appearance. The appearance feature remains labeled as experimental in the interface.

Other permissions support the existing learning features:

- `storage`: local academic data, personal entries and preferences described above.
- `alarms`: scheduled Moodle synchronization and local reminder checks.
- `offscreen`: parsing authorized Moodle HTML in a local offscreen document.
- `https://moodle.colman.ac.il/*`: Moodle synchronization and the personalized display on supported Moodle pages.
- Optional `notifications`: local assignment reminders, enabled by the user's explicit permission. The extension does not use them to send grades or private messages.

## Native Moodle controls

The personalized page preserves Moodle's existing header controls, including messages, notifications and the account menu. The extension measures the header's layout so its own display does not cover those controls. It does not copy message contents or unread badges, fabricate counts, automatically open messages, mark them read or replace Moodle's handlers. When the user interacts with the native controls, Moodle performs its own operations under its own policies.

## Network access, sharing and limited purposes

The extension's automatic academic requests use the official Moodle origin over HTTPS and the user's authorized session. Imported records, personal study data and appearance settings are not sent to the developer, GitHub, an advertising service or a separate application backend. There is no student-data collection backend, analytics service, data sale, advertising profiling or creditworthiness processing in the extension. It does not maintain a general browsing history, track unrelated websites, or record keystrokes or mouse movements. It does not request financial or health information.

Data is used for the disclosed learning organization, synchronization, local reminders and display-personalization features. The developer does not receive the locally stored academic records through these features. If the user follows an external resource or meeting link, opens the official portal, or independently posts a support request, the destination's own privacy practices apply.

Version 4.9.2 contains no GitHub version checker, remote update manifest fetcher or remotely hosted executable code. Its scripts and styles are packaged with the extension. A Chrome Web Store installation uses Chrome's extension update mechanism; a manually installed development copy is updated manually.

## Demo mode

The separate demo tab uses fictional academic records and an isolated, temporary in-memory store. It does not read or change the user's real Moodle cache, academic records or preferences, initiate real Moodle synchronization, or navigate to real Moodle resource links. Its timetable and grade examples are fictional. Real file selection, system notifications, backup import/export and actual-site appearance actions are disabled in the demo. The appearance preview does not request host permission or read real appearance settings.

Closing or resetting the demo tab discards demo changes. Regular extension background synchronization remains separate from the demo and is not stopped merely by opening it.

## Contact and changes

Questions, privacy concerns and support requests can be raised in the [project's GitHub issues](https://github.com/tomer669-svg/moodle-focus/issues). Public issues are visible to others: do not include credentials, student identifiers, original academic exports, private notes, grades, backups or screenshots containing personal information. Use fictional examples or redact personal details.

This policy should be updated when the release's data handling changes.

---

# תקציר מדיניות הפרטיות בעברית

עודכן ב־3 בדצמבר 2026, עבור מועמדת גרסה 4.9.2. Moodle Focus הוא תוסף עצמאי שאינו מוצר רשמי של המכללה או של Moodle. המסמך מתאר את ההתנהגות הממומשת ואינו מעיד על אישור הגרסה בחנות.

התוסף קורא מידע לימודי הנגיש בחשבון Moodle הקיים, כגון מזהה חשבון, קורסים, קישורים, מועדים, סטטוס הגשות ונתוני השלמה. הבקשות נשלחות ב־HTTPS ל־Moodle הרשמי באמצעות ההתחברות הקיימת. מפתח הפעלה עשוי לשמש זמנית לבקשת מידע רשמית; סיסמאות, עוגיות ומפתחות הפעלה אינם נשמרים במכוון באחסון התוסף או בגיבויים.

אפשר לבחור קובץ או להדביק טבלת מערכת שעות או ציונים. הקלט מעובד בזיכרון לתצוגה מקדימה. רק אחרי בחירת רשומות ואישור שמירה נשמרים השדות המזוהים בפרופיל הלימודים של חשבון Moodle הנוכחי. מערכת שעות יכולה לכלול קורס, יום ותאריך, שעות, כיתה, מרצה וקמפוס; ציונים יכולים לכלול קורס, ציון, סמסטר ושנה, נקודות זכות, סטטוס ומועד. נשמרים גם תווית הייבוא וזמנו, ובמערכת שעות טווח התאריכים. הקובץ המקורי, שמו ועמודות לא מזוהות אינם נשמרים עם הייבוא. אין שליפה אוטומטית של ציונים או מערכת שעות ממידע־נט.

**התוסף אינו מצפין את הנתונים השמורים או את גיבויי ה־JSON.** הסתרת ציונים מהמסך אינה הצפנה או מחיקה. הנתונים עשויים להישאר לאחר התנתקות. מחיקת מטמון Moodle אינה מוחקת ציונים, מערכת שעות או מידע אישי שנשמר בנפרד; לייבואים יש כפתורי מחיקה נפרדים. גיבוי אישי כולל גם ייבואי ציונים ומערכת שעות, ומחיקה בתוסף אינה מוחקת קבצים שכבר יוצאו למחשב. יש לשמור אותם בפרטיות ולהימנע מפרופיל דפדפן משותף למידע אישי.

עיצוב מידע־נט הוא אפשרות ניסיונית. החלתו מבקשת הרשאת אתר אופציונלית ל־`https://wwwi.colman.ac.il/*`; הסקריפט המקומי מוגבל לדפי `/yedion/` ברמה העליונה. הוא משנה מראה בלבד, אינו קורא טבלאות או ערכי התחברות ואינו שולח נתונים. אפשר לשחזר את המראה ולבטל את ההרשאה; לעיתים נדרש רענון של דף פתוח. ייבוא קבצים אינו תלוי בהרשאה זו. בקרי ההודעות וההתראות המקוריים של Moodle נשארים בשליטת Moodle, בלי העתקת הודעות או סימון קריאה אוטומטי בידי התוסף.

אין העלאת נתונים לימודיים למפתח, ל־GitHub או לשרת נוסף, אין שירות אנליטיקה, מכירת מידע או פרסום מותאם, ואין בודק עדכונים מ־GitHub או קוד חיצוני להרצה. מצב ההדגמה משתמש בנתונים פיקטיביים ובזיכרון זמני בלבד; פעולות באתר אמיתי, התראות וגיבויים כבויים בו. סנכרון הרקע הרגיל נפרד מההדגמה.

לפניות: [עמוד התמיכה בפרויקט](https://github.com/tomer669-svg/moodle-focus/issues). אין לפרסם בו פרטי התחברות, ציונים, קבצי ייצוא אישיים או גיבויים.
