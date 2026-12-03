(() => {
'use strict';
const S = globalThis.MFStudy46;
const account = () => /^\d{1,15}$/.test(String(state.account ?? '')) ? String(state.account) : '';
const imported = () => S.forAccount(state.study46, state.account).midanetGrades;
let draft = null, revealedAccount = '';

function platform() {
  if (globalThis.MF_DEMO && !globalThis.MFPlatform) throw Error('סביבת ההדגמה לא נטענה. יש לרענן את ההדגמה.');
  if(!globalThis.MFPlatform)throw Error('Secure storage is unavailable');
  return globalThis.MFPlatform;
}
function hide() {
  revealedAccount = '';
  if (draft) {draft.revision++; draft.text = ''; draft.sourceNote = ''; draft.label = ''; draft.account = ''; draft.preview = null; draft.selected.clear();}
  draft = null;
}
function currentDraft() {
  if (!draft || draft.account !== account()) {
    revealedAccount = '';
    draft = {account: account(), revision: 0, text: '', sourceNote: '', preview: null,
      selected: new Set(), label: imported().label || ''};
  }
  return draft;
}
function current(data, revision = data.revision, result) {
  return draft === data && account() === data.account && data.revision === revision &&
    (result === undefined || data.preview === result);
}
function invalidate(data) {
  data.revision++;
  data.preview = null; data.selected = new Set(); data.sourceNote = '';
}
function accept(data, result) {
  data.preview = result;
  data.selected = new Set(result.records.map(record => record.id));
}
async function assertAccount(expected) {
  if (!expected || account() !== expected) throw Error('חשבון Moodle השתנה. פתח שוב את מסך הציונים ובדוק את הייבוא.');
  const cache = (await platform().storage.local.get('mfPopupCache4')).mfPopupCache4;
  if (account() !== expected || String(cache?.account ?? '') !== expected)
    throw Error('חשבון Moodle השתנה. פתח שוב את מסך הציונים ובדוק את הייבוא.');
}
function example() {
  return ['שם הקורס\tקוד קורס\tסמסטר\tשנת לימודים\tציון\tנקודות זכות\tסטטוס\tמועד',
    'קורס יצירה לדוגמה\t009201\tא\tשנת הדגמה\t87\t2\tפורסם\tא',
    'מעבדת חשיבה לדוגמה\t009202\tא\tשנת הדגמה\t0\t3\tפורסם\tא',
    'סדנת מבוא לדוגמה\t009203\tא\tשנת הדגמה\tפטור\t\tפטור\t'].join('\n');
}
function gradeTable(records, selection) {
  const wrapper = nodes('div', 'midanet-grades-table-wrap'); wrapper.style.overflowX = 'auto';
  const table = nodes('table', 'midanet-grades-table'); table.style.minWidth = '760px';
  const head = nodes('thead'), heading = nodes('tr'), body = nodes('tbody');
  const columns = [['title','קורס'],['courseCode','קוד קורס'],['grade','ציון'],['semester','סמסטר'],
    ['year','שנה'],['credits','נקודות זכות'],['status','סטטוס במקור'],['attempt','מועד במקור']];
  for (const label of [...(selection ? ['ייבוא'] : []), ...columns.map(item => item[1])]) {
    const th = nodes('th', '', label); th.setAttribute('scope', 'col'); heading.append(th);
  }
  head.append(heading);
  for (const record of records) {
    const row = nodes('tr', 'midanet-grades-row');
    if (selection) {
      const cell = nodes('td'), check = nodes('input', 'study-check'); check.type = 'checkbox';
      check.checked = selection.data.selected.has(record.id);
      check.setAttribute('aria-label', 'ייבוא ציון: ' + record.title + ' · ' + record.courseCode + (record.attempt ? ' · מועד ' + record.attempt : ''));
      check.onchange = () => {
        selection.data.revision++;
        if (check.checked) selection.data.selected.add(record.id); else selection.data.selected.delete(record.id);
        selection.changed();
      };
      cell.append(check); row.append(cell);
    }
    for (const [key] of columns) {
      const cell = nodes('td'), value = record[key];
      const text = nodes('bdi', '', value === '' || value == null ? '—' : value); text.dir = 'auto';
      cell.append(text); row.append(cell);
    }
    body.append(row);
  }
  table.append(head, body); wrapper.append(table);
  return wrapper;
}
function savedPanel(data) {
  const saved = imported(), p = panel('הציונים השמורים'); p.className += ' midanet-grades-saved';
  if (!saved.records.length) {
    p.append(nodes('p', 'muted', 'עדיין לא נשמרו ציונים. אפשר לייבא טבלה ולבחור מה לשמור בתצוגה המקדימה.'));
    return p;
  }
  p.append(nodes('p', 'muted', saved.records.length + ' רשומות · יובא ב־' + stamp(new Date(saved.importedAt))));
  const shown = revealedAccount === data.account;
  const toggle = b(shown ? 'הסתרת הציונים השמורים' : 'חשיפת הציונים', () => {
    if (!current(data)) {hide(); render(); return;}
    revealedAccount = shown ? '' : data.account; render();
  });
  toggle.setAttribute('aria-expanded', String(shown)); p.append(toggle);
  if (shown) {
    if (saved.label) p.append(nodes('h3', '', saved.label));
    p.append(gradeTable(saved.records));
  }
  p.append(b('מחיקת הציונים המיובאים', async () => {
    const expected = data.account, revision = data.revision;
    if (!current(data, revision)) return;
    if (!confirm('למחוק את הציונים שיובאו לחשבון זה? מערכת השעות, הפתקים ונתוני Moodle יישארו.')) return;
    try {
      await assertAccount(expected);
      if (!current(data, revision)) return;
      const next = await S.clearMidanetGrades(expected);
      if (!current(data, revision)) return;
      state.study46 = next; hide(); render();
      status('הציונים המיובאים נמחקו.', 'good');
    } catch (error) {if (current(data, revision)) status(error.message || 'לא ניתן למחוק כרגע.', 'warn');}
  }));
  return p;
}
function drawPreview(host, data) {
  host.replaceChildren();
  const result = data.preview; if (!result) return;
  const p = panel('בדיקת הציונים לפני שמירה');
  p.append(nodes('p', 'muted', result.records.length + ' רשומות זוהו' + (result.duplicateCount ? ' · ' + result.duplicateCount + ' כפילויות הוסרו' : '') + '. רק הרשומות המסומנות יישמרו.'));
  if (result.issues.length) {
    const details = nodes('details', 'midanet-issues'); details.open = true;
    details.append(nodes('summary', '', 'הערות לבדיקה (' + result.issues.length + ')'));
    const list = nodes('ul');
    result.issues.slice(0,25).forEach(issue => list.append(nodes('li', '', (issue.row ? 'שורה ' + issue.row + ': ' : '') + issue.message)));
    if (result.issues.length > 25) list.append(nodes('li', '', 'יש הערות נוספות. מומלץ לתקן את הטבלה ולבדוק שוב.'));
    details.append(list); p.append(details);
  }
  if (!result.records.length) {
    p.append(nodes('p', 'muted', 'לא זוהו רשומות שניתן לשמור. בדוק את הכותרות והערות השורות.')); host.append(p); return;
  }
  const count = nodes('p', 'midanet-grades-count'); count.setAttribute('aria-live', 'polite');
  const saved = imported(), form = nodes('form', 'study-form midanet-grades-import-form');
  const submit = nodes('button', 'button primary', saved.records.length ? 'החלפת הציונים המיובאים' : 'שמירת הציונים'); submit.type = 'submit';
  let saving = false;
  const refreshCount = () => {count.textContent = data.selected.size + ' רשומות נבחרו'; submit.disabled = saving || !data.account || !data.selected.size;};
  p.append(gradeTable(result.records, {data, changed: refreshCount}), count);
  const label = nodes('label', 'study-field'), name = nodes('input', 'study-input');
  name.type = 'text'; name.maxLength = 120; name.value = data.label;
  name.setAttribute('aria-label', 'שם רשימת הציונים (אופציונלי)');
  name.oninput = () => {data.label = name.value; data.revision++;};
  label.append(nodes('span', '', 'שם הרשימה (אופציונלי)'), name); form.append(label);
  if (saved.records.length) form.append(nodes('p', 'muted midanet-form-note', 'השמירה תחליף את ' + saved.records.length + ' רשומות הציונים שיובאו קודם לחשבון זה.'));
  form.append(nodes('p', 'muted midanet-form-note', 'כל מועד ושנת לימודים נשמרים כפי שמופיעים בטבלה. הציונים המיובאים נכללים בגיבוי האישי.'));
  const error = nodes('p', 'study-error'); error.setAttribute('role', 'alert'); form.append(submit, error);
  form.onsubmit = async event => {
    event.preventDefault(); if (saving) return;
    const revision = data.revision;
    if (!current(data, revision, result)) return;
    saving = true; error.textContent = ''; refreshCount();
    try {
      if (!data.account) throw Error('חשבון Moodle עדיין לא זוהה. יש לזהות את החשבון ולטעון שוב את הטבלה לפני השמירה.');
      const records = result.records.filter(record => data.selected.has(record.id));
      if (!records.length) throw Error('בחר לפחות רשומה אחת.');
      const value = {records, label: name.value};
      await assertAccount(data.account);
      if (!current(data, revision, result)) return;
      const next = await S.importMidanetGrades(data.account, value);
      if (!current(data, revision, result)) return;
      state.study46 = next; hide(); render();
      status('נשמרו ' + records.length + ' רשומות ציונים. אפשר לחשוף אותן בלחיצה.', 'good');
    } catch (err) {if (current(data, revision, result)) error.textContent = err.message || 'לא ניתן לשמור כרגע.';}
    finally {saving = false; if (draft === data && data.preview === result && account() === data.account) refreshCount();}
  };
  refreshCount(); p.append(form); host.append(p);
}
function renderGrades() {
  const data = currentDraft();
  main.append(savedPanel(data));
  const p = panel('ייבוא ציונים');
  p.append(nodes('p', '', 'ייבוא מקומי של טבלת ציונים לחשבון Moodle הנוכחי. הציונים והמועדים מוצגים כפי שנכתבו בקובץ.'),
    nodes('p', 'muted', 'הפורמט נבדק על טבלאות לדוגמה. אם הכותרות אינן מזוהות, נדרש קובץ ייצוא או צילום של שורת הכותרות להתאמה.'),
    nodes('p', 'muted', 'הציונים נשמרים במחשב ונכללים בגיבוי האישי. התצוגה אינה מחשבת ממוצע.'));
  main.append(p);
  if (!data.account) {
    p.append(nodes('div', 'notice', 'חשבון Moodle עדיין לא זוהה. אפשר לבחור קובץ ולבדוק את הציונים כעת. לשמירה, פתח את Moodle כשהחשבון מחובר ולחץ על ״זיהוי החשבון מחדש״. לאחר הזיהוי יש לטעון שוב את הטבלה.'));
    if (!globalThis.MF_DEMO) {
      const recovery = nodes('div', 'quick');
      recovery.append(b('פתיחת Moodle', async () => {
        try {await platform().tabs.create({url:'https://moodle.colman.ac.il/my/'});}
        catch {status('לא ניתן לפתוח את Moodle כרגע. פתח את האתר הרשמי ונסה לזהות את החשבון מחדש.', 'warn');}
      }), b('זיהוי החשבון מחדש', async () => {
        try {await refresh(true);}
        catch {status('לא ניתן לזהות את החשבון כרגע. פתח את Moodle כשהחשבון מחובר ונסה שוב.', 'warn');}
      }));
      p.append(recovery);
    }
  }
  if (globalThis.MF_DEMO) p.append(nodes('div', 'notice', 'בהדגמה משתמשים בטבלת הדוגמה בלבד. הנתונים פיקטיביים והשמירה זמנית.'));
  p.append(b('טען ציונים לדוגמה', () => {
    if (!current(data)) return;
    invalidate(data); data.text = example(); data.label = 'ציונים לדוגמה';
    try {accept(data, globalThis.MFMidanetGrades.parse(data.text)); render();}
    catch (error) {status(error.message || 'לא ניתן לקרוא את הדוגמה.', 'warn');}
  }));
  const sourceLabel = nodes('label', 'study-field'), source = nodes('textarea', 'study-note midanet-paste');
  sourceLabel.append(nodes('span', '', 'טבלת הציונים'));
  source.rows = 5; source.maxLength = 1024 * 1024; source.value = data.text; source.readOnly = !!globalThis.MF_DEMO;
  source.setAttribute('aria-label', 'טבלת הציונים'); source.placeholder = 'הדבק טבלת ציונים כולל שורת הכותרות…';
  sourceLabel.append(source); p.append(sourceLabel);
  const previewHost = nodes('div', 'midanet-grades-preview-host');
  const sourceNote = nodes('p', 'muted', data.sourceNote); sourceNote.setAttribute('role', 'status');
  const error = nodes('p', 'study-error'); error.setAttribute('role', 'alert');
  const file = nodes('input', 'study-input'); file.type = 'file'; file.hidden = true;
  file.accept = '.xlsx,.csv,.tsv,.txt,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,text/tab-separated-values,text/plain';
  file.setAttribute('aria-label', 'בחירת קובץ ציונים');
  const choose = b('בחירת קובץ ציונים', () => file.click()); choose.disabled = !!globalThis.MF_DEMO;
  const preview = b('תצוגה מקדימה של הציונים', () => {
    if (!current(data)) return;
    invalidate(data); error.textContent = ''; sourceNote.textContent = '';
    try {accept(data, globalThis.MFMidanetGrades.parse(data.text)); drawPreview(previewHost, data); previewHost.scrollIntoView({block:'start'});}
    catch (err) {previewHost.replaceChildren(); error.textContent = err.message || 'לא ניתן לקרוא את הטבלה.';}
  }, 'button primary');
  preview.disabled = !data.text.trim();
  source.oninput = () => {
    if (globalThis.MF_DEMO || !current(data)) {source.value = data.text; return;}
    invalidate(data); data.text = source.value; preview.disabled = !data.text.trim();
    previewHost.replaceChildren(); sourceNote.textContent = ''; error.textContent = '';
  };
  file.onchange = async () => {
    if (globalThis.MF_DEMO || !current(data)) {file.value = ''; return;}
    const selected = file.files[0]; if (!selected) return;
    invalidate(data); const revision = data.revision;
    data.text = ''; source.value = ''; preview.disabled = true; previewHost.replaceChildren(); error.textContent = '';
    data.sourceNote = sourceNote.textContent = 'קורא את קובץ הציונים…';
    try {
      const xlsx = /\.xlsx$/i.test(selected.name);
      if (!xlsx && !/\.(?:csv|tsv|txt)$/i.test(selected.name)) throw Error('בחר XLSX, CSV או TSV. לקובץ XLS ישן: שמור באקסל כ־XLSX או העתק את התאים.');
      if (selected.size > (xlsx ? 2 : 1) * 1024 * 1024) throw Error('הקובץ גדול מדי. הגודל המרבי הוא ' + (xlsx ? '2 MB לאקסל.' : '1 MB לטקסט.'));
      const bytes = await selected.arrayBuffer(); if (!current(data, revision)) return;
      let result;
      if (xlsx) result = await globalThis.MFMidanetXlsx.parse(bytes, 'grades');
      else {
        let text;
        try {text = new TextDecoder('utf-8', {fatal:true}).decode(bytes);}
        catch {throw Error('יש לשמור כ־CSV UTF-8 או להעתיק ולהדביק את הטבלה.');}
        if (!current(data, revision)) return;
        data.text = text; source.value = text; preview.disabled = !text.trim();
        result = globalThis.MFMidanetGrades.parse(text);
      }
      if (!current(data, revision)) return;
      accept(data, result); data.sourceNote = sourceNote.textContent = 'הקובץ נקרא. בדוק את הציונים ובחר מה לשמור.';
      drawPreview(previewHost, data); previewHost.scrollIntoView({block:'start'});
    } catch (err) {
      if (!current(data, revision)) return;
      data.sourceNote = sourceNote.textContent = ''; error.textContent = err.message || 'לא ניתן לפתוח את הקובץ.';
    } finally {if (current(data, revision)) file.value = '';}
  };
  const actions = nodes('div', 'quick'); actions.append(choose, preview, file); p.append(actions, sourceNote, error);
  main.append(previewHost); if (data.preview) drawPreview(previewHost, data);
}

globalThis.MFMidanetGradesUI = {render:renderGrades, hide};
})();
