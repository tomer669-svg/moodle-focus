# Moodle Focus – Colman: טיוטת הגשה לחנות, 4.9.2

עודכן: 3 בדצמבר 2026. גרסת המניפסט: `0.4.9.2`; גרסה מוצגת: `4.9.2`.

זהו מסמך הכנה להחלטת שחרור ולמילוי השדות. הוא אינו אישור תאימות, הגשה לחנות או אישור של Google. קובץ ההגשה המיועד הוא `dist/Moodle_Focus_Chrome_Store_4.9.2.zip`. תוכן המסמך נבדק מול הקוד בענף ההגשה; אם משתנה התנהגות הנתונים, יש לעדכן גם את הנוסחים.

**עדכון החלטה:** המשתמש אישר לפתח גרסה נפרדת **4.10** עם אחסון מתמשך מוצפן וסיסמת פתיחה. היכולת הזו עדיין אינה ממומשת ב־4.9.2, והנוסחים להלן נשארים תיאור של 4.9.2 ללא הצפנה. **4.9.2 לא הוגשה לחנות במסגרת העבודה הזו.** אישור כיוון הפיתוח אינו אימות של הצפנת 4.10 או אישור חנות; מימוש, בדיקות ונוסחי הגשה מעודכנים יטופלו בנפרד.

## 1. נושא פתוח לפני החלטת ההגשה: הצפנה במנוחה

ב־[User Data FAQ, שאלה 9](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq) מופיעה דרישה להעברה מאובטחת ולהצפנה חזקה של נתונים שמורים. בגרסה הזו, אובייקטים לימודיים נכתבים ל־`chrome.storage.local` ללא שלב הצפנה של התוסף, וגיבוי אישי הוא קובץ JSON קריא. חלוקת הנתונים לפי חשבון והסתרת ציונים במסך אינן הצפנה. לא אומתה הגנה אחרת שמספקת מענה לדרישה הזו.

**הפער עדיין פתוח ב־4.9.2.** תיעוד נכון במדיניות הפרטיות אינו פותר אותו. הוחלט לטפל בו באמצעות המימוש הנפרד של 4.10 שאושר לעבודה; יש לאמת את המימוש לפני הצהרת תאימות והגשה. אין במסמך הזה הכרעה שהאחסון הקיים עומד בדרישה.

ראיות המימוש: [`study-core.js`](../moodle-local/study-core.js), הפונקציות `change`, `backup`, `restore`; [`background.js`](../moodle-local/background.js), `commit` ו־`observe`; [`study-popup.js`](../moodle-local/study-popup.js), ייצוא JSON. המצב מתואר גם ב־[`PRIVACY_STORE.md`](../PRIVACY_STORE.md).

גרסת 4.7 הממתינה לפרסום אינה מבוטלת במסגרת הכנת המסמך. מסלול ההחלפה בסעיף 8 נשמר כתיעוד מותנה של מועמדת 4.9.2, ואינו הוראה לבצע כעת ביטול או הגשה. הוא חל רק אחרי החלטת שחרור מפורשת ומענה לנושא הפתוח; עבור 4.10 יידרש לעדכן את החבילה והגרסה שבמסלול.

## 2. Single purpose — נוסח להעתקה

```text
Help Colman students organize their learning in one personal study workspace: a clearer Moodle interface, read-only course and assignment information, personal study tools, and user-selected local timetable and grade imports from Mida-net.
```

הצגת חומרי הלימוד, המעקב האישי, הייבוא ועיצוב הממשק תומכים באותה מטרת ארגון הלמידה. ההגדרה מתייחסת ליכולות הממומשות. הנחיית החנות למטרה אחת ולהסבר ההרשאות מופיעה ב־[Privacy practices](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy).

## 3. תיאור ציבורי בעברית — נוסח להעתקה

