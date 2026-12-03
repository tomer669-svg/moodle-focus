# Moodle Focus – Colman | Privacy Policy

Updated: 3 December 2026. Applies to the 4.10 preview.

Moodle Focus is an independent, free extension for organizing a student's learning information and personalizing the Moodle and optional Mida-net experience at the College of Management. It is not affiliated with the college or Moodle. This policy describes the candidate's implemented data handling; it does not certify Chrome Web Store approval or compliance with every store requirement.

## Moodle access and authentication

The extension reads academic information available to the signed-in user at https://moodle.colman.ac.il/: course and activity titles and links, material titles and links, identified academic dates, submission status, completion/progress indicators and relevant event text. It uses a numeric Moodle account identifier to associate synchronized information and study profiles with the appropriate account. Assignment metadata can also be refreshed when the user opens an official assignment page. Material indexing uses titles and links, without downloading the contents of learning files for search.

Authentication takes place on the official Moodle website. The extension uses the user's existing authenticated session. HTTPS requests to the official Moodle origin can include browser-managed session cookies. A Moodle session key (sesskey) can be read temporarily and sent back to that origin for a read-only enrolled-course lookup. The extension does not ask for Moodle or college passwords, or deliberately save authentication passwords, session cookies or session keys in extension storage or backups. The separate local vault passphrase is described under encrypted local storage below.

Moodle synchronization reads information; it does not submit assignments or change official academic records. After the local vault is unlocked, synchronization can run when the extension interface is opened and approximately every ten minutes while the browser is running and the connection is available. Synchronization, reminders and academic-data reads are paused while the vault is locked. Opening the official Moodle website remains independent of unlocking the extension. Moodle may log these requests under its own policies.

## Personal study information

The extension stores local display preferences, course colors, layout, hidden-course choices, personal tasks and completion marks. The study features also store notes, favorites, material titles and links, personal learning marks, personal timetable entries and reminder preferences. Free-text fields retain what the user enters; avoid entering information that is unnecessary for these learning features.

Study profiles and imported academic batches are associated with the current Moodle account identifier. Some general preferences and personal tasks are shared within the browser profile. Account association is not a separate college account system. The local vault encrypts all stored application profiles together, and the local passphrase unlocks the profiles in that browser installation.

## User-initiated timetable and grade imports

The user can select a local XLSX workbook or UTF-8 CSV/TSV/text file, or paste a supported table. The file bytes, pasted text and decoded cells are processed in the current tab's memory for preview. The extension does not upload these inputs. Preview is available before a Moodle account has been identified, but saving is blocked until an account is identified. Identifying or changing the account clears the unbound preview so that it is not silently assigned to another account.

After the user reviews the preview, selects records and saves, the extension retains the following recognized fields:

| Import | Saved information |
| --- | --- |
| Timetable | Course title/code, semester, weekday, start/end time, classroom, lecturer and campus; an explicit occurrence date when supplied; the user's batch label and date range; an import timestamp and generated record identifiers. |
| Grades | Course title/code, semester and academic year, displayed grade, recognized credits, source status and attempt when supplied; the user's batch label; an import timestamp and generated record identifiers. |

An explicitly dated timetable session keeps its date and is not converted into a weekly recurrence. Grade values are displayed as imported; the extension does not infer a GPA or pass/fail result. Classroom and campus names may be part of imported records, but the extension does not obtain the device's geolocation.

Other table columns, preambles, workbook properties and the original filename are not saved with the imported batch. The importer does not evaluate formulas or open cell links. Original files are not modified. A new timetable import replaces that account's previous imported timetable, while personal timetable entries remain separate. A new grade import replaces only that account's previous imported grade batch.

Saved grades are concealed until the user chooses to reveal them. Leaving the grade section conceals them again and clears its unsaved preview. **Concealing grades is a display control.** The separate vault lock protects stored application data; neither hiding nor locking deletes the records.

These are manual file/paste imports. The extension does not automatically retrieve grades, timetables or exam records from Mida-net. Opening the official Mida-net portal is a separate user action in a normal browser tab.

