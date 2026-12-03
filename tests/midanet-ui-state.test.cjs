'use strict';
// These tests execute the shipped UI handlers against a tiny element tree. They
// verify state/async ordering, not browser rendering, accessibility, or layout.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const clone = value => value === undefined ? undefined : JSON.parse(JSON.stringify(value));
const source = file => fs.readFileSync(path.join(__dirname, '../moodle-local', file), 'utf8');
const ACCOUNT = '101';

class Element {
  constructor(tag, className = '', text) {
    this.tag = tag;
    this.className = className;
    this.children = [];
    this.attributes = {};
    this.value = '';
    this.checked = this.indeterminate = this.disabled = false;
    if (text != null) this.textContent = text;
  }
  set textContent(value) { this._text = String(value); this.children = []; }
  get textContent() { return (this._text || '') + this.children.map(child => child.textContent).join(''); }
  setAttribute(key, value) { this.attributes[key] = String(value); }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this._text = ''; this.children = children; }
  scrollIntoView() {}
  click() { if (!this.disabled) return this.onclick?.({preventDefault() {}}); }
}

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return {promise, resolve, reject};
}
const flush = async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); };
const rows = (items = [['א', 'קורס בדיקה ראשון']]) => [
  'סמסטר\tקוד קורס\tשם הקורס\tיום ושעות\tחדר',
  ...items.map(([semester, title], i) => `${semester}\t000${i + 1}\t${title}\tיום ראשון 09:00 - 10:30\tחדר לדוגמה`),
].join('\n');
const bytes = text => new TextEncoder().encode(text).buffer;

function harness(initialAccount = ACCOUNT) {
  let stored = {mfPopupCache4: {account: initialAccount}};
  let cacheGate = null, writeGate = null;
  const writes = [], opened = [], messages = [], openedTabs = [], refreshes = [];
  const state = {account: initialAccount, study46: null};
  const main = new Element('main');
  const nodes = (tag, className = '', text) => new Element(tag, className, text);
  const local = {
    async get(keys) {
      if (keys === 'mfPopupCache4' && cacheGate) {
        const gate = cacheGate;
        cacheGate = null;
        return gate.promise;
      }
      const names = typeof keys === 'string' ? [keys] : keys;
      return Object.fromEntries(names.map(key => [key, clone(stored[key])]));
    },
    async set(values) {
      writes.push(clone(values));
      if (writeGate) { const gate = writeGate; writeGate = null; await gate.promise; }
      stored = {...stored, ...clone(values)};
    },
  };
  let context;
  function render() { main.replaceChildren(); context.MFMidanetUI.render(); }
  context = vm.createContext({
    URL, Date, TextEncoder, TextDecoder, console, state, main, nodes, render,
    MFPlatform: {storage: {local}, tabs: {async create(options) {openedTabs.push(clone(options));}}, runtime: {getURL: value => value}},
    refresh: async force => {refreshes.push(force);},
    document: {body: {classList: {contains: value => value === 'mf-workspace-page'}}, createTextNode: text => nodes('#text', '', text)},
    b(text, fn, className = 'button') { const button = nodes('button', className, text); button.onclick = fn; return button; },
    panel(title) { const panel = nodes('section', 'panel'); panel.append(nodes('h2', '', title)); return panel; },
    empty: text => nodes('div', 'empty', text),
    dateFmt: value => value.toISOString().slice(0, 10),
    stamp: value => value.toISOString(),
    confirm: () => true,
    status: (...values) => messages.push(values),
    go(tab) { state.tab = tab; render(); },
    goToCalendar(date) { state.tab = 'calendar'; opened.push(['calendar', date]); main.replaceChildren(); },
    MFStudyUI46: {open: (...values) => opened.push(values), nextImportedDate: () => ''},
    MFMidanetXlsx: {async parse() { throw Error('Spreadsheet parser not configured in this state test'); }},
  });
  for (const name of ['study-core.js', 'midanet-import.js', 'midanet-ui.js']) vm.runInContext(source(name), context, {filename: name});
  state.study46 = context.MFStudy46.normalize(null);
  render();
  const walk = (node = main) => [node, ...node.children.flatMap(child => walk(child))];
  const all = predicate => walk().filter(predicate);
  const find = predicate => { const result = all(predicate); assert.equal(result.length, 1, 'expected one matching element'); return result[0]; };
  const label = text => find(node => node.attributes['aria-label'] === text);
  const button = text => find(node => node.tag === 'button' && node.textContent === text);
  const hasClass = (node, name) => node.className.split(' ').includes(name);
  const byClass = name => all(node => hasClass(node, name));
  function paste(text, preview = true) {
    const input = label('טבלת מערכת השעות');
    input.value = text; input.oninput();
    if (preview) button('הצגת תצוגה מקדימה').click();
  }
  function check(text, checked) { const node = label(text); node.checked = checked; node.onchange(); }
  function fill(text, value) { const node = label(text); node.value = value; node.oninput?.(); }
  function upload(name, read) {
    const input = label('בחירת קובץ מערכת שעות');
    input.files = [{name, size: 100, arrayBuffer: read}];
    return input.onchange();
  }
  function form() { const list = byClass('midanet-import-form'); assert.equal(list.length, 1); return list[0]; }
  function submit() { return form().onsubmit({preventDefault() {}}); }
  function validDates() { fill('תחילת הטווח', '2030-01-01'); fill('סיום הטווח', '2030-05-01'); }
  return {context, state, main, render, label, button, byClass, paste, check, fill, upload, form, submit, validDates,
    writes, opened, messages, openedTabs, refreshes,
    saved: () => clone(stored),
    profile: account => clone(context.MFStudy46.forAccount(stored.mfStudy46, account)),
    delayAccountRead() { const gate = deferred(); cacheGate = gate; return gate; },
    delayNextWrite() { const gate = deferred(); writeGate = gate; return gate; },
    switchAccount(account) { state.account = account; stored.mfPopupCache4.account = account; render(); },
  };
}