```text
Moodle Focus – Colman מרכז את הלימודים במרחב אישי ברור ונוח לסטודנטים במכללה למינהל.

מה אפשר לעשות?
• להציג את קורסי Moodle בממשק מסודר, לבחור צבעים, לשנות סדר ולהסתיר קורסים מהתצוגה האישית.
• למצוא חומרי לימוד לפי שמות וקישורים, ולפתוח אותם ב־Moodle הרשמי.
• לראות מועדים, מצבי הגשה ונתוני השלמה שניתן לזהות ב־Moodle, לצד סימוני למידה אישיים.
• לנהל משימות אישיות, פתקים, מועדפים ומערכת שעות.
• לייבא קובץ מערכת שעות ממידע־נט: טבלה שבועית לפי טווח שנבחר, או מפגשים בתאריכים המדויקים שבקובץ.
• לייבא טבלת ציונים בפורמט נתמך, לבדוק אותה בתצוגה מקדימה ולבחור אילו רשומות לשמור. הציונים השמורים נחשפים רק בלחיצה; לא מחושב ממוצע.
• לבחור מראה בהיר או כהה וגודל כתב. אפשרות ניסיונית לעיצוב אתר מידע־נט מופעלת רק לאחר בחירה והרשאת אתר נפרדת.

סנכרון Moodle משתמש בהתחברות הקיימת לאתר הרשמי. הוא קורא נתונים ואינו מגיש מטלות או משנה ציונים ורשומות אקדמיות. מערכת שעות וציונים ממידע־נט מתווספים באמצעות ייבוא קובץ ואישור שמירה; פתיחת האתר או סנכרון Moodle אינם מבצעים את הייבוא הזה.

קובצי הייבוא מעובדים במחשב ואינם מועלים לשרת של המפתח. הרשומות שנבחרו, ההעדפות והמידע האישי נשמרים בפרופיל Chrome. אפשר לייצא גיבוי אישי, הכולל גם פתקים וייבואים שמורים. האחסון והגיבויים אינם מוצפנים בידי התוסף; יש לשמור אותם בפרטיות. אין שירות אנליטיקה או מכירת מידע.

אפשר לפתוח מצב הדגמה עם נתונים פיקטיביים, גם ללא חשבון סטודנט. השינויים בהדגמה זמניים.

התוסף עצמאי ואינו מוצר רשמי של המכללה או של Moodle. נתונים שלא זוהו או סנכרון חלקי מוצגים בהתאם; יש לבדוק מועדים, ביטולים ורשומות מחייבות במערכות הרשמיות. חיפוש החומרים מתבסס על כותרות וקישורים, ולא על הורדת תוכן הקבצים. קובץ ייבוא שכותרותיו אינן נתמכות יצריך התאמה לפורמט מוכר.
```

תמונות החנות וההדגמות הציבוריות צריכות להציג נתונים פיקטיביים בלבד. אין לצרף לחנות את קובצי הייצוא האישיים שנמסרו לצורך בדיקה.

## 4. נימוקי הרשאות — לפי המניפסט בפועל

המקור לרשימה הוא [`manifest.json`](../moodle-local/manifest.json). ארבע הרשאות API נדרשות, הרשאת אתר Moodle נדרשת, והתראות וגישה לאתר מידע־נט הן אופציונליות. אין במניפסט הרשאות `history`, `cookies`, `tabs` או `<all_urls>`; אין להוסיף אותן רק כדי למלא שדה בדשבורד.

### `storage` — required

```text
Stores the user's Moodle course/assignment cache, account association, personal tasks, notes, favorites, learning completion marks, timetable and grade records explicitly selected for import, display preferences, and reminder state in the extension's local browser storage. These records support the personal study workspace and offline display of the last synchronized information. The extension does not upload this local study store to a developer backend.
```

ראיות: `background.js` (`commit`, `observe`), `study-core.js` (`change`, `profile`), `popup.js` (העדפות ומשימות), `study-notify.js` (מצב התראות).

### `alarms` — required

```text
Schedules periodic read-only Moodle synchronization and local checks for newly identified assignments and deadlines within the next 48 hours. Checks run approximately every ten minutes while Chrome and the connection are available. Desktop notifications are separately opt-in; alarms do not send academic data to an external reminder service.
```

ראיות: `background.js` (`mfAutoSync41`) ו־`study-notify.js` (`mfStudyAlerts46`).

### `offscreen` — required

```text
Creates a local offscreen document so the extension service worker can parse authorized Moodle HTML using DOMParser during background synchronization. The document extracts supported academic metadata from the official Moodle origin without opening a visible tab. It does not bypass Moodle authentication or load remote executable code.
```

ראיות: `background.js` (`ensureOffscreen`, סיבת `DOM_PARSER`), `offscreen.html`, `offscreen.js`, `reader.js`, `collector.js`.

### `scripting` — required API; optional-site feature