## Encrypted local storage and unlocking

The extension stores application data in an encrypted vault in Chrome's local extension storage. It uses AES-GCM with a 256-bit key and authenticated metadata. A separate local passphrase derives the key using PBKDF2 with SHA-256, a random 16-byte salt and 600,000 iterations. Each encrypted write uses a fresh random 12-byte nonce. Version, random identifiers, derivation parameters, nonce and ciphertext remain visible; academic record fields and account identifiers are inside the encrypted payload.

The passphrase is entered in the extension's own interface and is not the college password. It is passed in memory to the extension's own service worker for local processing. The extension does not save it or transmit it to the developer, the college, or another network service. While unlocked, the derived key is retained in Chrome's memory-only `storage.session`, restricted to trusted extension contexts, so a background worker restart does not require another entry. A complete browser restart or disabling, reloading or updating the extension clears that session. The user can also lock it explicitly.

After unlocking, previously saved information remains available without an internet connection. While locked, the interface displays an unlock screen and pauses synchronization and reminders. Personal-data views and drafts are cleared on lock; in-flight results are checked before they can update a view or storage. The official Moodle page remains under Moodle's control.

Encryption protects the stored vault and new encrypted backups. It does not secure an already unlocked device, a compromised running browser/extension, the official websites, or files independently downloaded by the user. There is no developer-operated password-recovery service. Losing the passphrase can make local records inaccessible unless the user has a backup they can unlock.

### Moving data from an older version

Before first setup completes, pre-existing records from older versions may still exist in their original, unencrypted local form. The new version blocks normal academic storage operations until the user sets up or opens the vault. Setup includes the existing application's account profiles, Moodle cache, personal tasks, marks, preferences and reminder state. It stages an encrypted copy, checks that it can be read back, commits the vault, and only then removes the old application storage keys. This is not a promise of forensic erasure from the device.

Migration failures preserve recoverable data and are reported without silently starting an empty profile. The current encrypted payload limit is 2 MiB; an oversized payload or storage-quota failure prevents the write and does not intentionally truncate records. The user should not uninstall the extension to resolve a migration error, because uninstalling removes extension storage.

## Retention, deletion and encrypted backups

Stored information can remain after signing out of Moodle; it does not automatically expire. The settings control for clearing Moodle data deletes the synchronized cache and synchronization state inside the vault, while imported timetables, grades, notes, personal tasks and preferences have separate controls. A later synchronization while unlocked may repopulate the cache. The Mida-net screens separately delete the current account's imported timetable or grade batch. Uninstalling the extension normally removes its local storage, but does not delete exported files.

A user-requested backup now exports an encrypted JSON envelope containing **all application profiles and application data in that installation**, including synchronized Moodle data, account identifiers, display preferences, personal tasks and marks, notes, favorites, personal/imported timetables, imported grades and reminder preferences/state. It does not intentionally include authentication passwords, session cookies, session keys, source workbooks or downloaded learning-file contents. Backups are encrypted locally, not uploaded. Their contents must be unlocked with the applicable backup passphrase before restoration.

Restoring an encrypted full-vault backup replaces the current application's data for all stored accounts after explicit confirmation; the current installation's unlock password remains its vault password. The restore checks the current revision to avoid silently replacing data changed during the operation. A wrong password or altered encrypted backup fails before the current data is replaced.

Old personal JSON backups can be selected explicitly for import into an unlocked vault. Their account association and existing format are validated, and the user confirms the replacement scope. This does not encrypt the old file itself. Original XLSX/CSV exports and previously downloaded unencrypted JSON backups remain outside the extension's control. Deleting data inside the vault does not delete those files or earlier backups.

## Optional Mida-net appearance and permissions

The appearance feature offers original, light or dark presentation and a font-size choice. It stores only these appearance preferences under its own local settings key, separately from academic profiles.

The extension declares the `scripting` API permission and the optional host permission `https://wwwi.colman.ac.il/*`. Host access is requested only when the user chooses to apply an appearance to the website. Timetable and grade file imports do not require this host permission. After access is granted, the extension registers a packaged local script for top-level pages matching `https://wwwi.colman.ac.il/yedion/*` and can apply it to matching tabs already open.

