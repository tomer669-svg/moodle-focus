'use strict';
// Executes popup/study code with synthetic data and a minimal element tree.
// State and navigation checks only; this does not validate browser rendering.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const NativeDate = Date;
const fixedNow = new NativeDate('2030-01-01T10:00:00').getTime();
class TestDate extends NativeDate {
  constructor(...args) { super(...(args.length ? args : [fixedNow])); }
  static now() { return fixedNow; }
}
const clone = value => value === undefined ? undefined : JSON.parse(JSON.stringify(value));
const flush = async () => { for (let i = 0; i < 32; i++) await Promise.resolve(); };
class Element {
  constructor(tag) {
    this.tag = tag; this.children = []; this.attributes = {}; this.className = ''; this.dataset = {};
    this.value = ''; this.disabled = false; this.style = {setProperty() {}};
    this.classList = {contains: value => this.className.split(' ').includes(value)};
  }
  set textContent(value) { this._text = String(value); this.children = []; }
  get textContent() { return (this._text || '') + this.children.map(child => child.textContent).join(''); }
  append(...children) { this.children.push(...children); }
  prepend(...children) { this.children.unshift(...children); }
  replaceChildren(...children) { this._text = ''; this.children = children; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  querySelector() { return null; }
  click() { if (!this.disabled) return this.onclick?.({preventDefault() {}}); }
}
function imported(overrides = {}) {
  return {startDate: '2030-01-01', endDate: '2030-03-31', importedAt: fixedNow, label: 'מערכת פיקטיבית',
    lessons: [{id: 'fictional-lesson', title: 'קורס פיקטיבי', courseCode: '00001', semester: 'א',
      weekday: 1, time: '09:00', end: '11:00', room: 'כיתה לדוגמה', lecturer: '', campus: '', cid: null}], ...overrides};
}
function datedLesson(date, overrides = {}) {
  return {...imported().lessons[0], id: 'dated-' + date, date,
    weekday: new NativeDate(date + 'T12:00:00').getDay(), ...overrides};
}
async function harness(account = '101') {
  const ids = Object.fromEntries(['main', 'nav', 'sync', 'settings', 'demo', 'status'].map(id => [id, new Element(id)]));
  const body = new Element('body'), documentElement = new Element('html');
  const document = {getElementById: id => ids[id], createElement: tag => new Element(tag),
    createTextNode: text => { const node = new Element('#text'); node.textContent = text; return node; }, body, documentElement};
  let stored = {mfPopupCache4: {account, courses: [], events: [], at: fixedNow}, mfSyncState41: {phase: 'ready', at: fixedNow}};
  const listeners = [], runtimeMessages = [], counters = {hub: 0, open: 0};
  const context = vm.createContext({Date: TestDate, URL, Blob, document, console, setTimeout,
    matchMedia: () => ({matches: false, addEventListener() {}}),
    confirm: () => true,
    HOME: 'https://moodle.colman.ac.il/my/', ORIGIN: 'https://moodle.colman.ac.il',
    today: () => new TestDate('2030-01-01T00:00:00'), shortTitle: value => value,
    assignmentKey: () => null, combineAssignment: (a, b) => ({...a, ...b}),
    MFCourseView: {KEY: 'mfCourseView43', defaults: () => ({}), normalize: value => value || {}},
    MFFocus47: {courseTitle: value => value, MODE: 'mfFocusEnabled47', LEGACY: 'mfPreferencesV3', enabled: () => true},
    // This suite tests navigation after an explicit successful vault boot.
    // Gate, lock, and late-result behavior are covered by vault-ui.test.cjs.
    MFVaultUI: {async start() { return true; }, isUnlocked: () => true,
      token: () => 'unlocked-test-session', active: token => token === 'unlocked-test-session',
      clearTransient() {}, handleError: () => false},
    MFVaultClient: {async update(keys, transform) {
      const values = Object.fromEntries(keys.map(key => [key, clone(stored[key])])), patch = transform(values);
      stored = {...stored, ...clone(patch)}; return clone(patch);
    }},
    MFPlatform: {storage: {local: {
      async get(keys) { const names = typeof keys === 'string' ? [keys] : keys; return Object.fromEntries(names.map(key => [key, clone(stored[key])])); },
      async set(values) { stored = {...stored, ...clone(values)}; },
    }, onChanged: {addListener: listener => listeners.push(listener)}},
    runtime: {async sendMessage(message) { runtimeMessages.push(message); return {ok: true}; }, getURL: value => value},
    tabs: {async create() {}}, permissions: {async request() { return false; }}},
    MFMidanetUI: {
      render() { counters.hub++; const node = new Element('section'); node.textContent = 'מרכז מידע־נט לדוגמה'; ids.main.append(node); },
      open() { counters.open++; },
      lessonRow(lesson) { const node = new Element('div'); node.className = 'midanet-lesson'; node.textContent = lesson.title; return node; },
    },
  });
  for (const name of ['study-core.js', 'study-popup.js', 'popup.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../moodle-local', name), 'utf8'), context, {filename: name});
  }
  await flush();
  const state = vm.runInContext('state', context);
  const walk = node => [node, ...node.children.flatMap(walk)];
  const byClass = name => walk(ids.main).filter(node => node.className.split(' ').includes(name));
  const findButton = (text, node = ids.main) => {
    const found = walk(node).filter(item => item.tag === 'button' && (item.textContent === text || item.attributes['aria-label'] === text));
    assert.equal(found.length, 1, text); return found[0];
  };
  function setImported(data) {
    const value = context.MFStudy46.normalize({profiles: {'101': {midanet: data}}});
    stored.mfStudy46 = clone(value); state.study46 = value;
  }
  return {context, state, ids, counters, runtimeMessages, setImported, byClass, findButton,
    async emit(values) {
      const changes = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, {oldValue: clone(stored[key]), newValue: clone(value)}]));
      stored = {...stored, ...clone(values)};
      listeners.forEach(listener => listener(changes, 'local')); await flush();
    },
  };
}

