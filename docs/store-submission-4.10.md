# Moodle Focus – Colman: טיוטת הגשה לחנות, 4.10

עודכן: 3 בדצמבר 2026. מניפסט `0.4.10`, גרסה מוצגת `4.10`, Chrome 116 ומעלה.

**סטטוס: לא הוגש לחנות. מעבר הנתונים והפתיחה ב־Chrome בגרסה 4.10 טרם נבדקו במחשב המשתמש.** אישור השימוש הקודם התייחס ל־4.9.2. המסמך מתאר את הקוד הנוכחי ומכין שדות להעתקה; הוא אינו אישור חנות או הסמכת תאימות. תוצאות בדיקות החבילה וה־hash הסופי מפורטים ב[תיעוד האימות](validation-4.10.md). אין במסמך הוראה לבטל כעת את הגרסה הקודמת.

## 1. פרטי החנות להעתקה

### שם

```text
Moodle Focus – Colman
```

### תיאור קצר

זהה לתיאור במניפסט; 124 תווים.

```text
Organize Colman Moodle studies with encrypted local storage, timetable and grade imports, and a personal learning workspace.
```

### Single purpose

```text
Help Colman students organize their learning in one personal study workspace: a clearer Moodle interface, read-only course and assignment information, personal study tools, and user-selected local timetable and grade imports, protected by encrypted local storage.
```

### תיאור ארוך בעברית

```text
Moodle Focus – Colman מרכז את הלימודים במרחב אישי לסטודנטים במכללה למינהל.

• קורסי Moodle בתצוגה מסודרת, עם צבעים אישיים, שינוי סדר והסתרת קורסים מהתצוגה.
• חיפוש חומרי לימוד לפי שמות וקישורים, ופתיחתם באתר הרשמי.
• מועדים, מצבי הגשה ונתוני השלמה שניתן לזהות ב־Moodle, לצד סימוני למידה אישיים.
• משימות אישיות, פתקים לפי קורס, מועדפים, לוח שנה ומערכת שעות.
• ייבוא מקומי של מערכת שעות ממידע־נט: שיעורים שבועיים לפי טווח שנבחר, או מפגשים בתאריכים המדויקים שבקובץ.
• ייבוא ציונים בפורמט נתמך, עם תצוגה מקדימה ובחירת הרשומות לשמירה. ציונים שמורים נחשפים רק בלחיצה. אין חישוב ממוצע או הסקת תוצאת עובר/נכשל.
• מראה בהיר או כהה, ותזכורות מקומיות אופציונליות. עיצוב אתר מידע־נט הוא אפשרות ניסיונית, עם הרשאת אתר נפרדת.

שמירה מקומית מוצפנת
בפתיחה הראשונה בוחרים סיסמה מקומית נפרדת, באורך של לפחות 12 תווים. היא אינה סיסמת המכללה ואינה נשלחת למפתח. הנתונים וההעדפות נשמרים בכספת מוצפנת במחשב. לאחר פתיחתה אפשר לצפות במידע האחרון גם ללא אינטרנט. נעילת הכספת מסתירה את המידע ומנקה טיוטות; הסנכרון והתזכורות מושהים עד לפתיחה. יש לשמור את הסיסמה: אין שירות איפוס שמחזיר גישה לנתונים הקיימים.

עדכון וגיבוי
בעדכון מגרסה ישנה, הנתונים הקיימים מועברים לכספת לאחר בחירת הסיסמה ואימות העותק המוצפן. עד השלמת המעבר עשויים להישאר נתונים ישנים לא מוצפנים. גיבוי חדש מוצפן וכולל את כל החשבונות והמידע באותה התקנה, כולל מטמון Moodle, פתקים וייבואים. שחזורו דורש סיסמה, בדיקה ואישור להחלפת המידע של כל החשבונות. קובצי גיבוי ישנים וקובצי Excel/CSV שכבר נמצאים במחשב אינם משתנים אוטומטית.

סנכרון Moodle משתמש בהתחברות הקיימת לאתר הרשמי. הוא אינו מגיש מטלות או משנה ציונים ורשומות אקדמיות. מערכת שעות וציונים ממידע־נט מתווספים באמצעות בחירת קובץ או הדבקת טבלה ואישור שמירה; סנכרון Moodle אינו מייבא אותם אוטומטית.

קובצי הייבוא מעובדים במחשב ואינם מועלים לשרת של המפתח. אין שירות אנליטיקה, מכירת מידע או פרסום מותאם. אפשר לפתוח הדגמה עם נתונים פיקטיביים ללא חשבון סטודנט וללא סיסמת כספת; השינויים בהדגמה זמניים.

זהו תוסף עצמאי, שאינו מוצר רשמי של המכללה או של Moodle. יש לבדוק מועדים, ביטולים ורשומות מחייבות במערכות הרשמיות. חיפוש החומרים מבוסס על כותרות וקישורים ולא על הורדת תוכן הקבצים. הייבוא דורש כותרות טבלה נתמכות; אין הבטחה לתמיכה בכל פורמט ייצוא מוסדי.
```