The script changes colors, typography and table presentation. It reads its own appearance settings and checks field metadata to identify password or one-time-code forms, without reading field values. Pages with recognized credential fields retain the original appearance. The script does not extract academic tables, read grades or credentials, load external resources or send page data to a server.

While the vault is unlocked, the user can restore the original appearance and revoke the optional host access. Locking the vault disables future appearance injection and attempts to restore existing styled tabs. Revocation stops future registered injection; if Chrome prevents the extension from reaching an already styled tab, reloading that tab may be needed to finish restoring its appearance. The appearance feature remains labeled as experimental in the interface.

Other permissions support the existing learning features:

- `storage`: the encrypted local vault and its memory-only unlock session, plus the data and preferences described above.
- `alarms`: scheduled Moodle synchronization and local reminder checks.
- `offscreen`: parsing authorized Moodle HTML in a local offscreen document.
- `https://moodle.colman.ac.il/*`: Moodle synchronization and the personalized display on supported Moodle pages.
- Optional `notifications`: local assignment reminders while unlocked, enabled by the user's explicit permission. The extension does not use them to send grades or private messages.

## Native Moodle controls

The personalized page preserves Moodle's existing header controls, including messages, notifications and the account menu. The extension measures the header's layout so its own display does not cover those controls. It does not copy message contents or unread badges, fabricate counts, automatically open messages, mark them read or replace Moodle's handlers. When the user interacts with the native controls, Moodle performs its own operations under its own policies.

## Network access, sharing and limited purposes

The extension's automatic academic requests use the official Moodle origin over HTTPS and the user's authorized session. Imported records, personal study data and appearance settings are not sent to the developer, GitHub, an advertising service or a separate application backend. There is no student-data collection backend, analytics service, data sale, advertising profiling or creditworthiness processing in the extension. It does not maintain a general browsing history, track unrelated websites, or record keystrokes or mouse movements. It does not request financial or health information.

Data is used for the disclosed learning organization, synchronization, local reminders and display-personalization features. The developer does not receive the locally stored academic records through these features. If the user follows an external resource or meeting link, opens the official portal, or independently posts a support request, the destination's own privacy practices apply.

Version 4.10 contains no GitHub version checker, remote update manifest fetcher or remotely hosted executable code. Its scripts and styles are packaged with the extension. A Chrome Web Store installation uses Chrome's extension update mechanism; a manually installed development copy is updated manually.

## Demo mode

The separate demo tab uses fictional academic records and an isolated, temporary in-memory store. It does not read or change the user's real Moodle cache, academic records or preferences, initiate real Moodle synchronization, or navigate to real Moodle resource links. Its timetable and grade examples are fictional. Real file selection, system notifications, backup import/export and actual-site appearance actions are disabled in the demo. The appearance preview does not request host permission or read real appearance settings.

Closing or resetting the demo tab discards demo changes. Regular extension background synchronization remains separate from the demo and is not stopped merely by opening it.

## Contact and changes