test('an unidentified account can choose and preview a timetable while saving stays blocked', async () => {
  const h = harness(null);
  const choose = h.button('בחירת קובץ Excel / CSV / TSV');
  assert.equal(choose.disabled, false);
  let clicked = false; h.label('בחירת קובץ מערכת שעות').onclick = () => {clicked = true;};
  choose.click(); assert.equal(clicked, true);
  h.paste(rows()); h.validDates();
  assert.equal(h.byClass('midanet-preview-row').length, 1);
  assert.equal(h.button('שמירת מערכת השעות').disabled, true);
  await h.submit(); assert.equal(h.writes.length, 0);
  assert.match(h.main.textContent, /חשבון Moodle עדיין לא זוהה/);
  await h.upload('fictional.csv', async () => bytes(rows([['א', 'קורס מקובץ פיקטיבי']])));
  assert.match(h.byClass('midanet-preview-row')[0].textContent, /קורס מקובץ פיקטיבי/);
  assert.equal(h.button('שמירת מערכת השעות').disabled, true);
  await h.submit(); assert.equal(h.writes.length, 0);
  assert.equal(h.profile(null).midanet.lessons.length, 0);
});

test('unidentified timetable recovery opens Moodle and requests a fresh sync', async () => {
  const h = harness(null);
  await h.button('פתיחת Moodle').click();
  await h.button('זיהוי החשבון מחדש').click();
  assert.deepEqual(h.openedTabs, [{url:'https://moodle.colman.ac.il/my/'}]);
  assert.deepEqual(h.refreshes, [true]);
  assert.equal(h.writes.length, 0);
});