תמונות החנות, סרטון והדגמה ציבורית: נתונים פיקטיביים בלבד. אין לכלול קובץ אישי, סיסמה, מזהה סטודנט או צילום חשבון אמיתי.

## 2. נימוקי הרשאות

הנימוקים תואמים ל[מניפסט](../moodle-local/manifest.json). `scripting` היא הרשאת API נדרשת; הרשאת האתר של מידע־נט אופציונלית. אין הרשאות `history`, `cookies`, `tabs` או `<all_urls>` במניפסט. [הנחיות למילוי הרשאות ומטרה יחידה](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy).

| שדה | נוסח באנגלית להעתקה |
| --- | --- |
| `storage` — required | Stores an encrypted local vault containing the Moodle cache, account-associated study profiles, personal tasks, notes, favorites, learning marks, selected timetable/grade imports, preferences and reminder state. A derived unlock key is kept in memory-only storage.session, restricted to trusted extension contexts. The local passphrase is not saved. This supports the personal study workspace and offline access after unlocking. |
| `alarms` — required | Schedules read-only Moodle synchronization and local reminder checks approximately every ten minutes while Chrome and the connection are available. Synchronization and reminders pause while the local vault is locked. Desktop notifications are separately opt-in; no academic data is sent to an external reminder service. |
| `offscreen` — required | Creates a packaged local offscreen document to parse authorized Moodle HTML with DOMParser during background synchronization. It extracts supported academic metadata without opening a visible tab. It does not bypass Moodle authentication or load remotely hosted executable code. |
| `scripting` — required | Registers, injects and removes the packaged Mida-net appearance script after the user chooses an appearance and grants optional host access. It adjusts colors and font size only on top-level https://wwwi.colman.ac.il/yedion/ pages while unlocked, and can restore the original appearance. File-based timetable and grade imports do not need this website access. |
| `https://moodle.colman.ac.il/*` — required | Reads course/material titles and links, identified dates, assignment submission status and completion indicators using the existing authorized Moodle session. It displays the personalized interface on supported Moodle pages and refreshes metadata on official assignment pages. HTTPS requests may use browser-managed session cookies and a transient Moodle sesskey for a read-only course lookup. It does not submit assignments or alter academic records. |
| `notifications` — optional | Requested when the user enables desktop reminders. Displays local count-based notices for newly identified Moodle assignments and open deadlines within the next 48 hours, using the synchronized cache while the vault is unlocked. It is not needed for timetable/grade import or the main interface. Notifications do not contain grades or personal-message contents. |
| `https://wwwi.colman.ac.il/*` — optional | Requested only for the user's optional Mida-net appearance feature. The packaged script is restricted to top-level /yedion/ pages and changes presentation. It checks field metadata to avoid recognized password or one-time-code forms, without reading field values or extracting academic tables. Local timetable and grade imports do not require this permission. |

### Remote code

בחירה: **No, I am not using remote code.**

```text
Executable scripts and styles are packaged with the extension. The vault uses the browser's built-in Web Crypto API. Moodle responses and user-selected XLSX/CSV/TSV files are processed as data, not executed. No CDN, remote script, GitHub version checker or developer update manifest is loaded. Chrome Web Store installations use Chrome's normal extension update mechanism.
```

## 3. גילוי טיפול בנתונים

גם טיפול מקומי מחייב גילוי. המיפוי הבא הוא הערכת הקוד מול קטגוריות הדשבורד, ואינו החלטה של צוות החנות. [User Data FAQ, שאלות 3–4 ו־14](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq).