Questions, privacy concerns and support requests can be raised in the [project's GitHub issues](https://github.com/tomer669-svg/moodle-focus/issues). Public issues are visible to others: do not include credentials, student identifiers, original academic exports, private notes, grades, backups or screenshots containing personal information. Use fictional examples or redact personal details.

This policy should be updated when the release's data handling changes.

---

# תקציר מדיניות הפרטיות בעברית

עודכן ב־3 בדצמבר 2026, עבור גרסת בדיקה 4.10. Moodle Focus הוא תוסף עצמאי שאינו מוצר רשמי של המכללה או של Moodle. המסמך מתאר את אופן השמירה בגרסה החדשה ואינו אישור של Chrome Web Store.

התוסף קורא מידע לימודי הנגיש בחשבון Moodle הקיים, באמצעות בקשות HTTPS לאתר הרשמי וההתחברות הקיימת. מפתח הפעלה עשוי לשמש זמנית לבקשת מידע; סיסמאות Moodle, עוגיות ומפתחות הפעלה אינם נשמרים במכוון באחסון או בגיבויים. ייבוא מערכת שעות וציונים נעשה מבחירת קובץ או מהדבקת טבלה, עם תצוגה מקדימה ושמירה מפורשת. אין שליפה אוטומטית של נתוני מידע־נט ואין חישוב ממוצע ציונים.

ב־4.10 נתוני התוסף נשמרים במחשב במאגר מוצפן. סיסמת פתיחה מקומית נפרדת, שהמשתמש בוחר, מפיקה מפתח להצפנת המידע. הסיסמה אינה נשמרת ואינה נשלחת למפתח או למכללה. כשהמאגר פתוח, המפתח נשמר בזיכרון ההפעלה של Chrome המוגבל להקשרים המהימנים של התוסף. סגירה מלאה של הדפדפן, רענון או עדכון התוסף מנקים את ההפעלה ודורשים פתיחה מחדש.

אחרי פתיחה אפשר לצפות במידע השמור גם בלי אינטרנט. במצב נעול הסנכרון, התזכורות והגישה למידע בתוסף ממתינים לפתיחה, והטיוטות והתצוגות האישיות מתנקות. אתר המכללה המקורי ממשיך לפעול בנפרד. הסתרת הציונים בתוך ממשק פתוח היא פעולת תצוגה נוספת ואינה מחיקה.

בעדכון מגרסה ישנה, המידע הקיים עשוי להישאר לא מוצפן עד השלמת הגדרת הסיסמה והמעבר. ההעברה כוללת את כל החשבונות, המטמון, המשימות וההעדפות. תחילה נשמר ונבדק עותק מוצפן, ורק לאחר מכן מוסרים מפתחות האחסון הישנים. כשל אינו אמור לדרוס את המידע בפרופיל ריק; אין להסיר את התוסף כדי לפתור כשל העברה. אין הבטחת מחיקה פורנזית. מגבלת תוכן המאגר היא 2 MiB, וחריגה חוסמת את הפעולה במקום לקצר רשומות.

הגיבוי החדש מוצפן וכולל את כל פרופילי החשבונות ומידע התוסף, כולל מטמון Moodle, פתקים, משימות, ציונים ומערכות שעות. שחזור גיבוי מלא מחליף מידע לכל החשבונות רק לאחר אישור. ייבוא מפורש של גיבוי JSON ישן נבדק לפי החשבון והפורמט ומוצפן בעת שמירתו במאגר; הקובץ הישן עצמו וקובצי Excel/CSV שכבר הורדו אינם משתנים. מחיקה בתוסף אינה מוחקת קבצים שכבר יוצאו. אין שירות שחזור סיסמה דרך המפתח; יש לשמור את סיסמת הפתיחה ואת הגיבוי שאפשר לפתוח.

הצפנת האחסון אינה מגינה על מכשיר שכבר נפתח לשימוש או על דפדפן שנפרץ. אין העלאת נתוני לימודים למפתח, ל־GitHub או לשרת נוסף, אין אנליטיקה, מכירת מידע או פרסום מותאם, ואין קוד מרוחק להרצה. מצב ההדגמה משתמש בנתונים פיקטיביים ובזיכרון זמני ואינו דורש סיסמת פתיחה.

עיצוב מידע־נט הוא אפשרות ניסיונית עם הרשאת אתר אופציונלית. הסקריפט מוגבל לדפי `/yedion/` ברמה העליונה, משנה מראה בלבד ואינו קורא טבלאות או ערכי התחברות. נעילה מפסיקה הזרקה עתידית ומנסה לשחזר את המראה בדפים הפתוחים; לעיתים נדרש רענון. בקרי ההודעות וההתראות המקוריים נשארים בשליטת Moodle.

לפניות: [עמוד התמיכה בפרויקט](https://github.com/tomer669-svg/moodle-focus/issues). אין לפרסם פרטי התחברות, ציונים, קבצי ייצוא אישיים או גיבויים.