test('identification discards an unbound timetable preview and requires a new reviewed import', async () => {
  const h = harness(null); h.paste(rows()); h.validDates();
  const oldForm = h.form();
  h.switchAccount(ACCOUNT);
  assert.equal(h.byClass('midanet-preview-row').length, 0);
  assert.equal(h.label('טבלת מערכת השעות').value, '');
  await oldForm.onsubmit({preventDefault() {}});
  assert.equal(h.writes.length, 0);
  h.paste(rows([['א', 'אישור בחשבון המזוהה']])); h.validDates();
  assert.equal(h.button('שמירת מערכת השעות').disabled, false);
  await h.submit();
  assert.equal(h.profile(ACCOUNT).midanet.lessons[0].title, 'אישור בחשבון המזוהה');
  assert.equal(h.profile(null).midanet.lessons.length, 0);
});

test('website appearance remains reachable when no Moodle account was identified', () => {
  const h = harness(null);
  let appearance = 0;
  h.context.MFMidanetAppearanceUI = {render() {appearance++;}};
  h.button('🎨 שינוי מראה מידע־נט').click();
  assert.equal(appearance, 1);
  assert.equal(h.writes.length, 0);
});

test('dated imports show source dates, derive selection bounds and save without weekly recurrence', async () => {
  const h = harness();
  h.paste(['תאריך ושעה\tכותרת\tכיתה',
    '07/01/2030 09:00 - 10:30\tמפגש פיקטיבי ראשון\tחדר לדוגמה',
    '14/01/2030 11:00 - 12:30\tמפגש פיקטיבי שני\tחדר לדוגמה'].join('\n'));
  assert.equal(h.byClass('midanet-count')[0].textContent, '2 מפגשים נבחרו');
  assert.match(h.byClass('midanet-preview-row')[0].textContent, /2030-01-07/);
  assert.equal(h.label('תחילת הטווח').value, '2030-01-07');
  assert.equal(h.label('סיום הטווח').value, '2030-01-14');
  assert.equal(h.label('תחילת הטווח').readOnly, true);
  assert.equal(h.label('סיום הטווח').readOnly, true);
  assert.match(h.main.textContent, /אין חזרה שבועית/);
  assert.doesNotMatch(h.main.textContent, /השיעורים יחזרו בכל שבוע/);
  const second = h.byClass('midanet-preview-row')[1].children[0];
  second.checked = false; second.onchange();
  assert.equal(h.label('סיום הטווח').value, '2030-01-07');
  // Date bounds come from the selected source rows even if a value is changed externally.
  h.label('סיום הטווח').value = '2030-12-31';
  await h.submit();
  const p = h.profile(ACCOUNT);
  assert.equal(p.midanet.lessons.length, 1);
  assert.equal(p.midanet.lessons[0].date, '2030-01-07');
  assert.equal(p.midanet.endDate, '2030-01-07');
  assert.deepEqual(h.opened, [['calendar','2030-01-07']]);
  assert.equal(h.context.MFStudy46.scheduleFor(p, [], new Date('2030-01-14T12:00:00')).length, 0);
});

test('multiple exact semester labels require explicit selection and can combine regular and annual labels', async () => {
  const h = harness();
  h.paste(rows([['א', 'דוגמה א1'], ['א', 'דוגמה א2'], ['שנתי א', 'דוגמה שנתית א'], ['שנתי ב', 'דוגמה שנתית ב']]));
  assert.equal(h.byClass('midanet-preview-row').length, 4);
  assert.equal(h.byClass('midanet-count')[0].textContent, '0 שיעורים נבחרו');
  assert.equal(h.button('שמירת מערכת השעות').disabled, true);
  h.check('בחירת סמסטר א', true);
  h.check('בחירת סמסטר שנתי א', true);
  assert.equal(h.byClass('midanet-count')[0].textContent, '3 שיעורים נבחרו');
  assert.equal(h.label('בחירת סמסטר שנתי ב').checked, false);
  h.validDates();
  await h.submit();
  assert.deepEqual(h.profile(ACCOUNT).midanet.lessons.map(item => item.semester), ['א', 'א', 'שנתי א']);
  assert.equal(h.opened[0][0], 'calendar');
});