```text
Registers, injects and removes the extension's packaged Mida-net appearance script after the user chooses an appearance and grants the optional Mida-net host access. The script runs only in top-level pages under https://wwwi.colman.ac.il/yedion/ to adjust colors and font size. It can also restore the original appearance in an already open matching tab. No remote script is downloaded, and file-based timetable/grade imports do not require this host access.
```

ראיות: `midanet-appearance-worker.js` (`definition`, `run`, `restoreTabs`) ו־`midanet-appearance-ui.js` (בקשת הרשאה מפעולת המשתמש). הרשאת ה־API עצמה נדרשת במניפסט; אין לתאר אותה כהרשאה אופציונלית.

### `https://moodle.colman.ac.il/*` — required host access

```text
Reads academic information available through the user's existing authorized Colman Moodle session, including course and material titles/links, identified dates, assignment submission status and completion indicators. It also displays the personalized interface on supported Moodle pages and refreshes metadata when an official assignment page is opened. Requests stay on the official HTTPS Moodle origin and may use browser-managed session cookies and a transient Moodle sesskey for a read-only course lookup. The extension does not submit assignments or alter official academic records.
```

ראיות: `reader.js`, `collector.js`, `sync-content.js`, `content.js`, `background.js`. זהו שימוש בהרשאת האתר עבור קריאת דפים ו־API והצגת ממשק, ולא הרשאה לגלישה בכל האתרים.

### `notifications` — optional

```text
Requested only when the user enables desktop reminders in settings. It displays local count-based notices for newly identified Moodle assignments and open deadlines in the next 48 hours, based on the synchronized cache. It is not required for the main interface, timetable/grade import, or the toolbar badge. Notifications do not contain grades or personal message contents.
```

ראיות: `study-popup.js` (`settings`) ו־`study-notify.js` (`check`).

### `https://wwwi.colman.ac.il/*` — optional host access

```text
Requested only when the user explicitly applies the optional Mida-net appearance feature. Although the host permission covers this origin, the registered content script is limited to top-level https://wwwi.colman.ac.il/yedion/* pages. It changes colors, typography and table presentation, and checks only credential-field metadata to leave recognized login/OTP forms unstyled. It does not read credential values or extract academic records. Users can restore the original appearance and revoke access. Local file imports work without this permission.
```

ראיות: `midanet-appearance-ui.js`, `midanet-appearance-worker.js`, `midanet-appearance.js`.

אם הדשבורד מציג שדה אחד לכל הרשאות האתר, אפשר לצרף בו את שני נימוקי האתרים תוך שמירת ההבחנה בין גישה נדרשת ל־Moodle לבין גישה אופציונלית למידע־נט.

## 5. Remote code — No

בחירה בשדה: **No, I am not using remote code.**

נוסח הסבר, אם נדרש:

```text
All executable JavaScript and styles are included in the extension package. Moodle HTML/JSON responses and user-selected XLSX/CSV/TSV files are processed as data. The extension does not download executable code, use a CDN, evaluate remote scripts, or run a GitHub update checker. The optional appearance feature injects only packaged code. Chrome Web Store installations use Chrome's normal extension update mechanism.
```

ראיות: קובצי HTML מפנים לסקריפטים מקומיים; `background.js` טוען `importScripts` מקומיים; `midanet-appearance-worker.js` מזריק קובץ מקומי או פונקציית שחזור הארוזה בקוד; `midanet-xlsx.js` קורא ZIP/XML מקומית. בקשות Moodle ב־`reader.js` וב־`collector.js` אינן קוד חיצוני להרצה. [הסבר שדה הקוד החיצוני](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy).

## 6. Data usage — מיפוי מוצע לפי התנהגות הקוד

זהו מיפוי של הנתונים שהתוסף **מטפל בהם**, ולא רק של מידע שנשלח למפתח. טיפול מקומי דורש גילוי גם כשהמפתח אינו מקבל את הנתונים: [User Data FAQ, שאלות 2–4 ו־14](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq). השמות באנגלית תואמים את קטגוריות הדשבורד; הסיווגים להלן הם יישום ההנחיות על הקוד, ולא החלטה של צוות הבדיקה.

