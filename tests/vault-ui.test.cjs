'use strict';
// Real extension-page handlers with a small element tree and a worker facade.
// These checks cover privacy, state transitions, and writes, not browser layout.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto').webcrypto;
const source = name => fs.readFileSync(path.join(__dirname, '../moodle-local', name), 'utf8');
const clone = value => value === undefined ? undefined : JSON.parse(JSON.stringify(value));
const flush = async () => { for (let i = 0; i < 32; i++) await Promise.resolve(); };
const deferred = () => { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no; }); return {promise, resolve, reject}; };
const fail = code => Object.assign(new Error(code), {code});
const PASSPHRASE = 'fictional local passphrase';
const ENVELOPE = {format: 'Moodle Focus encrypted vault', version: 1, purpose: 'backup', data: 'fictional-encrypted-bytes'};
class Element {
  constructor(tag) {
    this.tag = tag; this.children = []; this.parentNode = null; this.attributes = {}; this.className = ''; this.dataset = {};
    this.value = ''; this.disabled = this.checked = this.hidden = false;
    this.style = {setProperty() {}};
    this.classList = {contains: name => this.className.split(' ').includes(name)};
  }
  set textContent(value) { this.replaceChildren(); this._text = String(value); }
  get textContent() { return (this._text || '') + this.children.map(child => child.textContent).join(''); }
  append(...children) { for (const child of children) { child.parentNode?.removeChild(child); child.parentNode = this; this.children.push(child); } }
  prepend(...children) { for (const child of [...children].reverse()) { child.parentNode?.removeChild(child); child.parentNode = this; this.children.unshift(child); } }
  removeChild(child) { this.children = this.children.filter(value => value !== child); child.parentNode = null; }
  replaceChildren(...children) { for (const child of this.children) child.parentNode = null; this.children = []; this._text = ''; this.append(...children); }
  remove() { this.parentNode?.removeChild(this); }
  get firstChild() { return this.children[0] || null; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return this.attributes[name] ?? null; }
  querySelectorAll(selector) {
    const values = this.children.flatMap(walk);
    return values.filter(node => selector.split(',').some(part => matches(node, part.trim())));
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  focus() { this.focused = true; }
  click() { if (!this.disabled) return this.onclick?.({preventDefault() {}}); }
}
function walk(node) { return [node, ...node.children.flatMap(walk)]; }
function simpleMatch(node, selector) {
  if (selector.includes(':focus')) return false;
  const id = selector.match(/#([\w-]+)/)?.[1], cls = selector.match(/\.([\w-]+)/)?.[1], tag = selector.match(/^[\w-]+/)?.[0];
  const type = selector.match(/\[type=["']?([\w-]+)["']?\]/)?.[1];
  return (!id || node.id === id) && (!cls || node.className.split(' ').includes(cls)) && (!tag || node.tag === tag) && (!type || node.type === type);
}
function matches(node, selector) {
  const parts = selector.split(/\s+/); if (!simpleMatch(node, parts.pop())) return false;
  let parent = node.parentNode;
  while (parts.length) { const next = parts.pop(); while (parent && !simpleMatch(parent, next)) parent = parent.parentNode; if (!parent) return false; parent = parent.parentNode; }
  return true;
}
async function harness({state = 'locked', demo = false, missingClient = false, missingGate = false, migrationPending = false} = {}) {
  const documentElement = new Element('html'), body = new Element('body'), header = new Element('header'), actions = new Element('div'); actions.className = 'actions';
  const ids = Object.fromEntries(['main', 'nav', 'sync', 'settings', 'demo', 'status'].map(id => { const element = new Element(['main', 'nav'].includes(id) ? id : id === 'status' ? 'div' : 'button'); element.id = id; return [id, element]; }));
  actions.append(ids.demo, ids.sync, ids.settings); header.append(actions); body.append(header, ids.nav, ids.status, ids.main); documentElement.append(body);
  const document = {body, documentElement, createElement: tag => new Element(tag),
    getElementById: id => walk(documentElement).find(node => node.id === id) || null,
    querySelector: selector => documentElement.querySelector(selector),
    createTextNode: text => { const n = new Element('#text'); n.textContent = text; return n; }};
  let stored = {mfPopupCache4: {account: '101', courses: [], events: [], at: 100}, mfSyncState41: {phase: 'ready', at: Date.now()},
    mfPersonal4: [{id: 'fictional-task', title: 'משימה פרטית פיקטיבית', date: '', done: false}],
    mfStudy46: {profiles: {'101': {notes: {'11': 'פתק פיקטיבי פרטי'}, lessons: [], midanetGrades: {records: []}}}}};
  let status = {state, initialized: state !== 'unconfigured', unlocked: state === 'unlocked', migrationPending, revision: 'revision-1', epoch: 'epoch-1'};
  const calls = {get: [], set: [], update: [], read: [], cas: [], restores: [], exports: 0, decrypt: [], setup: [], unlock: [], lock: 0, statuses: 0, open: 0, runtime: [], reloads: [], hideSchedule: 0, hideGrades: 0};
  const statusListeners = new Set(), storageListeners = [], timers = [], downloads = [], revoked = [];
  let getGate = null, updateGate = null, decryptGate = null, permissionGate = null, interruptedSetup = false;
  const decryptData = {mfPersonal4: [{title: 'תוכן פיקטיבי שלא יוצג בתצוגה המקדימה'}], mfStudy46: {profiles: {
    '101': {notes: {'11': 'פתק פיקטיבי סודי'}, lessons: [], midanetGrades: {records: [{title: 'קורס פיקטיבי סודי', grade: '73'}]}},
    '202': {notes: {}, lessons: [], midanet: {lessons: []}}
  }}, mfPopupCache4: {account: '101', courses: [{title: 'קורס פיקטיבי נוסף'}]}};
  const select = keys => Object.fromEntries((keys == null ? Object.keys(stored) : typeof keys === 'string' ? [keys] : keys).filter(key => Object.hasOwn(stored, key)).map(key => [key, clone(stored[key])]));
  const emit = next => { status = {...status, ...next}; for (const fn of statusListeners) fn(clone(status)); };
  const requireOpen = () => { if (!status.unlocked) throw fail('VAULT_LOCKED'); };
  const client = {
    async status() { calls.statuses++; return clone(status); },
    subscribeStatus(fn) { statusListeners.add(fn); return () => statusListeners.delete(fn); },
    async setup(password) {
      calls.setup.push(password);
      if (interruptedSetup) { interruptedSetup = false; status = {...status, state: 'locked', initialized: true, unlocked: false, migrationPending: true, epoch: 'epoch-staged'}; throw fail('VAULT_STORAGE'); }
      emit({state: 'unlocked', initialized: true, unlocked: true, migrationPending: false, epoch: 'epoch-open'}); return clone(status);
    },
    async unlock(password) { calls.unlock.push(password); if (password !== PASSPHRASE) throw fail('VAULT_AUTH'); emit({state: 'unlocked', initialized: true, unlocked: true, migrationPending: false, epoch: 'epoch-open'}); return clone(status); },
    async lock() { calls.lock++; emit({state: 'locked', unlocked: false, epoch: 'epoch-locked'}); return clone(status); },
    async openUnlock() { calls.open++; },
    async read(keys) { requireOpen(); calls.read.push(clone(keys)); return {values: select(keys), revision: status.revision}; },
    async compareAndSet(values, revision) { requireOpen(); calls.cas.push({values: clone(values), revision}); if (revision !== status.revision) throw fail('VAULT_CONFLICT'); stored = {...stored, ...clone(values)}; status.revision = 'revision-after-cas'; return {revision: status.revision}; },
    async update(keys, transform) { requireOpen(); calls.update.push(clone(keys)); const patch = transform(select(keys)); if (updateGate) { const gate = updateGate; updateGate = null; await gate.promise; } stored = {...stored, ...clone(patch)}; return clone(patch); },
    async exportBackup() { requireOpen(); calls.exports++; return clone(ENVELOPE); },
    async decryptBackup(envelope, password) { requireOpen(); calls.decrypt.push({envelope: clone(envelope), password}); if (decryptGate) { const gate = decryptGate; decryptGate = null; await gate.promise; } if (password !== PASSPHRASE) throw fail('VAULT_AUTH'); return clone(decryptData); },
    async restoreBackup(envelope, password, revision) { requireOpen(); calls.restores.push({envelope: clone(envelope), password, revision}); if (revision !== status.revision) throw fail('VAULT_CONFLICT'); stored = clone(decryptData); status.revision = 'revision-restored'; return {revision: status.revision}; }
  };
  class TestURL extends URL {
    static createObjectURL(blob) { const url = 'blob:fictional-' + downloads.length; downloads.push({blob, url}); return url; }
    static revokeObjectURL(url) { revoked.push(url); }
  }
  const context = vm.createContext({URL: TestURL, Blob, Date, crypto, document, MF_DEMO: demo,
    location: {pathname: '/popup.html', reload() { calls.reloads.push('/popup.html'); }},
    setTimeout(fn) { timers.push(fn); return timers.length; },
    matchMedia: () => ({matches: false, addEventListener() {}}), confirm: () => true,
    prompt() { throw Error('Passwords must never use prompt'); },
    HOME: 'https://moodle.colman.ac.il/my/', ORIGIN: 'https://moodle.colman.ac.il',
    today: () => new Date(), shortTitle: value => value, courseColors: courses => new Map(courses.map(c => [c.id, '#6938d3'])),
    assignmentKey: () => null, combineAssignment: (a, b) => ({...a, ...b}),
    MFCourseView: {KEY: 'mfCourseView43', defaults: () => ({}), normalize: value => value || {}, ordered: courses => courses, apply() {},
      controls: () => new Element('div'), colorPicker: () => new Element('input')},
    MFFocus47: {courseTitle: value => value, MODE: 'mfFocusEnabled47', LEGACY: 'mfPreferencesV3', enabled: () => true},
    MFPlatform: {storage: {local: {
      async get(keys) { if (!demo) requireOpen(); calls.get.push(clone(keys)); if (getGate) { const gate = getGate; getGate = null; return gate.promise; } return select(keys); },
      async set(values) { if (!demo) requireOpen(); calls.set.push(clone(values)); stored = {...stored, ...clone(values)}; }
    }, onChanged: {addListener: fn => storageListeners.push(fn)}},
    runtime: {async sendMessage(value) { calls.runtime.push(clone(value)); return {ok: true}; }, getURL: value => 'chrome-extension://fictional/' + value},
    tabs: {async create() {}}, permissions: {async request() { if (permissionGate) { const gate = permissionGate; permissionGate = null; return gate.promise; } return true; }}},
    MFMidanetUI: {hide() { calls.hideSchedule++; }, open() {}, render() {}, lessonRow: () => new Element('div')},
    MFMidanetGradesUI: {hide() { calls.hideGrades++; }},
  });
  if (!missingClient) context.MFVaultClient = client;
  if (demo) Object.defineProperty(context, 'MFVaultClient', {get() { throw Error('Demo must not touch a vault client'); }});
  Object.defineProperty(context, 'chrome', {get() { throw Error('Real Chrome must not be accessed by UI'); }});
  for (const name of [...(missingGate ? [] : ['vault-ui.js']), 'study-core.js', 'study-popup.js', 'popup.js']) vm.runInContext(source(name), context, {filename: name});
  await flush();
  const stateObject = vm.runInContext('state', context);
  const all = (predicate, root = body) => walk(root).filter(predicate);
  const find = (predicate, root) => { const nodes = all(predicate, root); assert.equal(nodes.length, 1, 'one matching node expected'); return nodes[0]; };
  const button = text => find(n => n.tag === 'button' && n.textContent === text);
  const label = text => find(n => n.attributes['aria-label'] === text);
  const checkbox = text => { const parent = find(n => n.tag === 'label' && n.textContent === text); return parent.children.find(n => n.tag === 'input'); };
  const submit = form => form.onsubmit({preventDefault() {}});
  const formFor = input => { let n = input; while (n && n.tag !== 'form') n = n.parentNode; assert.ok(n); return n; };
  async function openBackup() { context.go('settings'); await flush(); return label('בחירת קובץ גיבוי'); }
  async function upload(value, options = {}) { const input = label('בחירת קובץ גיבוי'); input.files = [{size: options.size || 100, text: options.read || (async () => typeof value === 'string' ? value : JSON.stringify(value))}]; await input.onchange(); }
  async function previewEncrypted() { await upload(ENVELOPE); const password = label('סיסמת קובץ הגיבוי'); password.value = PASSPHRASE; await submit(formFor(password)); return password; }
  return {context, ids, body, calls, state: stateObject, all, find, button, label, checkbox, submit, formFor, openBackup, upload, previewEncrypted, downloads, revoked,
    saved: () => clone(stored), emit,
    lock() { emit({state: 'locked', unlocked: false, epoch: 'epoch-locked'}); },
    advanceRevision() { status.revision = 'revision-advanced'; },
    setStored(values) { stored = {...stored, ...clone(values)}; },
    interruptNextSetup() { interruptedSetup = true; },
    delayRead() { getGate = deferred(); return getGate; },
    delayUpdate() { updateGate = deferred(); return updateGate; },
    delayDecrypt() { decryptGate = deferred(); return decryptGate; },
    delayPermission() { permissionGate = deferred(); return permissionGate; },
    async notify(values) { const changes = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, {newValue: clone(value)}])); for (const fn of storageListeners) fn(changes, 'local'); await flush(); }
  };
}

test('locked popup gates all academic reads and disables sync before showing any profile', async () => {
  const h = await harness();
  assert.equal(h.calls.get.length, 0); assert.equal(h.calls.runtime.length, 0);
  assert.equal(h.ids.sync.disabled, true); assert.equal(h.ids.settings.disabled, true);
  assert.equal(h.ids.nav.children.length, 0); assert.match(h.ids.main.textContent, /פתיחת הכספת המקומית/);
  assert.doesNotMatch(h.body.textContent, /משימה פרטית פיקטיבית|פתק פיקטיבי פרטי/);
  h.context.go('tasks'); await h.context.refresh(true);
  assert.equal(h.calls.get.length, 0); assert.equal(h.calls.set.length, 0);
});

test('missing vault client or gate fails closed instead of falling back to Chrome storage', async () => {
  for (const option of [{missingClient: true}, {missingGate: true}]) {
    const h = await harness({state: 'unlocked', ...option});
    assert.equal(h.calls.get.length, 0); assert.equal(h.calls.runtime.length, 0);
    assert.match(h.ids.main.textContent, /לא ניתן לפתוח את הכספת/);
    assert.equal(h.ids.sync.disabled, true);
  }
});

test('new password confirmation, whitespace rejection, accessible visibility, and one extension reload', async () => {
  const h = await harness({state: 'unconfigured', migrationPending: true});
  assert.match(h.ids.main.textContent, /כל החשבונות/); assert.match(h.ids.main.textContent, /אין אפשרות לאפס/);
  const first = h.label('סיסמה מקומית חדשה'), second = h.label('אימות הסיסמה המקומית'), form = h.formFor(first);
  for (const [a, b] of [['short', 'short'], ['            ', '            '], [PASSPHRASE, 'different confirmed value']]) {
    first.value = a; second.value = b; await h.submit(form); assert.equal(h.calls.setup.length, 0);
  }
  const show = h.checkbox('הצגת הסיסמה'); show.checked = true; show.onchange(); assert.equal(first.type, 'text'); assert.equal(second.type, 'text');
  show.checked = false; show.onchange(); assert.equal(first.type, 'password');
  await h.button('פתיחה בלשונית מלאה').click(); assert.equal(h.calls.open, 1); assert.equal(h.calls.setup.length, 0);
  first.value = second.value = PASSPHRASE; await h.submit(form);
  assert.deepEqual(h.calls.setup, [PASSPHRASE]); assert.equal(first.value, ''); assert.equal(second.value, '');
  assert.deepEqual(h.calls.reloads, ['/popup.html']); assert.equal(h.calls.get.length, 0);
  assert.doesNotMatch(h.body.textContent, new RegExp(PASSPHRASE));
});

test('interrupted setup rechecks status and offers same-password unlock to finish migration', async () => {
  const h = await harness({state: 'unconfigured', migrationPending: true}); h.interruptNextSetup();
  const first = h.label('סיסמה מקומית חדשה'), second = h.label('אימות הסיסמה המקומית'), oldForm = h.formFor(first);
  first.value = second.value = PASSPHRASE; await h.submit(oldForm);
  assert.equal(h.calls.setup.length, 1); assert.match(h.ids.main.textContent, /אותה סיסמה שכבר בחרת/);
  assert.equal(h.all(n => n.attributes['aria-label'] === 'סיסמה מקומית חדשה').length, 0);
  await h.submit(oldForm); assert.equal(h.calls.setup.length, 1);
  const password = h.label('הסיסמה המקומית'); password.value = PASSPHRASE; await h.submit(h.formFor(password));
  assert.deepEqual(h.calls.unlock, [PASSPHRASE]); assert.equal(h.calls.reloads.length, 1);
});

test('wrong password clears its field and corrupted storage never appears as an empty profile', async () => {
  const h = await harness(), password = h.label('הסיסמה המקומית'); password.value = 'fictional wrong password';
  await h.submit(h.formFor(password));
  assert.equal(password.value, ''); assert.equal(h.calls.reloads.length, 0); assert.equal(h.calls.get.length, 0);
  assert.match(h.ids.main.textContent, /הסיסמה אינה מתאימה/);
  const corrupt = await harness({state: 'corrupt'});
  assert.match(corrupt.ids.main.textContent, /לא ניתן לקרוא את הכספת/); assert.equal(corrupt.calls.get.length, 0);
  assert.doesNotMatch(corrupt.ids.main.textContent, /אין קורסים|אין עדיין|משימות שלי/);
});

test('locking clears visible academic data and ignores delayed reads and storage notifications', async () => {
  const h = await harness({state: 'unlocked'}); h.context.go('tasks');
  assert.match(h.ids.main.textContent, /משימה פרטית פיקטיבית/);
  const input = h.find(n => n.tag === 'input' && n.type === 'text'); input.value = 'טיוטה פיקטיבית שצריך למחוק';
  const gate = h.delayRead(), pending = h.context.loadSync().catch(() => {});
  assert.equal(h.button('נעילת הכספת').hidden, false);
  await h.button('נעילת הכספת').click(); assert.equal(h.calls.lock, 1);
  assert.equal(input.value, ''); assert.equal(h.state.account, null); assert.equal(h.state.personal.length, 0);
  assert.equal(Object.keys(h.state.study46.profiles).length, 0); assert.ok(h.calls.hideSchedule > 0 && h.calls.hideGrades > 0);
  gate.resolve({mfPopupCache4: {account: '202', courses: [{id: '22', title: 'קורס פיקטיבי מאוחר', href: 'https://moodle.colman.ac.il/course/view.php?id=22'}]}, mfSyncState41: {phase: 'ready'}});
  await pending; await h.notify({mfPersonal4: [{title: 'משימה פיקטיבית מאוחרת'}]}); h.context.render();
  assert.equal(h.state.account, null); assert.equal(h.state.courses.length, 0); assert.equal(h.state.personal.length, 0);
  assert.doesNotMatch(h.body.textContent, /טיוטה פיקטיבית|קורס פיקטיבי מאוחר|משימה פיקטיבית מאוחרת|משימה פרטית פיקטיבית/);
  assert.match(h.ids.main.textContent, /פתיחת הכספת המקומית/);
});

test('late settings reads and study writes cannot repopulate the locked page', async () => {
  const h = await harness({state: 'unlocked'}), read = h.delayRead();
  h.context.go('settings'); h.lock(); read.resolve({mfFocusEnabled47: true}); await flush();
  assert.doesNotMatch(h.ids.main.textContent, /שליטה בנתונים ובתצוגה|גיבוי מוצפן של כל המידע/);
  const second = await harness({state: 'unlocked'}); await second.openBackup();
  const mode = second.label('מצב תצוגה'), update = second.delayUpdate(); mode.value = 'dark';
  const pending = mode.onchange(); await flush(); second.lock(); update.resolve(); await pending;
  assert.equal(Object.keys(second.state.study46.profiles).length, 0); assert.equal(second.state.study46.mode, 'light');
  assert.match(second.ids.main.textContent, /פתיחת הכספת המקומית/);
});

test('a permission dialog returning after lock cannot enable reminders or write preferences', async () => {
  const h = await harness({state: 'unlocked'}); await h.openBackup();
  const setting = h.find(n => n.tag === 'label' && n.textContent === 'התראות במחשב על מטלות חדשות והגשות ב־48 השעות הקרובות');
  const checkbox = setting.children.find(n => n.tag === 'input'), permission = h.delayPermission(); checkbox.checked = true;
  const pending = checkbox.onchange(); h.lock(); permission.resolve(true); await pending;
  assert.equal(h.calls.update.length, 0); assert.equal(h.calls.set.length, 0);
});

test('demo boot remains memory-only and does not initialize, unlock, or inspect a vault', async () => {
  const h = await harness({demo: true});
  assert.equal(h.context.MFVaultUI, undefined); assert.equal(h.calls.statuses, 0); assert.equal(h.calls.setup.length, 0);
  assert.ok(h.calls.get.length > 0); h.context.go('tasks'); assert.match(h.ids.main.textContent, /משימה פרטית פיקטיבית/);
  h.context.go('settings'); await flush();
  assert.match(h.ids.main.textContent, /ייבוא\/ייצוא גיבוי כבויים/); assert.equal(h.calls.exports, 0);
});

test('default export downloads only an encrypted all-account envelope', async () => {
  const h = await harness({state: 'unlocked'}); await h.openBackup();
  assert.match(h.ids.main.textContent, /כל החשבונות/); assert.match(h.ids.main.textContent, /סיסמה המקומית הנוכחית/);
  const reads = h.calls.get.length; await h.button('ייצוא גיבוי מוצפן').click();
  assert.equal(h.calls.exports, 1); assert.equal(h.calls.get.length, reads); assert.equal(h.downloads.length, 1);
  const text = await h.downloads[0].blob.text(); assert.deepEqual(JSON.parse(text), ENVELOPE);
  assert.doesNotMatch(text, /משימה פרטית פיקטיבית|פתק פיקטיבי פרטי|Moodle Focus personal backup/);
  h.lock(); assert.ok(h.revoked.includes(h.downloads[0].url));
});

test('encrypted restore shows count-only preview and requires an explicit all-account confirmation with CAS', async () => {
  const h = await harness({state: 'unlocked'}); await h.openBackup(); const password = await h.previewEncrypted();
  assert.equal(password.value, ''); assert.deepEqual(h.calls.read, [[]]); assert.equal(h.calls.restores.length, 0);
  assert.match(h.ids.main.textContent, /פרופילי למידה: 2/); assert.match(h.ids.main.textContent, /ציונים מיובאים: 1/);
  assert.doesNotMatch(h.body.textContent, /פתק פיקטיבי סודי|קורס פיקטיבי סודי|תוכן פיקטיבי שלא יוצג/);
  const commit = h.button('החלפת כל הנתונים מהגיבוי'); assert.equal(commit.disabled, true); await commit.click(); assert.equal(h.calls.restores.length, 0);
  const agree = h.checkbox('בדקתי את הגיבוי ואני מאשר/ת להחליף את כל הנתונים המקומיים של כל החשבונות.'); agree.checked = true; agree.onchange(); await commit.click();
  assert.deepEqual(h.calls.restores, [{envelope: ENVELOPE, password: PASSPHRASE, revision: 'revision-1'}]);
  assert.equal(h.calls.reloads.length, 1); assert.equal(h.state.account, null); assert.equal(Object.keys(h.state.study46.profiles).length, 0);
});

test('a changed vault revision rejects restore and requires a fresh preview', async () => {
  const h = await harness({state: 'unlocked'}); await h.openBackup(); await h.previewEncrypted();
  const before = h.saved(); h.advanceRevision();
  const agree = h.checkbox('בדקתי את הגיבוי ואני מאשר/ת להחליף את כל הנתונים המקומיים של כל החשבונות.'); agree.checked = true; agree.onchange(); await h.button('החלפת כל הנתונים מהגיבוי').click();
  assert.deepEqual(h.saved(), before); assert.equal(h.calls.reloads.length, 0); assert.match(h.ids.main.textContent, /הנתונים השתנו מאז התצוגה המקדימה/);
  assert.equal(h.all(n => n.tag === 'button' && n.textContent === 'החלפת כל הנתונים מהגיבוי').length, 0);
});

test('a damaged selected backup reports a local error without locking the healthy current vault', async () => {
  const h = await harness({state: 'unlocked'}); await h.openBackup();
  h.context.MFVaultClient.decryptBackup = async () => { throw fail('VAULT_CORRUPT'); };
  await h.upload(ENVELOPE); const password = h.label('סיסמת קובץ הגיבוי'); password.value = PASSPHRASE;
  await h.submit(h.formFor(password));
  assert.equal(password.value, ''); assert.equal(h.context.MFVaultUI.isUnlocked(), true);
  assert.match(h.ids.main.textContent, /לא ניתן לקרוא את המידע המוצפן/);
  assert.equal(h.calls.restores.length, 0); assert.equal(h.calls.cas.length, 0);
  assert.equal(h.ids.sync.disabled, false); assert.equal(h.state.account, '101');
});

test('old personal JSON rejects mismatched accounts before writes and uses revision-checked encrypted conversion', async () => {
  const h = await harness({state: 'unlocked'}); await h.openBackup();
  const old = clone(h.context.MFStudy46.backup(h.saved(), '101'));
  await h.upload({...old, account: '202'}); assert.equal(h.calls.read.length, 0); assert.equal(h.calls.cas.length, 0);
  assert.match(h.ids.main.textContent, /אינו שייך לחשבון המזוהה/);
  h.setStored({mfPopupCache4: {account: '202'}}); await h.upload(old); assert.equal(h.calls.cas.length, 0); assert.match(h.ids.main.textContent, /חשבון Moodle השתנה/);
  h.setStored({mfPopupCache4: {account: '101'}, mfStudy46: {profiles: {'101': {}, '202': {notes: {'22': 'פתק פיקטיבי בחשבון אחר'}}}}});
  await h.upload(old); assert.match(h.ids.main.textContent, /גיבוי אישי ישן שאינו מוצפן/); assert.match(h.ids.main.textContent, /המשימות והעדפות התצוגה המשותפות/);
  const agree = h.checkbox('בדקתי את הגיבוי ואני מאשר/ת להחליף את המידע בחשבון הנוכחי ואת המשימות וההעדפות המשותפות.'); agree.checked = true; agree.onchange();
  await h.button('שחזור הגיבוי הישן לכספת').click();
  assert.equal(h.calls.cas.length, 1); assert.equal(h.calls.cas[0].revision, 'revision-1'); assert.equal(h.calls.set.length, 0);
  assert.equal(h.calls.cas[0].values.mfStudy46.profiles['202'].notes['22'], 'פתק פיקטיבי בחשבון אחר');
  assert.equal(h.calls.reloads.length, 1);
});

test('account changes, file errors, and lock invalidate previous restore approvals', async () => {
  const h = await harness({state: 'unlocked'}); await h.openBackup();
  const old = clone(h.context.MFStudy46.backup(h.saved(), '101')); await h.upload(old);
  const agree = h.checkbox('בדקתי את הגיבוי ואני מאשר/ת להחליף את המידע בחשבון הנוכחי ואת המשימות וההעדפות המשותפות.'); agree.checked = true; agree.onchange();
  const oldCommit = h.button('שחזור הגיבוי הישן לכספת'); h.state.account = '202'; await oldCommit.click(); assert.equal(h.calls.cas.length, 0);
  h.state.account = '101'; await h.previewEncrypted(); const encryptedCommit = h.button('החלפת כל הנתונים מהגיבוי');
  const allAccounts = h.checkbox('בדקתי את הגיבוי ואני מאשר/ת להחליף את כל הנתונים המקומיים של כל החשבונות.'); allAccounts.checked = true; allAccounts.onchange();
  await h.upload('{invalid JSON'); await encryptedCommit.click(); assert.equal(h.calls.restores.length, 0);
  assert.match(h.ids.main.textContent, /אינו קובץ גיבוי JSON תקין/);
  await h.upload(ENVELOPE); const password = h.label('סיסמת קובץ הגיבוי'), decrypt = h.delayDecrypt(); password.value = PASSPHRASE;
  const pending = h.submit(h.formFor(password)); await flush(); h.lock(); decrypt.resolve(); await pending;
  assert.equal(h.calls.restores.length, 0); assert.doesNotMatch(h.ids.main.textContent, /בדיקת הגיבוי לפני שחזור|פרופילי למידה/);
});