test('group controls reflect partial selection and preserve deselections in other groups', () => {
  const h = harness();
  h.paste(rows([['א', 'דוגמה א1'], ['א', 'דוגמה א2'], ['שנתי א', 'דוגמה שנתית א'], ['שנתי ב', 'דוגמה שנתית ב']]));
  h.check('בחירת סמסטר א', true);
  h.check('ייבוא דוגמה א2 ביום ראשון בשעה 09:00', false);
  assert.equal(h.label('בחירת סמסטר א').indeterminate, true);
  assert.equal(h.label('בחירת סמסטר א').checked, false);
  h.check('בחירת סמסטר שנתי א', true);
  h.check('בחירת סמסטר שנתי ב', true);
  h.check('בחירת סמסטר שנתי ב', false);
  assert.equal(h.label('ייבוא דוגמה א2 ביום ראשון בשעה 09:00').checked, false);
  assert.equal(h.label('בחירת סמסטר א').indeterminate, true);
  assert.equal(h.byClass('midanet-count')[0].textContent, '2 שיעורים נבחרו');
});

test('one label keeps the straightforward all-selected preview', () => {
  const h = harness();
  h.paste(rows([['א', 'דוגמה א1'], ['א', 'דוגמה א2']]));
  assert.equal(h.byClass('midanet-semesters').length, 0);
  assert.equal(h.byClass('midanet-count')[0].textContent, '2 שיעורים נבחרו');
  assert.equal(h.button('שמירת מערכת השעות').disabled, false);
});

test('a slower earlier file cannot overwrite a later completed file', async () => {
  const h = harness(), slow = deferred();
  const oldRead = h.upload('older.csv', () => slow.promise);
  await h.upload('newer.csv', async () => bytes(rows([['א', 'קובץ חדש לדוגמה']])));
  assert.match(h.byClass('midanet-preview-row')[0].textContent, /קובץ חדש לדוגמה/);
  slow.resolve(bytes(rows([['א', 'קובץ קודם לדוגמה']])));
  await oldRead;
  assert.match(h.byClass('midanet-preview-row')[0].textContent, /קובץ חדש לדוגמה/);
  assert.match(h.label('טבלת מערכת השעות').value, /קובץ חדש לדוגמה/);
  assert.equal(h.writes.length, 0);
});

test('pasted text supersedes a pending file read', async () => {
  const h = harness(), slow = deferred();
  const oldRead = h.upload('pending.csv', () => slow.promise);
  h.paste(rows([['א', 'הדבקה חדשה לדוגמה']]));
  slow.resolve(bytes(rows([['א', 'קובץ קודם לדוגמה']])));
  await oldRead;
  assert.match(h.byClass('midanet-preview-row')[0].textContent, /הדבקה חדשה לדוגמה/);
  assert.match(h.label('טבלת מערכת השעות').value, /הדבקה חדשה לדוגמה/);
});

test('example data supersedes a pending file even though the editor is rerendered', async () => {
  const h = harness(), slow = deferred();
  const oldRead = h.upload('pending.csv', () => slow.promise);
  h.button('טען טבלת דוגמה').click();
  const exampleText = h.label('טבלת מערכת השעות').value;
  slow.resolve(bytes(rows([['א', 'קובץ קודם לדוגמה']])));
  await oldRead;
  assert.equal(h.label('טבלת מערכת השעות').value, exampleText);
  assert.equal(h.byClass('midanet-preview-row').length, 2);
});

test('a delayed XLSX parser result cannot replace newer pasted data', async () => {
  const h = harness(), parsed = deferred();
  let started = false;
  h.context.MFMidanetXlsx.parse = async () => { started = true; return parsed.promise; };
  const oldRead = h.upload('older.xlsx', async () => new ArrayBuffer(8));
  await flush();
  assert.equal(started, true);
  h.paste(rows([['א', 'הדבקה אחרי אקסל']]));
  parsed.resolve(h.context.MFMidanetImport.parse(rows([['א', 'תוצאת אקסל קודמת']])));
  await oldRead;
  assert.match(h.byClass('midanet-preview-row')[0].textContent, /הדבקה אחרי אקסל/);
});