| קטגוריה | מיפוי לטיוטה | מה קיים בפועל והיקף הטיפול |
| --- | --- | --- |
| Personally identifiable information | לסמן | מזהה חשבון Moodle משויך למטמון ולפרופיל הלימודים; ייבוא יכול לכלול שמות מרצים ורשומות אקדמיות הקשורות לחשבון. פתקים ותוכן אישי נשמרים לפי בחירת המשתמש. עמודות מזהים לא מוכרות אינן נשמרות כחלק מהרשומה המנורמלת; הקובץ שנבחר עדיין מעובד בזיכרון לצורך הפענוח. |
| Authentication information | לסמן — טיפול זמני | `sessionKey()` קוראת `sesskey` מהדף ומשתמשת בו לבקשת קורסים רשמית; בקשות מורשות יכולות לכלול עוגיות הפעלה שמנוהלות בידי הדפדפן. אין קריאת סיסמאות ואין שמירה מכוונת של עוגיות או מפתחות הפעלה באחסון התוסף או בגיבוי. היעדר שמירה אינו היעדר טיפול. |
| Web history | לסמן — היקף Moodle | נשמרים קישורי דפים וחומרים לימודיים, ובפתיחת דף מטלה רשמי מתעדכן מטמון של אותה כתובת ומצבה. מועדפים וסימוני למידה מקושרים לכתובות. אין היסטוריית גלישה כללית, רשימת כל הלחיצות או מעקב באתרים שאינם נתמכים. |
| User activity | לסמן — היקף לימודי | סימוני השלמה אישיים, פעולות מועדפים, מצב משימות, סטטוס הגשה והתקדמות מ־Moodle, וזמן עדכון פעילות מטלה. אין רישום הקשות מקלדת, תנועות עכבר או אנליטיקה. |
| Website content | לסמן | כותרות וקישורי קורסים וחומרים, טקסט אירועים רלוונטי, מועדים ומצב מטלות, פרטי מערכת שעות וציונים שיובאו, ופתקים/משימות שנכתבו בממשק. חיפוש החומרים אינו מוריד את תוכן קובצי הלימוד. |
| Personal communications | לא לסמן עבור המימוש הנוכחי | העוזר לתצוגת Moodle מודד את הסרגל המקורי בלבד; הוא אינו מעתיק הודעות, קורא מונים או מסמן הודעות כנקראו. ההודעות עצמן ממשיכות לפעול במנגנון של Moodle. |
| Location | לא לסמן עבור מדידת מיקום | אין שימוש ב־geolocation או איסוף מיקום נוכחי של המכשיר. תוויות כיתה וקמפוס שבדוח לימודים נשמרות כתוכן אקדמי מיובא; אין להסתיר את קיומן בתיאור הנתונים. |
| Health information | לא לסמן עבור המימוש הנוכחי | אין תכונה ייעודית לקריאה או לאיסוף מידע רפואי. |
| Financial and payment information | לא לסמן עבור המימוש הנוכחי | אין תכונה לקריאת תשלומים, חשבונות כספיים או פרטי אמצעי תשלום. ציונים ונקודות זכות הם מידע אקדמי. |

### מה נשמר לגבי חומרים שנפתחו, היסטוריה והתקדמות

אין בקוד הנוכחי יומן נפרד של כל חומר שנפתח או היסטוריית גלישה כללית. `resourceRow()` ב־`study-popup.js` מציג קישור רגיל ומאפשר סימון למידה או מועדף; פתיחת הקישור לבדה אינה יוצרת רשומת "נקרא". אותה הבחנה קיימת בכלי החומרים ב־`content.js`.

מה שכן נשמר:

- `mfStudy46.profiles[account].done[href]` מכיל סימוני למידה מפורשים; `pins[href]` מכיל כותרת, קישור ופרטי חומר שנבחר כמועדף. `progress()` מחשבת השלמה אישית מתוך הסימונים האלה, ולא מזמן צפייה או ספירת פתיחות.
- מטמון `mfPopupCache4` מכיל גם השלמה/מעקב ומצבי מטלות שמקורם ב־Moodle. `sync-content.js` מבחין בפתיחת דף מטלה ובשינוי התוכן שלו; `background.js::observe()` מעדכנת את פרטי המטלה ואת `lastActivityAt`. `reader.js::assignmentDetail()` מוסיפה זמן בדיקה (`checkedAt`).
- `mfLocalMarks41` שומר סימוני מטלות אישיים עם כותרת, קישור, חשבון וזמן הסימון; `mfPersonal4` שומר משימות אישיות ומצבן.
- `mfStudyAlertsLedger46` שומר כתובות מטלות שנצפו בסנכרון ואילו תזכורות כבר ניתנו. השדה `seen` כאן משמש למניעת התראות כפולות; הוא אינו הוכחה שהסטודנט קרא חומר.