| קטגוריה | בחירה מוצעת | היקף בפועל |
| --- | --- | --- |
| Personally identifiable information | לסמן | מזהה חשבון Moodle, שיוך רשומות לימוד לחשבון, שמות מרצים אם נכללו בייבוא ותוכן שהמשתמש מקליד. הקובץ שנבחר מפוענח בזיכרון; עמודות לא מוכרות אינן נשמרות ברשומה המנורמלת. |
| Authentication information | לסמן | הסיסמה המקומית מוזנת ומעובדת בזיכרון; מפתח נגזר נשמר בזיכרון ההפעלה בלבד. בנוסף, הסנכרון משתמש בהתחברות Moodle הקיימת ועשוי לטפל ב־sesskey זמני ובעוגיות המנוהלות בידי הדפדפן. סיסמת המכללה אינה מתבקשת, ואין שמירה מכוונת של סיסמאות, עוגיות או sesskey באחסון המתמשך ובגיבוי. |
| Web history | לסמן — היקף Moodle | כתובות קורסים/חומרים/מטלות, מועדפים וסימונים המקושרים לכתובת, ועדכון פרטי מטלה בעקבות פתיחת דף מטלה רשמי. אין היסטוריית גלישה כללית או יומן של כל חומר שנפתח. |
| User activity | לסמן — היקף לימודי | סימוני השלמה מפורשים, מועדפים, מצב משימות, נתוני הגשה והתקדמות מ־Moodle וזמני עדכון. אין רישום הקשות, תנועות עכבר או אנליטיקה. |
| Website content | לסמן | כותרות וקישורים, טקסט אירועים רלוונטי, מועדים ומטלות, טבלאות מערכת שעות/ציונים שנבחרו ופתקים/משימות. תוכן קובצי הלימוד אינו מורד לצורך חיפוש. |
| Personal communications | לא מוצע לסמן | בקרי ההודעות נשארים של Moodle. התוסף מודד את הסרגל ואינו קורא תוכן הודעות או מוני הודעות ואינו מסמן אותן כנקראו. |
| Location | לא מוצע לסמן עבור מיקום מכשיר | אין geolocation או מעקב אחר מיקום המכשיר. תוויות כיתה וקמפוס מתוך הייבוא נשמרות כתוכן אקדמי, כמפורט במדיניות. |
| Health information; Financial and payment information | לא מוצע לסמן | אין תכונה ייעודית לאיסוף מידע רפואי, חשבונות כספיים או פרטי תשלום. נקודות זכות וציונים הם מידע אקדמי. |

טקסט משלים:

```text
Data is used locally for the disclosed learning features. The developer does not receive academic records, imported files or the local vault passphrase. Authorized Moodle requests use the official HTTPS origin and the existing session. After setup and migration, persistent application data and newly exported backups are encrypted locally. While unlocked, data is available in memory for the interface and synchronization. Earlier external plaintext backups and source files are not changed. There is no data sale, advertising profiling, analytics service or creditworthiness processing.
```

כתובת מדיניות הפרטיות המיועדת לשדה בדשבורד:

```text
https://github.com/tomer669-svg/moodle-focus/blob/feature/encrypted-storage-4.10/PRIVACY_STORE.md
```

הכתובת מיועדת להיות זמינה לאחר פרסום ענף המקור. **לפני העתקתה לדשבורד יש לפתוח אותה ללא התחברות ולוודא שהיא נגישה ומציגה את מדיניות 4.10 המעודכנת**, ולא שגיאה או נוסח ישן. פרסום ענף המקור אינו הגשת התוסף לחנות. המקור המקומי הוא [PRIVACY_STORE.md](../PRIVACY_STORE.md).

הצהרות השימוש בדשבורד צריכות להתאים לקוד ולמדיניות: אין מכירה, שימוש מחוץ למטרות הלמידה המתוארות או עיבוד לצורכי דירוג אשראי. הצפנת 4.10 נבנתה בעקבות דרישת האחסון המאובטח ב[שאלה 9](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq); עצם המימוש אינו אישור אוטומטי לעמידה בכל דרישות החנות.

## 4. Instructions for reviewers