test('a stale XLSX failure does not clear a newer successful preview or display an obsolete error', async () => {
  const h = harness(), parsed = deferred();
  h.context.MFMidanetXlsx.parse = async () => parsed.promise;
  const oldRead = h.upload('older.xlsx', async () => new ArrayBuffer(8));
  await flush();
  await h.upload('newer.csv', async () => bytes(rows([['א', 'קובץ חדש תקין']])));
  parsed.reject(Error('old spreadsheet error'));
  await oldRead;
  assert.match(h.byClass('midanet-preview-row')[0].textContent, /קובץ חדש תקין/);
  assert.ok(h.byClass('study-error').every(node => !node.textContent));
});

test('an XLSX preview is protected from an empty paste-preview action', async () => {
  const h = harness();
  h.context.MFMidanetXlsx.parse = async () => h.context.MFMidanetImport.parse(rows());
  await h.upload('example.xlsx', async () => new ArrayBuffer(8));
  assert.equal(h.byClass('midanet-preview-row').length, 1);
  assert.equal(h.label('טבלת מערכת השעות').value, '');
  assert.equal(h.button('הצגת תצוגה מקדימה').disabled, true);
  h.button('הצגת תצוגה מקדימה').click();
  assert.equal(h.byClass('midanet-preview-row').length, 1);
  h.paste(rows([['א', 'טקסט חדש']]), false);
  assert.equal(h.button('הצגת תצוגה מקדימה').disabled, false);
  assert.equal(h.byClass('midanet-preview-row').length, 0);
});

test('a rejected new file removes the earlier valid preview', async () => {
  const h = harness();
  h.paste(rows());
  assert.equal(h.byClass('midanet-import-form').length, 1);
  await h.upload('legacy.xls', async () => new ArrayBuffer(8));
  assert.equal(h.byClass('midanet-preview-row').length, 0);
  assert.equal(h.byClass('midanet-import-form').length, 0);
  assert.match(h.byClass('study-error')[0].textContent, /XLS/);
});

test('account changes invalidate the receiver of an outstanding file read', async () => {
  const h = harness(), slow = deferred();
  const oldRead = h.upload('pending.csv', () => slow.promise);
  h.switchAccount('202');
  slow.resolve(bytes(rows()));
  await oldRead;
  assert.equal(h.byClass('midanet-preview-row').length, 0);
  assert.equal(h.label('טבלת מערכת השעות').value, '');
  assert.equal(h.writes.length, 0);
});

test('a source change during the asynchronous account check cancels the pending save', async () => {
  const h = harness();
  h.paste(rows([['א', 'מקור ראשון']]));
  h.validDates();
  const accountRead = h.delayAccountRead();
  const save = h.submit();
  h.paste(rows([['א', 'מקור חדש']]));
  accountRead.resolve({mfPopupCache4: {account: ACCOUNT}});
  await save;
  assert.equal(h.writes.length, 0);
  assert.equal(h.opened.length, 0);
  assert.match(h.byClass('midanet-preview-row')[0].textContent, /מקור חדש/);
});

test('a detached old form cannot save after its preview has been replaced', async () => {
  const h = harness();
  h.paste(rows([['א', 'מקור ראשון']]));
  h.validDates();
  const oldForm = h.form();
  h.paste(rows([['א', 'מקור חדש']]));
  await oldForm.onsubmit({preventDefault() {}});
  assert.equal(h.writes.length, 0);
  assert.equal(h.opened.length, 0);
  assert.match(h.byClass('midanet-preview-row')[0].textContent, /מקור חדש/);
});