זו הסיבה להציע את קטגוריות **Web history** ו־**User activity** בהיקף המוגבל שתואר, בלי להמציא תכונת מעקב רחבה.

### טקסט משלים על טיפול מקומי

```text
The extension handles user data locally for the disclosed study features. It keeps a local Moodle cache, account-associated study records and user-selected timetable/grade imports. Limited Moodle resource/page URLs, explicit completion marks, favorites and assignment activity are retained for these features; it does not maintain general browsing or click history. Authentication uses the existing official Moodle session and may handle a transient Moodle sesskey without deliberately persisting credentials. Personal study records and import files are not uploaded to the developer or an analytics service. Authorized Moodle requests are sent to the official Moodle origin over HTTPS. Local storage and exported JSON backups are not encrypted by the extension.
```

הצהרות השימוש צריכות להיות תואמות לקוד: אין מכירת נתונים, שימוש בפרסום או עיבוד לצורכי דירוג אשראי; המידע משמש לתכונות הלמידה המתוארות. **אין לסמן אוטומטית הצהרת תאימות כללית:** הנושא בסעיף 1 עדיין פתוח.

בשדה מדיניות הפרטיות יש להזין URL ציבורי נגיש המציג את המדיניות המעודכנת ב־[`PRIVACY_STORE.md`](../PRIVACY_STORE.md). אין להסתפק בנתיב מקומי, במדיניות של 4.7 או בקישור שעדיין לא פורסם ונבדק.

## 7. Instructions for reviewers — נוסח להעתקה

```text
The interface is in Hebrew. A bundled demo is available without a student account:

1. Install the extension, open its toolbar popup, and click “הדגמה” (Demo). This opens the packaged demo.html tab. The banner identifies all displayed records as fictional.
2. Explore “קורסים” (Courses), “משימות” (Tasks), “למידה” (Study) and “לוח שנה” (Calendar). Try a personal completion checkbox or favorite. Demo changes use an isolated in-memory store.
3. Open “מידע־נט” (Mida-net) → “ייבוא מערכת שעות” (Timetable import), then click “טען טבלת דוגמה” (Load sample table). Review the fictional rows. If semester choices are shown, select the desired semester/rows and check the displayed date range. Save using the timetable save/replace button. The selected lessons appear in the demo calendar.
4. Open “הציונים שלי” (My grades). Stored demo grades are initially hidden; click “חשיפת הציונים” (Reveal grades). Use “טען ציונים לדוגמה” (Load sample grades) to review an import preview, choose rows, and use the grade save/replace button. Saved grades become hidden again until explicitly revealed. No GPA is calculated.
5. “שינוי מראה מידע־נט” (Mida-net appearance) provides a fictional appearance preview. Actual-site application and permission requests are disabled in demo mode.
6. Close the demo tab or use “איפוס הדגמה” (Reset demo) to discard demo changes.

Real file selection and paste editing are intentionally disabled in the demo. Use the sample buttons; the disabled file pickers are not a file-parser failure. System notifications and backup import/export are also disabled there. Demo links do not navigate to real course resources, and demo refresh does not synchronize a real account.

In the normal extension interface, local XLSX or UTF-8 CSV/TSV/text files can be previewed; saving an academic import requires an identified Moodle account and an explicit save action. Weekly timetable exports and dated meeting exports retain their different recurrence semantics. Grade import supports recognized table headers; no claim is made that every institutional grade export format is supported.

Live Moodle synchronization and the native Moodle header integration require an authorized Colman Moodle session. Optional Mida-net website styling requires explicit host permission and a matching portal page. The demo does not exercise these authenticated website flows. No student credentials or private academic exports are embedded in the package. The normal extension background service remains separate from demo mode.
```

ראיות: [`demo.html`](../moodle-local/demo.html), [`demo.js`](../moodle-local/demo.js), [`midanet-ui.js`](../moodle-local/midanet-ui.js), [`midanet-grades-ui.js`](../moodle-local/midanet-grades-ui.js), [`midanet-appearance-ui.js`](../moodle-local/midanet-appearance-ui.js), [`study-popup.js`](../moodle-local/study-popup.js).

## 8. מסלול ההחלפה של 4.7 הממתינה לפרסום — רק לאחר החלטה