test('Mida-net has a primary navigation tab and the legacy learning route reaches the same hub', async () => {
  const h = await harness();
  h.findButton('◈מידע־נט', h.ids.nav).click();
  assert.equal(h.state.tab, 'midanet');
  assert.equal(h.counters.hub, 1);
  h.context.MFStudyUI46.open('midanet');
  assert.equal(h.state.tab, 'midanet');
  assert.equal(h.counters.hub, 2);
});

test('home distinguishes Moodle sync from a missing imported timetable and offers its entry action', async () => {
  const h = await harness();
  assert.equal(h.ids.sync.textContent, 'סנכרון Moodle');
  assert.match(h.ids.status.textContent, /^Moodle · /);
  assert.match(h.ids.main.textContent, /טרם יובאה מערכת שעות ממידע־נט/);
  assert.match(h.ids.main.textContent, /סנכרון Moodle מעדכן קורסים ומטלות/);
  h.findButton('ייבוא מערכת שעות ממידע־נט').click();
  assert.equal(h.counters.open, 1);
});

test('a completed partial scan without identity shows recovery and still offers a local timetable preview', async () => {
  const h = await harness(null);
  await h.emit({mfSyncState41:{phase:'ready',failed:1,at:fixedNow}});
  assert.match(h.ids.status.textContent, /חשבון המשתמש לא זוהה/);
  assert.equal(h.ids.status.className, 'warn');
  assert.match(h.ids.main.textContent, /שמירה דורשת זיהוי חשבון/);
  h.findButton('בחירת קובץ מערכת שעות').click();
  assert.equal(h.counters.open, 1);
  await h.findButton('זיהוי החשבון מחדש').click();
  assert.deepEqual(clone(h.runtimeMessages.at(-1)), {type:'mfStart41',force:true,interactive:true});
  await h.emit({mfPopupCache4:{account:'101',courses:[],events:[],at:fixedNow+1}});
  assert.doesNotMatch(h.ids.status.textContent, /חשבון המשתמש לא זוהה/);
  assert.match(h.ids.main.textContent, /טרם יובאה מערכת שעות/);
});

test('import count and date range remain visible when today has no imported class', async () => {
  const h = await harness();
  h.setImported(imported({startDate: '2030-02-01', endDate: '2030-03-31'}));
  h.context.go('home');
  assert.match(h.ids.main.textContent, /1 שיעורים שבועיים ממידע־נט/);
  assert.match(h.ids.main.textContent, /טווח שמור:/);
  assert.match(h.ids.main.textContent, /מערכת השעות מתחילה/);
  assert.equal(h.byClass('midanet-lesson').length, 0);
  h.context.go('calendar');
  assert.match(h.ids.main.textContent, /1 שיעורים שבועיים ממידע־נט/);
  assert.match(h.ids.main.textContent, /מחוץ לטווח מערכת השעות/);
  assert.equal(h.byClass('midanet-lesson').length, 0);
});

