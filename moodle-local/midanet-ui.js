(() => {
'use strict';
const S = globalThis.MFStudy46;
const days = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
const portal = 'https://wwwi.colman.ac.il/yedion/fireflyweb.aspx';
const account = () => /^\d{1,15}$/.test(String(state.account || '')) ? String(state.account) : '';
const imported = () => S.forAccount(state.study46, state.account).midanet;
let draft = null;
let section = 'schedule';
function hide() {
  if (draft) {
    invalidate(draft); draft.text = ''; draft.label = ''; draft.account = '';
    draft.startDate = ''; draft.endDate = '';
  }
  draft = null;
  globalThis.MFMidanetGradesUI?.hide();
}
try {
  const requested = new URLSearchParams(location.search).get('midanet');
  if (['schedule', 'grades', 'appearance'].includes(requested)) section = requested;
} catch {}

function freshDraft() {
  const saved = imported();
  return {account: account(), text: '', preview: null, selected: new Set(), revision: 0, sourceNote: '',
    startDate: saved.startDate || S.dayKey(new Date()), endDate: saved.endDate || '', label: saved.label || ''};
}
function currentDraft() {
  if (!draft || draft.account !== account()) draft = freshDraft();
  return draft;
}
function invalidate(data) {
  data.revision++;
  data.preview = null;
  data.selected = new Set();
  data.sourceNote = '';
}
function acceptPreview(data, result) {
  data.preview = result;
  // Several export labels can belong to different terms. Selection must be
  // explicit before applying one date range to all imported lessons.
  const semesters = new Set(result.lessons.map(lesson => lesson.semester));
  data.selected = new Set(semesters.size > 1 ? [] : result.lessons.map(lesson => lesson.id));
  if (datedOnly(result.lessons)) {
    const dates = result.lessons.map(lesson => lesson.date).sort();
    data.startDate = dates[0]; data.endDate = dates[dates.length - 1];
  }
}
function field(label, type, value) {
  const wrap = nodes('label', 'study-field');
  const control = nodes('input', 'study-input');
  control.type = type;
  control.value = value;
  control.setAttribute('aria-label', label);
  wrap.append(nodes('span', '', label), control);
  return {wrap, control};
}
function shortDate(value) { return dateFmt(new Date(value + 'T12:00:00')); }
const datedOnly = lessons => lessons.length > 0 && lessons.every(lesson => S.dayValid(lesson.date));
function countLabel(lessons) {
  const dated = lessons.filter(lesson => S.dayValid(lesson.date)).length;
  return lessons.length + (dated === lessons.length ? ' מפגשים מתוארכים' : dated ? ' שיעורים ומפגשים' : ' שיעורים שבועיים');
}
function open(requested = 'schedule') {
  section = ['schedule', 'grades', 'appearance'].includes(requested) ? requested : 'schedule';
  if (section !== 'grades') globalThis.MFMidanetGradesUI?.hide();
  if (globalThis.MF_DEMO || document.body.classList.contains('mf-workspace-page')) {
    go('midanet');
  } else {
    globalThis.MFPlatform.tabs.create({url: globalThis.MFPlatform.runtime.getURL('workspace.html') + '?midanet=' + section});
  }
}
function renderHub() {
  const p = panel('מידע־נט במרכז הלמידה');
  p.append(nodes('p', '', 'מערכת שעות וציונים מגיעים לכאן באמצעות ייבוא קובץ. כפתור סנכרון Moodle מעדכן את נתוני Moodle בלבד.'),
    nodes('p', 'muted', 'פתיחת מידע־נט מאפשרת להוריד דוחות ולהשתמש באתר הרשמי; היא אינה מעבירה את הנתונים לתוסף.'));
  const nav = nodes('div', 'study-nav midanet-hub-nav');
  for (const [key, label] of [['schedule', 'ייבוא מערכת שעות'], ['grades', 'הציונים שלי'], ['appearance', '🎨 שינוי מראה מידע־נט']]) {
    const button = b(label, () => {
      if (section === 'grades' && key !== 'grades') globalThis.MFMidanetGradesUI?.hide();
      section = key; render();
    }, 'study-action' + (section === key ? ' active' : ''));
    button.setAttribute('aria-pressed', String(section === key)); nav.append(button);
  }
  p.append(nav);
  if (!globalThis.MF_DEMO && !document.body.classList.contains('mf-workspace-page'))
    p.append(b('פתיחת מרכז מידע־נט בלשונית מלאה', () => open(section)));
  main.append(p);
  if (section === 'grades') globalThis.MFMidanetGradesUI.render();
  else if (section === 'appearance') globalThis.MFMidanetAppearanceUI.render();
  else renderImport();
}
function lessonRow(lesson) {
  const row = nodes('div', 'study-resource midanet-lesson');
  const body = nodes('div', 'study-resource-main');
  body.append(nodes('strong', '', lesson.title));
  const meta = nodes('div', 'muted');
  const time = nodes('bdi', '', lesson.time + '–' + lesson.end);
  time.dir = 'ltr';
  if (lesson.date) meta.append(document.createTextNode(shortDate(lesson.date) + ' · '));
  meta.append(time, document.createTextNode(' · ' + [lesson.room, lesson.campus, lesson.lecturer,
    lesson.courseCode ? 'קוד ' + lesson.courseCode : '', lesson.semester ? 'סמסטר ' + lesson.semester : ''].filter(Boolean).join(' · ')));
  body.append(meta, nodes('div', 'midanet-source', 'מידע־נט · עותק מיובא'));
  row.append(body);
  return row;
}
function summary() {
  const data = imported();
  if (!data.lessons.length) return null;
  const box = nodes('div', 'midanet-summary');
  box.append(nodes('strong', '', (data.label || 'מערכת שעות ממידע־נט') + ' · ' + countLabel(data.lessons)),
    nodes('p', 'muted', 'לטווח ' + shortDate(data.startDate) + '–' + shortDate(data.endDate) +
      ' · יובא ב־' + stamp(new Date(data.importedAt))),
    nodes('p', 'muted', 'זהו עותק מקומי. שינוי במידע־נט יופיע כאן לאחר ייבוא חדש.'),
    b('ניהול הייבוא', open, 'study-action'));
  box.append(b('פתיחת השיעורים ביומן', () => goToCalendar(globalThis.MFStudyUI46.nextImportedDate() || data.startDate), 'study-action'));
  return box;
}
async function assertAccount(expected) {
  if (!expected) throw Error('חשבון Moodle עדיין לא זוהה. יש לזהות את החשבון ולטעון שוב את הטבלה לפני השמירה.');
  const cache = (await globalThis.MFPlatform.storage.local.get('mfPopupCache4')).mfPopupCache4;
  if (!expected || account() !== expected || String(cache?.account || '') !== expected) {
    draft = null;
    throw Error('חשבון Moodle השתנה. פתח שוב את הייבוא ובדוק את התצוגה המקדימה עבור החשבון הנוכחי.');
  }
}
function example() {
  return ['סמסטר\tקוד קורס\tשם הקורס\tשם המרצה\tיום ושעות\tחדר\tאתר',
    'א\t009101\tחשיבה יצירתית לדוגמה\tמרצה לדוגמה\tיום ראשון 09:00 - 10:30\tא101\tקמפוס לדוגמה',
    'א\t009102\tמבוא לנתונים לדוגמה\tמרצה לדוגמה\tיום רביעי 14:00 - 15:30\tב202\tקמפוס לדוגמה'].join('\n');
}
function firstDay(data) {
  const start = new Date(data.startDate + 'T12:00:00');
  const dates = data.lessons.map(lesson => {
    if (lesson.date) return lesson.date;
    const d = new Date(start);
    d.setDate(d.getDate() + (lesson.weekday - start.getDay() + 7) % 7);
    return S.dayKey(d);
  }).filter(date => date >= data.startDate && date <= data.endDate).sort();
  return dates[0] || data.startDate;
}

function renderImport() {
  const data = currentDraft();
  const p = panel('ייבוא מערכת שעות ממידע־נט');
  p.append(nodes('p', '', 'בחר את קובץ האקסל (XLSX) שהורדת ממידע־נט. אפשר גם להדביק טבלה עם כותרות או לבחור קובץ CSV / TSV.'),
    nodes('p', 'muted', 'השיעורים יופיעו בבית, במערכת השעות ובלוח השנה. הייבוא נשמר במחשב ומשויך לחשבון Moodle הנוכחי.'),
    nodes('p', 'muted', 'לקובצי XLS ישנים: פתח באקסל ושמור כ־XLSX, או העתק את התאים והדבק כאן.'));
  const steps = nodes('ol', 'midanet-steps');
  ['במידע־נט: לחץ להפקת דו״ח אקסל ליד מערכת השעות. אפשר גם להוריד מתוך רשימת מערכת שעות.',
    'בחר כאן את הקובץ ובדוק את השיעורים בתצוגה המקדימה.',
    'סמן את המפגשים לשמירה. בדוח שבועי בחר גם סמסטרים וטווח; בדוח מתוארך התאריכים מגיעים מהקובץ.'].forEach(text => steps.append(nodes('li', '', text)));
  p.append(steps);
  const controls = nodes('div', 'quick');
  if (!globalThis.MF_DEMO) controls.append(b('פתיחת מידע־נט', () => globalThis.MFPlatform.tabs.create({url: portal})));
  controls.append(b('טען טבלת דוגמה', () => {
    invalidate(data);
    data.text = example();
    data.label = 'מערכת לדוגמה';
    const end = new Date(); end.setDate(end.getDate() + 90);
    data.startDate = S.dayKey(new Date()); data.endDate = S.dayKey(end);
    try { acceptPreview(data, globalThis.MFMidanetImport.parse(data.text)); render(); }
    catch (error) { status(error.message, 'warn'); }
  }));
  p.append(controls);
  if (!data.account) {
    p.append(nodes('div', 'notice', 'חשבון Moodle עדיין לא זוהה. אפשר לבחור קובץ ולבדוק את מערכת השעות כעת. לשמירה, פתח את Moodle כשהחשבון מחובר ולחץ על ״זיהוי החשבון מחדש״. לאחר הזיהוי יש לטעון שוב את הטבלה.'));
    if (!globalThis.MF_DEMO) {
      const recovery = nodes('div', 'quick');
      recovery.append(b('פתיחת Moodle', async () => {
        try {await globalThis.MFPlatform.tabs.create({url: 'https://moodle.colman.ac.il/my/'});}
        catch {status('לא ניתן לפתוח את Moodle כרגע. פתח את האתר הרשמי ונסה לזהות את החשבון מחדש.', 'warn');}
      }), b('זיהוי החשבון מחדש', async () => {
        try {await refresh(true);}
        catch {status('לא ניתן לזהות את החשבון כרגע. פתח את Moodle כשהחשבון מחובר ונסה שוב.', 'warn');}
      }));
      p.append(recovery);
    }
  }
  if (globalThis.MF_DEMO) p.append(nodes('div', 'notice', 'בהדגמה משתמשים בטבלת הדוגמה בלבד. השמירה זמנית ואינה משנה את החשבון האמיתי.'));
  const sourceLabel = nodes('label', 'study-field');
  sourceLabel.append(nodes('span', '', 'טבלת מערכת השעות'));
  const source = nodes('textarea', 'study-note midanet-paste');
  source.setAttribute('aria-label', 'טבלת מערכת השעות');
  source.placeholder = 'הדבק כאן את הכותרות והשורות מהטבלה…';
  source.rows = 6; source.maxLength = 1024 * 1024; source.value = data.text;
  source.readOnly = !!globalThis.MF_DEMO;
  sourceLabel.append(source); p.append(sourceLabel);
  const error = nodes('p', 'study-error'); error.setAttribute('role', 'alert');
  const sourceNote = nodes('p', 'muted'); sourceNote.setAttribute('role', 'status'); sourceNote.textContent = data.sourceNote;
  const previewHost = nodes('div', 'midanet-preview-host');
  const file = nodes('input', 'study-input');
  file.type = 'file'; file.accept = '.xlsx,.csv,.tsv,.txt,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,text/tab-separated-values,text/plain';
  file.setAttribute('aria-label', 'בחירת קובץ מערכת שעות'); file.hidden = true;
  const choose = b('בחירת קובץ Excel / CSV / TSV', () => file.click(), 'button primary'); choose.disabled = !!globalThis.MF_DEMO;
  const preview = b('הצגת תצוגה מקדימה', () => {
    error.textContent = '';
    invalidate(data); sourceNote.textContent = '';
    try {
      if (data.account !== account()) throw Error('החשבון השתנה. פתח שוב את הייבוא.');
      acceptPreview(data, globalThis.MFMidanetImport.parse(data.text));
      drawPreview(previewHost, data);
      previewHost.scrollIntoView({block: 'start', behavior: 'smooth'});
    } catch (err) { data.preview = null; previewHost.replaceChildren(); error.textContent = err.message || 'לא ניתן לקרוא את הטבלה.'; }
  }, 'button primary');
  preview.disabled = !data.text.trim();
  const actions = nodes('div', 'quick'); actions.append(choose, preview, file); p.append(actions, sourceNote, error);
  source.oninput = () => {
    invalidate(data); data.text = source.value;
    preview.disabled = !data.text.trim();
    previewHost.replaceChildren(); sourceNote.textContent = ''; error.textContent = '';
  };
  file.onchange = async () => {
    const f = file.files[0]; if (!f) return;
    invalidate(data);
    const revision = data.revision;
    const stillCurrent = () => draft === data && data.account === account() && data.revision === revision;
    data.text = ''; source.value = ''; preview.disabled = true; previewHost.replaceChildren();
    error.textContent = '';
    data.sourceNote = sourceNote.textContent = 'קורא את הקובץ…';
    try {
      const isXlsx = /\.xlsx$/i.test(f.name);
      if (!isXlsx && !/\.(?:csv|tsv|txt)$/i.test(f.name)) throw Error('בחר קובץ XLSX, CSV או TSV. לקובץ XLS ישן, שמור באקסל כ־XLSX או העתק את התאים.');
      const limit = (isXlsx ? 2 : 1) * 1024 * 1024;
      if (f.size > limit) throw Error('הקובץ גדול מדי. הגודל המרבי הוא ' + (isXlsx ? '2 MB לאקסל.' : '1 MB לטקסט.'));
      const bytes = await f.arrayBuffer();
      if (!stillCurrent()) return;
      let result;
      if (isXlsx) {
        result = await globalThis.MFMidanetXlsx.parse(bytes);
      } else {
        let text;
        try { text = new TextDecoder('utf-8', {fatal: true}).decode(bytes); }
        catch { throw Error('יש לשמור את הקובץ כ־CSV UTF-8, או להעתיק את התאים ולהדביק כאן.'); }
        if (!stillCurrent()) return;
        data.text = text; source.value = text; preview.disabled = !text.trim();
        result = globalThis.MFMidanetImport.parse(text);
      }
      if (!stillCurrent()) return;
      acceptPreview(data, result);
      data.sourceNote = sourceNote.textContent = isXlsx ? 'קובץ האקסל נקרא. בדוק את השיעורים ובחר מה לשמור.' : 'הקובץ נקרא. בדוק את השיעורים ובחר מה לשמור.';
      drawPreview(previewHost, data);
      previewHost.scrollIntoView({block: 'start', behavior: 'smooth'});
    } catch (err) {
      if (!stillCurrent()) return;
      data.sourceNote = sourceNote.textContent = '';
      error.textContent = err.message || 'לא ניתן לפתוח את הקובץ.';
    } finally { if (stillCurrent()) file.value = ''; }
  };
  main.append(p, previewHost);
  if (data.preview) drawPreview(previewHost, data);
  const saved = imported();
  if (saved.lessons.length) {
    const management = panel('מערכת השעות השמורה');
    management.append(summary(), b('מחיקת מערכת השעות המיובאת', async () => {
      if (!confirm('למחוק את מערכת השעות שיובאה ממידע־נט? השיעורים האישיים ונתוני Moodle יישארו.')) return;
      try {
        const key = data.account, revision = data.revision; await assertAccount(key);
        const next = await S.clearMidanet(key);
        if (draft !== data || account() !== key || data.revision !== revision) return;
        state.study46 = next;
        draft = null; render();
        status('מערכת השעות המיובאת נמחקה.', 'good');
      } catch (err) { status(err.message || 'לא ניתן למחוק כרגע.', 'warn'); }
    }));
    main.append(management);
  }
}

function drawPreview(host, data) {
  host.replaceChildren();
  const result = data.preview;
  if (!result) return;
  const dated = datedOnly(result.lessons);
  const p = panel('בדיקת השיעורים לפני שמירה');
  p.append(nodes('p', 'muted', result.lessons.length + (dated ? ' מפגשים מתוארכים זוהו' : ' שיעורים זוהו') + (result.duplicateCount ? ' · ' + result.duplicateCount + ' כפילויות הוסרו' : '') +
    '. רק הפריטים המסומנים יישמרו.'));
  if (result.issues.length) {
    const issues = nodes('details', 'midanet-issues'); issues.open = true;
    issues.append(nodes('summary', '', 'הערות לבדיקה (' + result.issues.length + ')'));
    const list = nodes('ul');
    result.issues.slice(0,25).forEach(issue => list.append(nodes('li', '', (issue.row ? 'שורה ' + issue.row + ': ' : '') + issue.message)));
    if (result.issues.length > 25) list.append(nodes('li', '', 'יש הערות נוספות. מומלץ לתקן את הטבלה ולבדוק שוב.'));
    issues.append(list); p.append(issues);
  }
  if (!result.lessons.length) {
    p.append(empty('לא זוהו שיעורים שניתן לשמור. בדוק את הכותרות והערות השורות.'));
    host.append(p); return;
  }
  const semesters = [...new Set(result.lessons.map(x => x.semester))];
  const groupControls = [];
  if (semesters.length > 1) {
    const groups = nodes('fieldset', 'midanet-semesters');
    groups.append(nodes('legend', '', 'בחירת סמסטרים לייבוא'),
      nodes('p', 'muted', 'הטבלה כוללת כמה סימוני סמסטר. בחר את הסימונים המתאימים למערכת הרצויה; אפשר לבחור יותר מאחד.'));
    const choices = nodes('div', 'quick');
    for (const semester of semesters) {
      const lessons = result.lessons.filter(lesson => lesson.semester === semester);
      const label = nodes('label', 'midanet-semester');
      const check = nodes('input', 'study-check'); check.type = 'checkbox';
      check.setAttribute('aria-label', 'בחירת סמסטר ' + (semester || 'ללא ציון סמסטר'));
      check.onchange = () => {
        data.revision++;
        lessons.forEach(lesson => check.checked ? data.selected.add(lesson.id) : data.selected.delete(lesson.id));
        rowControls.forEach(({lesson, check: rowCheck}) => {rowCheck.checked = data.selected.has(lesson.id);});
        refreshCount();
      };
      groupControls.push({lessons, check});
      label.append(check, nodes('span', '', (semester || 'ללא ציון סמסטר') + ' (' + lessons.length + ')'));
      choices.append(label);
    }
    groups.append(choices); p.append(groups);
  }
  const rowControls = [];
  const list = nodes('div', 'midanet-preview-list');
  const count = nodes('p', 'midanet-count'); count.setAttribute('aria-live', 'polite');
  const saved = imported();
  const submit = nodes('button', 'button primary', saved.lessons.length ? 'החלפת מערכת השעות המיובאת' : 'שמירת מערכת השעות'); submit.type = 'submit';
  function refreshCount() {
    count.textContent = data.selected.size + (dated ? ' מפגשים נבחרו' : ' שיעורים נבחרו'); submit.disabled = !data.account || !data.selected.size;
    if (dated) {
      const dates = result.lessons.filter(lesson => data.selected.has(lesson.id)).map(lesson => lesson.date).sort();
      if (dates.length) {
        start.control.value = data.startDate = dates[0];
        end.control.value = data.endDate = dates[dates.length - 1];
      }
    }
    groupControls.forEach(({lessons, check}) => {
      const selected = lessons.filter(lesson => data.selected.has(lesson.id)).length;
      check.checked = selected === lessons.length;
      check.indeterminate = selected > 0 && selected < lessons.length;
    });
  }
  result.lessons.forEach(lesson => {
    const label = nodes('label', 'midanet-preview-row');
    const check = nodes('input', 'study-check'); check.type = 'checkbox'; check.checked = data.selected.has(lesson.id);
    check.setAttribute('aria-label', 'ייבוא ' + lesson.title + (lesson.date ? ' בתאריך ' + shortDate(lesson.date) : '') + ' ביום ' + days[lesson.weekday] + ' בשעה ' + lesson.time);
    check.onchange = () => { data.revision++; if (check.checked) data.selected.add(lesson.id); else data.selected.delete(lesson.id); refreshCount(); };
    rowControls.push({lesson, check});
    const body = nodes('div', 'study-resource-main'); body.append(nodes('strong', '', lesson.title));
    const details = nodes('div', 'muted');
    if (lesson.date) details.append(document.createTextNode(shortDate(lesson.date) + ' · '));
    details.append(document.createTextNode('יום ' + days[lesson.weekday] + ' · '));
    const time = nodes('bdi', '', lesson.time + '–' + lesson.end); time.dir = 'ltr'; details.append(time);
    const rest = [lesson.room, lesson.campus, lesson.lecturer, lesson.courseCode ? 'קוד ' + lesson.courseCode : '',
      lesson.semester ? 'סמסטר ' + lesson.semester : ''].filter(Boolean).join(' · ');
    if (rest) details.append(document.createTextNode(' · ' + rest));
    body.append(details); label.append(check, body); list.append(label);
  });
  p.append(list, count);
  const form = nodes('form', 'study-form midanet-import-form');
  const name = field('שם המערכת (אופציונלי)', 'text', data.label); name.control.maxLength = 80;
  const start = field('תחילת הטווח', 'date', data.startDate), end = field('סיום הטווח', 'date', data.endDate);
  start.control.required = end.control.required = true;
  start.control.readOnly = end.control.readOnly = dated;
  name.control.oninput = () => {data.label = name.control.value; data.revision++;};
  start.control.oninput = () => {data.startDate = start.control.value; data.revision++;};
  end.control.oninput = () => {data.endDate = end.control.value; data.revision++;};
  form.append(name.wrap, start.wrap, end.wrap,
    nodes('p', 'muted midanet-form-note', dated ? 'כל מפגש יופיע פעם אחת בתאריך שבקובץ. הטווח מתעדכן לפי המפגשים שסימנת; אין חזרה שבועית.' : 'אותו טווח תאריכים יחול על כל השיעורים שסימנת. השיעורים יחזרו בכל שבוע בתוך הטווח. ימי חופשה וביטולים יש לבדוק במידע־נט.'));
  if (saved.lessons.length) form.append(nodes('p', 'midanet-form-note', 'השמירה תחליף את ' + saved.lessons.length + ' השיעורים שיובאו קודם. השיעורים האישיים יישארו.'));
  const error = nodes('p', 'study-error'); error.setAttribute('role', 'alert');
  form.append(submit, error);
  form.onsubmit = async event => {
    event.preventDefault(); error.textContent = ''; submit.disabled = true;
    try {
      const revision = data.revision;
      if (draft !== data || data.preview !== result) throw Error('הטבלה השתנתה. יש להציג תצוגה מקדימה מחדש.');
      const lessons = result.lessons.filter(x => data.selected.has(x.id));
      if (!lessons.length) throw Error('בחר לפחות שיעור אחד.');
      const dates = dated ? lessons.map(lesson => lesson.date).sort() : [];
      const startDate = dated ? dates[0] : start.control.value, endDate = dated ? dates[dates.length - 1] : end.control.value;
      if (!S.dayValid(startDate) || !S.dayValid(endDate) || startDate > endDate) throw Error('בחר טווח תאריכים תקין, מתחילת הסמסטר ועד סופו.');
      if ((new Date(endDate+'T12:00:00') - new Date(startDate+'T12:00:00')) / 86400000 > 732) throw Error('יש לבחור טווח של עד שנתיים.');
      const value = {lessons, startDate, endDate, label:name.control.value};
      await assertAccount(data.account);
      if (draft !== data || data.preview !== result || data.revision !== revision) throw Error('הטבלה השתנתה. בדוק את התצוגה המקדימה לפני השמירה.');
      const next = await S.importMidanet(data.account, value);
      if (draft !== data || account() !== data.account || data.revision !== revision || data.preview !== result) return;
      state.study46 = next;
      draft = null;
      goToCalendar(globalThis.MFStudyUI46.nextImportedDate() || firstDay(value));
      status('נשמרו ' + lessons.length + (dated ? ' מפגשים' : ' שיעורים') + ' ממידע־נט. מוצג כעת היומן עם מערכת השעות המיובאת.', 'good');
    } catch (err) { error.textContent = err.message || 'לא ניתן לשמור. נסה שוב.'; refreshCount(); }
  };
  refreshCount(); p.append(form); host.append(p);
}

globalThis.MFMidanetUI = {open, render: renderHub, lessonRow, summary, example, hide};
})();