```text
The interface is in Hebrew. No college credentials or private academic exports are embedded in the package.

A. Local vault, without a college account
1. Open the extension popup. For first setup, choose a NEW local passphrase of 12–1024 characters and confirm it. Do not enter a college password. “פתיחה בלשונית מלאה” opens the extension workspace without transferring the typed passphrase.
2. After setup, the extension page reloads. Open “משימות” (Tasks), add a fictional personal task, click “נעילת הכספת” (Lock vault), and unlock using the same local passphrase. The stored task should return after unlocking. No college account is needed for this personal-task check.
3. In settings, “ייצוא גיבוי מוצפן” exports an encrypted backup of ALL accounts and application data. “בחירת גיבוי לשחזור” asks for the backup passphrase, shows counts, and requires explicit approval before replacing all local data. Use only fictional test data. The current vault password remains its password after restore.

B. Bundled fictional demo
1. Click “הדגמה” (Demo), available even before vault setup. The separate demo.html tab needs no local passphrase or student account and uses an isolated in-memory store.
2. Explore Courses, Tasks, Calendar and Study. Try a personal completion mark or favorite.
3. Open “מידע־נט” → “ייבוא מערכת שעות” and click “טען טבלת דוגמה”. Review the sample rows, selection and date range, then save the fictional timetable in the demo.
4. Open “הציונים שלי”. “חשיפת הציונים” reveals saved fictional grades. “טען ציונים לדוגמה” loads a sample import with numeric and text grades. Review, select and save it. No GPA is calculated; saved grades are concealed again until explicitly revealed.
5. The Mida-net appearance section provides a fictional preview. Close or reset the demo to discard its changes.

Real file selection and paste editing are intentionally disabled in the demo; use the sample buttons. Notifications, backup import/export and actual-site appearance actions are also disabled there. Demo links do not open real course resources, and demo refresh does not synchronize an account. Opening the demo does not suspend a separately unlocked real background session.

In the normal unlocked interface, a local supported XLSX or UTF-8 CSV/TSV/text table can be previewed without an identified Moodle account. Saving an academic import requires an identified account and explicit confirmation. Weekly timetable rows and explicitly dated meetings retain their different recurrence rules. Grade parsing has been tested with fictional tables; compatibility with an original institutional grade export has not been verified.

Live Moodle synchronization and native Moodle header integration require an authorized Colman Moodle session. Optional Mida-net styling requires a matching portal page and explicit host permission. The demo does not exercise these authenticated flows.
```

אלה מסלולי בדיקה מוצעים; הם אינם רישום של בדיקת Chrome שכבר בוצעה ב־4.10.

## 5. מעבר, שחזור והערות גרסה

הפרטים הבאים צריכים להישאר עקביים בתיאור ובתשובות לבודקים:

- ההעברה כוללת את כל נתוני האפליקציה באותה התקנה. עותק מוצפן נבדק לפני הסרת המפתחות הישנים. אם נוצר עותק תקין והתהליך נקטע, הממשק בודק שוב את המצב ומציע פתיחה **באותה סיסמה** להשלמת מעבר עקבי. אין פעולת איפוס הרסנית במסך.
- אחרי סגירה מלאה של Chrome, השבתה, רענון או עדכון התוסף, נדרשת פתיחה מחדש. נעילה ידנית מנקה תצוגות וטיוטות ומפסיקה סנכרון ותזכורות; המידע השמור זמין גם ללא רשת לאחר הפתיחה.
- גיבוי מוצפן מחליף את כל החשבונות רק לאחר בדיקה ואישור. שינוי במאגר מאז הבדיקה מחייב בדיקה מחודשת. ייבוא JSON אישי ישן דורש התאמה לחשבון המזוהה ומחליף את פרופילו לצד המשימות וההעדפות המשותפות; הפרופילים האחרים נשמרים. הקובץ הישן עצמו אינו משתנה.
- מגבלת תוכן המאגר היא 2 MiB וקלט גיבוי עד 4 MiB. חריגה חוסמת שמירה; אין קיצור רשומות שקט. אין שירות שחזור סיסמה דרך המפתח, ואין הבטחת מחיקה פורנזית של נתונים שהיו בעבר על הדיסק.

נוסח קצר להערות גרסה:

```text
חדש ב־4.10:
• כספת מקומית מוצפנת עם סיסמת פתיחה נפרדת.
• נעילה ידנית, ניקוי תצוגות וטיוטות והשהיית סנכרון ותזכורות בזמן נעילה.
• גיבוי מוצפן לכל החשבונות, עם בדיקה ואישור מפורש לפני שחזור.
• העברה מבוקרת של הנתונים הקיימים וייבוא מפורש של גיבויים אישיים ישנים.
• שמירת כלי הלמידה, ייבוא מערכת השעות והציונים ובקרי Moodle המקוריים.

יש לשמור את סיסמת הפתיחה. קובצי גיבוי ישנים שכבר נמצאים מחוץ לתוסף אינם מוצפנים אוטומטית.
```

## 6. העלאה והמתנה לבדיקה — לאחר החלטת הגשה

המצב החי בדשבורד לא נבדק במסגרת הטיוטה. בוחרים במסלול שמתאים למצב בפועל, באותו פריט ובאותו מזהה:

| מצב הפריט | מסלול |
| --- | --- |
| 4.7 מאושרת וממתינה לפרסום — Staged | רק לאחר החלטה להחליפה: בתפריט שלוש הנקודות בוחרים **Cancel publish**, מחזירים לטיוטה ומעלים את חבילת 4.10. נדרשת בדיקה מחדש. |
| גרסה קודמת כבר פורסמה | מעלים עדכון באותו פריט. אין צורך להסיר את הפרסום; הגרסה שפורסמה נשארת זמינה בזמן בדיקת העדכון. |
| כבר ממתינה בדיקה | בודקים איזו גרסה הוגשה. ביטול בדיקה הוא החלטה נפרדת, ואינו שיטה לקיצור ההמתנה. |

ב־**Package → Upload New Package** מעלים את ZIP ההגשה הסופי שנבדק, עם גרסה `0.4.10`. מעדכנים את שדות החנות והפרטיות, שומרים טיוטה ובודקים אותה. לאחר ההחלטה הסופית בוחרים **Submit for Review** ומשאירים פרסום אוטומטי כבוי, אלא אם נבחר אחרת במפורש. בפרסום מושהה יש לבדוק את מועד התפוגה בדשבורד; התיעוד מציין עד 30 יום. [מקור: עדכון פריט](https://developer.chrome.com/docs/webstore/update).

**זמן הבדיקה:** לפי התיעוד הרשמי, ברוב המקרים מדובר בכמה ימים, ולעיתים בכמה שבועות. גם עדכון עובר בדיקה; אישור 4.7 אינו מבטיח אישור או זמן קצר ל־4.10. אחרי יותר משלושה שבועות בהמתנה, התיעוד מפנה לתמיכת המפתחים. [מקור: תהליך הבדיקה](https://developer.chrome.com/docs/webstore/review-process).

**Skip Review אינו מתאים לעדכון הזה.** המסלול הרשמי מוגבל לשינויים זכאים בכללים סטטיים בטוחים של `declarativeNetRequest`. ל־Moodle Focus אין הרשאה זו, ו־4.10 משנה קוד, אחסון וממשק. [מקור: זכאות לדילוג על בדיקה](https://developer.chrome.com/docs/webstore/skip-review).

לפני שימוש במסלול: משלימים בדיקת Chrome של ההתקנה/העברה/נעילה/גיבוי, מאמתים את ZIP ההגשה והגרסה, ומוודאים שמדיניות 4.10 נגישה ציבורית. אין להזין hash, תוצאות בדיקה או סטטוס הגשה שלא נמדדו בפועל.

## 7. ראיות ממוקדות בקוד

| נושא | מקור |
| --- | --- |
| הרשאות, שם וגרסה | [manifest.json](../moodle-local/manifest.json) |
| הצפנה, העברה, זיכרון הפעלה וגבולות | [vault-crypto.js](../moodle-local/vault-crypto.js), [vault-worker.js](../moodle-local/vault-worker.js), [מדריך 4.10](encrypted-storage-4.10.md) |
| פתיחה, ניקוי תצוגות, גיבוי מלא וייבוא ישן | [vault-ui.js](../moodle-local/vault-ui.js), [popup.js](../moodle-local/popup.js), [study-popup.js](../moodle-local/study-popup.js) |
| מזהה חשבון, הרשאות התחברות ומטמון | [focus-utils.js](../moodle-local/focus-utils.js), [collector.js](../moodle-local/collector.js), [background.js](../moodle-local/background.js) |
| קישורים, סימוני למידה ופעילות מטלות | [study-core.js](../moodle-local/study-core.js): `done[href]`, `pins`, `progress`; [sync-content.js](../moodle-local/sync-content.js), [reader.js](../moodle-local/reader.js), [study-notify.js](../moodle-local/study-notify.js) |
| ייבוא מקומי והדגמה | [midanet-xlsx.js](../moodle-local/midanet-xlsx.js), [midanet-import.js](../moodle-local/midanet-import.js), [midanet-grades.js](../moodle-local/midanet-grades.js), [demo.js](../moodle-local/demo.js) |
| עיצוב אופציונלי ושמירת הסרגל המקורי | [midanet-appearance-worker.js](../moodle-local/midanet-appearance-worker.js), [moodle-native-ui.js](../moodle-local/moodle-native-ui.js) |

קטגוריות הגילוי המוצעות הן **Personally identifiable information, Authentication information, Web history, User activity, Website content** בהיקף המקומי והמוגבל שתואר. העמודות והראיות אינן מחליפות בדיקת חנות, והמסמך אינו מצהיר שהגרסה הוגשה או אושרה.