המסלול הבא מותנה בכך שאותו פריט עדיין במצב מאושר שממתין לפרסום (`Staged`), ובהחלטה להחליף אותו ב־4.9.2 לאחר מענה לסעיף 1. אין לבצע אותו רק כדי להכין את הטקסטים.

1. פותחים את **הפריט הקיים** בדשבורד. בתפריט שלוש הנקודות בוחרים **Cancel publish** כדי להחזיר את החבילה הממתינה לטיוטה. פעולה זו מחייבת בדיקה מחדש. אין להשתמש ב־Unpublish עבור המסלול הזה.
2. באותו פריט: **Package → Upload New Package**, ובוחרים `Moodle_Focus_Chrome_Store_4.9.2.zip`. מוודאים שגרסת החבילה היא `0.4.9.2`, גבוהה מגרסת 4.7, ושהפריט ומזההו נשארו אותם פריט ומזהה.
3. מעדכנים את התיאור, מדיניות הפרטיות, נימוקי ההרשאות ומיפוי הנתונים לפי הקוד המוגש. שומרים כטיוטה ובודקים את השדות.
4. לאחר ההחלטה הסופית, לוחצים **Submit for Review**. בחלון האישור משאירים פרסום אוטומטי אחרי הבדיקה כבוי, אלא אם נבחר במפורש אחרת.
5. כשבדיקה מסתיימת באישור ובפרסום מושהה, מבצעים פרסום ידני רק בהחלטה נפרדת. בודקים בדשבורד את תוקף ה־Staged; התיעוד מציין חלון של עד 30 יום.

אם מצב הפריט שונה, המסלול הזה אינו תיאור של מצבו הנוכחי. למשל, ביטול בדיקה ממתינה הוא פעולה אחרת מביטול פרסום מושהה. [מקור: עדכון פריט בחנות — העלאת חבילה, פרסום מושהה וניהול פריט](https://developer.chrome.com/docs/webstore/update).

## 9. סיכום קטגוריות וראיות בקבצים

| קטגוריה מוצעת לסימון | ראיות ממוקדות בקוד |
| --- | --- |
| Personally identifiable information | [`focus-utils.js`](../moodle-local/focus-utils.js): `accountKey`; [`background.js`](../moodle-local/background.js): `snapshot.account`; [`study-core.js`](../moodle-local/study-core.js): `profiles`, `validateMidanet`, `validateMidanetGrades`. |
| Authentication information | [`collector.js`](../moodle-local/collector.js): `sessionKey`, `enrolled` ו־`credentials:'include'`; [`reader.js`](../moodle-local/reader.js): `readDoc`. טיפול זמני, ללא שדות לשמירת סיסמאות/עוגיות/מפתח הפעלה בגיבוי. |
| Web history | [`sync-content.js`](../moodle-local/sync-content.js): תצפית בדף מטלה שנפתח; [`background.js`](../moodle-local/background.js): `observe`, כתובת המטלה ו־`lastActivityAt`; [`study-core.js`](../moodle-local/study-core.js): `done[href]`, `pins[href]`, קישורי מטמון. |
| User activity | [`study-popup.js`](../moodle-local/study-popup.js): סימון מפורש ב־`resourceRow`; [`study-core.js`](../moodle-local/study-core.js): `setDone`, `progress`; [`popup.js`](../moodle-local/popup.js): `markLocal`, `renderTasks`; [`reader.js`](../moodle-local/reader.js): `tracked`, `assignmentDetail`. |
| Website content | [`reader.js`](../moodle-local/reader.js): כותרות, קישורים, טקסט אירועים ומטלות; [`collector.js`](../moodle-local/collector.js): מטמון אקדמי; [`study-core.js`](../moodle-local/study-core.js): פתקים ושדות ייבוא מאושרים; [`midanet-import.js`](../moodle-local/midanet-import.js) ו־[`midanet-grades.js`](../moodle-local/midanet-grades.js): פירוש הטבלאות. |

אין מימוש נוכחי לאיסוף הודעות אישיות, מיקום מכשיר, מידע רפואי או תשלומים. אין יומן כללי של פתיחת חומרים; יש סימוני למידה, קישורים ומצב מטלות כפי שפורטו. הקטגוריות מתארות טיפול אמיתי בנתונים גם כשהוא מקומי. שאלת ההצפנה במנוחה נשארת פתוחה ואינה נפתרת באמצעות בחירת הקטגוריות.