test('goToCalendar updates both the month and selected Date, rejecting invalid inputs without mutation', async () => {
  const h = await harness();
  assert.equal(h.context.goToCalendar('2030-02-10'), true);
  assert.equal(h.state.tab, 'calendar');
  assert.equal(h.state.selected.getMonth(), 1);
  assert.equal(h.state.selected.getDate(), 10);
  assert.equal(h.state.month.getMonth(), 1);
  assert.equal(h.state.month.getDate(), 1);
  const before = [+h.state.selected, +h.state.month];
  for (const value of ['2030-02-31', 'invalid', null, new NativeDate(NaN)]) assert.equal(h.context.goToCalendar(value), false);
  assert.deepEqual([+h.state.selected, +h.state.month], before);
  assert.equal(h.context.goToCalendar(new NativeDate('2030-04-03T23:00:00')), true);
  assert.equal(h.state.selected.getDate(), 3);
});

test('month navigation changes selected details to a day in the displayed month', async () => {
  const h = await harness();
  h.context.goToCalendar('2030-01-31');
  h.findButton('החודש הבא').click();
  assert.equal(h.state.month.getMonth(), 1);
  assert.equal(h.state.selected.getMonth(), 1);
  assert.equal(h.state.selected.getDate(), 1);
  h.findButton('החודש הקודם').click();
  assert.equal(h.state.month.getMonth(), 0);
  assert.equal(h.state.selected.getMonth(), 0);
  assert.equal(h.state.selected.getDate(), 1);
});

test('next imported day respects term start/end and skips meetings that have ended today', async () => {
  const h = await harness(), ui = h.context.MFStudyUI46;
  h.setImported(imported());
  assert.equal(ui.nextImportedDate(new NativeDate('2030-01-01T10:00:00')), '2030-01-07');
  h.setImported(imported({startDate: '2030-02-01'}));
  assert.equal(ui.nextImportedDate(new NativeDate('2030-01-01T10:00:00')), '2030-02-04');
  assert.equal(ui.nextImportedDate(new NativeDate('2030-04-01T10:00:00')), '');
  const data = imported(); data.lessons[0].weekday = 2;
  h.setImported(data);
  assert.equal(ui.nextImportedDate(new NativeDate('2030-01-01T10:30:00')), '2030-01-01');
  assert.equal(ui.nextImportedDate(new NativeDate('2030-01-01T11:00:00')), '2030-01-08');
  data.endDate = '2030-01-05'; h.setImported(data);
  assert.equal(ui.nextImportedDate(new NativeDate('2030-01-01T11:00:00')), '');
});

test('dated meetings keep their exact future date and are bounded by the saved range', async () => {
  const h = await harness(), ui = h.context.MFStudyUI46;
  h.setImported(imported({lessons: [datedLesson('2030-01-16')]}));
  assert.equal(ui.nextImportedDate(new NativeDate('2030-01-01T10:00:00')), '2030-01-16');
  assert.equal(ui.nextImportedDate(new NativeDate('2030-01-17T10:00:00')), '');
  h.setImported(imported({startDate: '2030-02-01', endDate: '2030-02-20', lessons: [datedLesson('2030-02-20')]}));
  assert.equal(ui.nextImportedDate(new NativeDate('2030-01-01T10:00:00')), '2030-02-20');
  assert.equal(ui.nextImportedDate(new NativeDate('2030-02-20T10:30:00')), '2030-02-20');
  assert.equal(ui.nextImportedDate(new NativeDate('2030-02-21T10:00:00')), '');
});

test('an ended dated meeting is never rolled forward by a week', async () => {
  const h = await harness(), ui = h.context.MFStudyUI46;
  h.setImported(imported({lessons: [datedLesson('2030-01-01')]}));
  assert.equal(ui.nextImportedDate(new NativeDate('2030-01-01T10:30:00')), '2030-01-01');
  assert.equal(ui.nextImportedDate(new NativeDate('2030-01-01T11:00:00')), '');
  assert.equal(ui.nextImportedDate(new NativeDate('2030-01-08T10:00:00')), '');
});

