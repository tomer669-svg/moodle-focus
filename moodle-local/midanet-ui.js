(() => {
'use strict';
const S = globalThis.MFStudy46;
const days = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
const portal = 'https://wwwi.colman.ac.il/yedion/fireflyweb.aspx';
const account = () => /^\d{1,15}$/.test(String(state.account || '')) ? String(state.account) : '';
const imported = () => S.forAccount(state.study46, state.account).midanet;
let draft = null;

function freshDraft() {
  const saved = imported();
  return {account: account(), text: '', preview: null, selected: new Set(), semester: '',
    startDate: saved.startDate || S.dayKey(new Date()), endDate: saved.endDate || '', label: saved.label || ''};
}
function currentDraft() {
  if (!draft || draft.account !== account()) draft = freshDraft();
  return draft;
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
function open() {
  if (globalThis.MF_DEMO || document.body.classList.contains('mf-workspace-page')) {
    globalThis.MFStudyUI46.open('midanet');
  } else {
    (globalThis.MFPlatform || chrome).tabs.create({url: (globalThis.MFPlatform || chrome).runtime.getURL('workspace.html')});
  }
}
function lessonRow(lesson) {
  const row = nodes('div', 'study-resource midanet-lesson');
  const body = nodes('div', 'study-resource-main');
  body.append(nodes('strong', '', lesson.title));
  const meta = nodes('div', 'muted');
  const time = nodes('bdi', '', lesson.time + '–' + lesson.end);
  time.dir = 'ltr';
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
  box.append(nodes('strong', '', (data.label || 'מערכת שעות ממידע־נט') + ' · ' + data.lessons.length + ' שיעורים שבועיים'),
    nodes('p', 'muted', 'לטווח ' + shortDate(data.startDate) + '–' + shortDate(data.endDate) +
      ' · יובא ב־' + stamp(new Date(data.importedAt))),
    nodes('p', 'muted', 'זהו עותק מקומי. שינוי במידע־נט יופיע כאן לאחר ייבוא חדש.'),
    b('ניהול הייבוא', open, 'study-action'));
  return box;
}
async function assertAccount(expected) {
  const cache = (await (globalThis.MFPlatform || chrome).storage.local.get('mfPopupCache4')).mfPopupCache4;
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
    const d = new Date(start);
    d.setDate(d.getDate() + (lesson.weekday - start.getDay() + 7) % 7);
    return S.dayKey(d);
  }).filter(date => date <= data.endDate).sort();
  return dates[0] || data.startDate;
}

function renderImport() {
  const data = currentDraft();
  const p = panel('ייבוא מערכת שעות ממידע־נט');
  p.append(nodes('p', '', 'העתק את טבלת מערכת השעות, כולל שורת הכותרות, מהאתר או מאקסל. אפשר גם לבחור קובץ CSV או TSV.'),
    nodes('p', 'muted', 'השיעורים יופיעו בבית, במערכת השעות ובלוח השנה. הייבוא נשמר במחשב ומשויך לחשבון Moodle הנוכחי.'),
    nodes('p', 'muted', 'קובצי Excel ‏(XLS/XLSX): פתח את הקובץ באקסל והעתק את התאים לכאן, או שמור כ־CSV UTF-8.'));
  const controls = nodes('div', 'quick');
  if (!globalThis.MF_DEMO) controls.append(b('פתיחת מידע־נט', () => (globalThis.MFPlatform || chrome).tabs.create({url: portal})));
  controls.append(b('טען טבלת דוגמה', () => {
    data.text = example();
    data.label = 'מערכת לדוגמה';
    const end = new Date(); end.setDate(end.getDate() + 90);
    data.startDate = S.dayKey(new Date()); data.endDate = S.dayKey(end);
    try { data.preview = globalThis.MFMidanetImport.parse(data.text); data.selected = new Set(data.preview.lessons.map(x => x.id)); data.semester = ''; render(); }
    catch (error) { status(error.message, 'warn'); }
  }));
  p.append(controls);
  if (!data.account) {
    p.append(nodes('div', 'notice', 'לפני הייבוא, סנכרן את חשבון Moodle שלך. כך מערכת השעות תישמר בחשבון המתאים.'));
    main.append(p);
    return;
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
  const previewHost = nodes('div', 'midanet-preview-host');
  const file = nodes('input', 'study-input');
  file.type = 'file'; file.accept = '.csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain';
  file.setAttribute('aria-label', 'בחירת קובץ מערכת שעות'); file.hidden = true;
  const choose = b('בחירת קובץ CSV / TSV', () => file.click()); choose.disabled = !!globalThis.MF_DEMO;
  const preview = b('הצגת תצוגה מקדימה', () => {
    error.textContent = '';
    try {
      if (data.account !== account()) throw Error('החשבון השתנה. פתח שוב את הייבוא.');
      data.preview = globalThis.MFMidanetImport.parse(data.text);
      data.selected = new Set(data.preview.lessons.map(x => x.id)); data.semester = '';
      drawPreview(previewHost, data);
      previewHost.scrollIntoView({block: 'start', behavior: 'smooth'});
    } catch (err) { data.preview = null; previewHost.replaceChildren(); error.textContent = err.message || 'לא ניתן לקרוא את הטבלה.'; }
  }, 'button primary');
  const actions = nodes('div', 'quick'); actions.append(preview, choose, file); p.append(actions, error);
  source.oninput = () => { data.text = source.value; data.preview = null; previewHost.replaceChildren(); error.textContent = ''; };
  file.onchange = async () => {
    error.textContent = '';
    try {
      const f = file.files[0]; if (!f) return;
      data.preview = null; data.selected = new Set(); previewHost.replaceChildren();
      if (!/\.(?:csv|tsv|txt)$/i.test(f.name)) throw Error('פתח את קובץ האקסל והעתק את התאים, או שמור אותו כ־CSV UTF-8.');
      if (f.size > 1024 * 1024) throw Error('הקובץ גדול מדי. בחר טבלת מערכת שעות בגודל של עד 1 MB.');
      let text;
      try { text = new TextDecoder('utf-8', {fatal: true}).decode(await f.arrayBuffer()); }
      catch { throw Error('יש לשמור את הקובץ כ־CSV UTF-8, או להעתיק את התאים ולהדביק כאן.'); }
      if (data !== currentDraft()) throw Error('החשבון השתנה. בחר את הקובץ מחדש.');
      data.text = text; source.value = text; data.preview = null; previewHost.replaceChildren(); preview.click();
    } catch (err) { error.textContent = err.message || 'לא ניתן לפתוח את הקובץ.'; }
    finally { file.value = ''; }
  };
  main.append(p, previewHost);
  if (data.preview) drawPreview(previewHost, data);
  const saved = imported();
  if (saved.lessons.length) {
    const management = panel('מערכת השעות השמורה');
    management.append(summary(), b('מחיקת מערכת השעות המיובאת', async () => {
      if (!confirm('למחוק את מערכת השעות שיובאה ממידע־נט? השיעורים האישיים ונתוני Moodle יישארו.')) return;
      try {
        const key = data.account; await assertAccount(key);
        state.study46 = await S.clearMidanet(key); draft = null; render();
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
  const p = panel('בדיקת השיעורים לפני שמירה');
  p.append(nodes('p', 'muted', result.lessons.length + ' שיעורים זוהו' + (result.duplicateCount ? ' · ' + result.duplicateCount + ' כפילויות הוסרו' : '') +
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
  if (semesters.length > 1) {
    const label = nodes('label', 'study-field'); label.append(nodes('span', '', 'בחירת סמסטר מתוך הטבלה'));
    const select = nodes('select', 'study-input'); select.setAttribute('aria-label', 'בחירת סמסטר מתוך הטבלה');
    for (const [value, text] of [['', 'כל השורות'], ...semesters.map(x => [x || '__empty', x || 'ללא ציון סמסטר'])]) {
      const option = nodes('option', '', text); option.value = value; select.append(option);
    }
    select.value = data.semester;
    select.onchange = () => {
      data.semester = select.value;
      data.selected = new Set(result.lessons.filter(x => !data.semester || (x.semester || '__empty') === data.semester).map(x => x.id));
      drawPreview(host, data);
    };
    label.append(select); p.append(label);
  }
  const visible = result.lessons.filter(x => !data.semester || (x.semester || '__empty') === data.semester);
  const list = nodes('div', 'midanet-preview-list');
  const count = nodes('p', 'midanet-count'); count.setAttribute('aria-live', 'polite');
  const saved = imported();
  const submit = nodes('button', 'button primary', saved.lessons.length ? 'החלפת מערכת השעות המיובאת' : 'שמירת מערכת השעות'); submit.type = 'submit';
  function refreshCount() { count.textContent = data.selected.size + ' שיעורים נבחרו'; submit.disabled = !data.selected.size; }
  visible.forEach(lesson => {
    const label = nodes('label', 'midanet-preview-row');
    const check = nodes('input', 'study-check'); check.type = 'checkbox'; check.checked = data.selected.has(lesson.id);
    check.setAttribute('aria-label', 'ייבוא ' + lesson.title + ' ביום ' + days[lesson.weekday] + ' בשעה ' + lesson.time);
    check.onchange = () => { if (check.checked) data.selected.add(lesson.id); else data.selected.delete(lesson.id); refreshCount(); };
    const body = nodes('div', 'study-resource-main'); body.append(nodes('strong', '', lesson.title));
    const details = nodes('div', 'muted');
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
  name.control.oninput = () => {data.label = name.control.value;};
  start.control.oninput = () => {data.startDate = start.control.value;};
  end.control.oninput = () => {data.endDate = end.control.value;};
  form.append(name.wrap, start.wrap, end.wrap,
    nodes('p', 'muted midanet-form-note', 'השיעורים יחזרו בכל שבוע רק בתוך הטווח שבחרת. ימי חופשה וביטולים אינם כלולים בטבלה ויש לבדוק אותם במידע־נט.'));
  if (saved.lessons.length) form.append(nodes('p', 'midanet-form-note', 'השמירה תחליף את ' + saved.lessons.length + ' השיעורים שיובאו קודם. השיעורים האישיים יישארו.'));
  const error = nodes('p', 'study-error'); error.setAttribute('role', 'alert');
  form.append(submit, error);
  form.onsubmit = async event => {
    event.preventDefault(); error.textContent = ''; submit.disabled = true;
    try {
      if (draft !== data || !data.preview) throw Error('הטבלה השתנתה. יש להציג תצוגה מקדימה מחדש.');
      if (!S.dayValid(start.control.value) || !S.dayValid(end.control.value) || start.control.value > end.control.value) throw Error('בחר טווח תאריכים תקין, מתחילת הסמסטר ועד סופו.');
      if ((new Date(end.control.value+'T12:00:00') - new Date(start.control.value+'T12:00:00')) / 86400000 > 732) throw Error('יש לבחור טווח של עד שנתיים.');
      const lessons = result.lessons.filter(x => data.selected.has(x.id));
      if (!lessons.length) throw Error('בחר לפחות שיעור אחד.');
      await assertAccount(data.account);
      const value = {lessons, startDate:start.control.value, endDate:end.control.value, label:name.control.value};
      state.study46 = await S.importMidanet(data.account, value);
      draft = null;
      globalThis.MFStudyUI46.open('schedule', firstDay(value));
      status('נשמרו ' + lessons.length + ' שיעורים ממידע־נט. אפשר לראות אותם גם בלוח השנה.', 'good');
    } catch (err) { error.textContent = err.message || 'לא ניתן לשמור. נסה שוב.'; refreshCount(); }
  };
  refreshCount(); p.append(form); host.append(p);
}

globalThis.MFMidanetUI = {open, render: renderImport, lessonRow, summary, example};
})();