test('changing account while save awaits storage validation leaves both accounts unchanged', async () => {
  const h = harness();
  h.paste(rows());
  h.validDates();
  const accountRead = h.delayAccountRead();
  const save = h.submit();
  h.switchAccount('202');
  accountRead.resolve({mfPopupCache4: {account: '202'}});
  await save;
  assert.equal(h.writes.length, 0);
  assert.equal(h.opened.length, 0);
  assert.deepEqual(h.profile(ACCOUNT).midanet.lessons, []);
  assert.deepEqual(h.profile('202').midanet.lessons, []);
});

test('an account switch during an already-started save does not navigate or announce success in the new account', async () => {
  const h = harness();
  h.paste(rows()); h.validDates();
  const write = h.delayNextWrite(), save = h.submit();
  for (let i = 0; i < 8 && !h.writes.length; i++) await flush();
  assert.equal(h.writes.length, 1);
  h.switchAccount('202');
  write.resolve();
  await save;
  assert.equal(h.profile(ACCOUNT).midanet.lessons.length, 1);
  assert.equal(h.profile('202').midanet.lessons.length, 0);
  assert.equal(h.opened.length, 0);
  assert.equal(h.messages.length, 0);
  assert.equal(h.label('טבלת מערכת השעות').value, '');
});

test('a newer source remains in the editor when an older save completes', async () => {
  const h = harness();
  h.paste(rows([['א', 'מקור שנשמר']])); h.validDates();
  const write = h.delayNextWrite(), save = h.submit();
  for (let i = 0; i < 8 && !h.writes.length; i++) await flush();
  assert.equal(h.writes.length, 1);
  h.paste(rows([['א', 'מקור חדש לעריכה']]));
  write.resolve();
  await save;
  assert.equal(h.profile(ACCOUNT).midanet.lessons[0].title, 'מקור שנשמר');
  assert.match(h.byClass('midanet-preview-row')[0].textContent, /מקור חדש לעריכה/);
  assert.equal(h.opened.length, 0);
  assert.equal(h.messages.length, 0);
});

test('an already-started delete does not report deletion for a different account after a switch', async () => {
  const h = harness();
  h.paste(rows()); h.validDates(); await h.submit();
  h.render();
  const messagesBefore = h.messages.length;
  const write = h.delayNextWrite();
  const remove = h.button('מחיקת מערכת השעות המיובאת').click();
  for (let i = 0; i < 8 && h.writes.length < 2; i++) await flush();
  assert.equal(h.writes.length, 2);
  h.switchAccount('202');
  write.resolve();
  await remove;
  assert.equal(h.profile(ACCOUNT).midanet.lessons.length, 0);
  assert.equal(h.profile('202').midanet.lessons.length, 0);
  assert.equal(h.messages.length, messagesBefore);
});

test('vault lock discards a timetable draft and prevents a late file read from restoring it', async () => {
  const h = harness(), pending = deferred();
  const read = h.upload('fictional.csv', () => pending.promise);
  h.context.MFMidanetUI.hide();
  h.state.account = null;
  h.main.replaceChildren();
  pending.resolve(bytes(rows([['א', 'טיוטה פיקטיבית שננעלה']])));
  await read;
  assert.equal(h.main.textContent, '');
  assert.equal(h.writes.length, 0);
  h.state.account = ACCOUNT; h.render();
  assert.equal(h.label('טבלת מערכת השעות').value, '');
  assert.equal(h.byClass('midanet-preview-row').length, 0);
});

test('a completed timetable save cannot repopulate UI state after the vault lock cleared it', async () => {
  const h = harness(); h.paste(rows()); h.validDates();
  const gate = h.delayNextWrite();
  const save = h.submit();
  for (let i = 0; i < 20 && !h.writes.length; i++) await flush();
  assert.equal(h.writes.length, 1);
  h.context.MFMidanetUI.hide();
  h.state.account = null; h.state.study46 = null; h.main.replaceChildren();
  gate.resolve(); await save;
  assert.equal(h.state.study46, null);
  assert.equal(h.main.textContent, '');
  assert.equal(h.opened.length, 0);
});