test('mixed imports select the earliest remaining dated or recurring meeting', async () => {
  const h = await harness(), ui = h.context.MFStudyUI46;
  h.setImported(imported({lessons: [
    datedLesson('2030-01-01', {end: '09:30'}), datedLesson('2030-01-10'), imported().lessons[0],
  ]}));
  assert.equal(ui.nextImportedDate(new NativeDate('2030-01-01T10:00:00')), '2030-01-07');
  assert.equal(ui.nextImportedDate(new NativeDate('2030-01-07T12:00:00')), '2030-01-10');
  assert.equal(ui.nextImportedDate(new NativeDate('2030-01-10T12:00:00')), '2030-01-14');
});

test('import status distinguishes dated meetings from recurring lessons, including mixed imports', async () => {
  const h = await harness();
  h.setImported(imported({lessons: [datedLesson('2030-01-16'), datedLesson('2030-01-17')]}));
  h.context.go('home');
  assert.match(h.ids.main.textContent, /2 מפגשים מתוארכים ממידע־נט/);
  assert.doesNotMatch(h.ids.main.textContent, /שיעורים שבועיים/);
  h.setImported(imported({lessons: [datedLesson('2030-01-16'), datedLesson('2030-01-17'), imported().lessons[0]]}));
  h.context.go('calendar');
  assert.match(h.ids.main.textContent, /2 מפגשים מתוארכים ו־1 שיעורים שבועיים ממידע־נט/);
});

test('the upcoming-day action jumps directly to a visible imported class', async () => {
  const h = await harness();
  h.setImported(imported({startDate: '2030-02-01'}));
  h.context.go('home');
  h.findButton('יום הלימודים הקרוב בלוח השנה').click();
  assert.equal(h.state.tab, 'calendar');
  assert.equal(h.state.selected.getMonth(), 1);
  assert.equal(h.state.selected.getDate(), 4);
  assert.equal(h.byClass('midanet-lesson').length, 1);
});

test('dated calendar jump, grid counts and selected details show only the exact date', async () => {
  const h = await harness();
  h.setImported(imported({lessons: [datedLesson('2030-01-16')]}));
  h.context.go('home');
  assert.equal(h.byClass('midanet-lesson').length, 0);
  h.findButton('יום הלימודים הקרוב בלוח השנה').click();
  assert.equal(h.state.tab, 'calendar');
  assert.equal(h.state.selected.getMonth(), 0);
  assert.equal(h.state.selected.getDate(), 16);
  assert.equal(h.byClass('midanet-lesson').length, 1);
  const day = number => h.byClass('day').find(node => node.children[0]?.textContent === String(number));
  assert.match(day(16).attributes['aria-label'], / · 1 פריטים$/);
  assert.match(day(9).attributes['aria-label'], / · 0 פריטים$/);
  assert.match(day(23).attributes['aria-label'], / · 0 פריטים$/);
  day(23).click();
  assert.equal(h.state.selected.getDate(), 23);
  assert.equal(h.byClass('midanet-lesson').length, 0);
  assert.match(h.ids.main.textContent, /אין מועדים או שיעורים שמורים בתאריך הזה/);
});

test('same-account sync preserves the open hub while an account change redraws it', async () => {
  const h = await harness();
  h.context.go('midanet');
  const before = h.counters.hub;
  await h.emit({mfSyncState41: {phase: 'ready', at: fixedNow + 1}});
  assert.equal(h.counters.hub, before);
  await h.emit({mfPopupCache4: {account: '202', courses: [], events: [], at: fixedNow + 2}});
  assert.equal(h.state.account, '202');
  assert.equal(h.counters.hub, before + 1);
});

test('backup disclosure explicitly includes imported grades as private information', async () => {
  const h = await harness();
  const settings = h.context.MFStudyUI46.settings();
  assert.match(settings.textContent, /ציונים שיובאו/);
  assert.match(settings.textContent, /מקום פרטי/);
});

test('leaving Mida-net hides private grades once per navigation, not on ordinary renders', async () => {
  const h = await harness();
  let hides = 0;
  h.context.MFMidanetGradesUI = {hide() { hides++; }};
  h.context.go('midanet'); h.context.render();
  assert.equal(hides, 0);
  h.context.go('calendar');
  assert.equal(hides, 1);
  h.context.render();
  assert.equal(hides, 1);
  h.context.MFStudyUI46.open('schedule');
  assert.equal(hides, 2);
});
