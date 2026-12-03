'use strict';
// Worker/client and DOM-operation facades with fictional data. No Chrome/browser claim.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {webcrypto, randomUUID} = require('node:crypto');
const source = name => fs.readFileSync(path.join(__dirname, '../moodle-local', name), 'utf8');
const copy = x => x === undefined ? undefined : JSON.parse(JSON.stringify(x));
const flush = () => new Promise(resolve => setImmediate(resolve));
const EXT = 'a'.repeat(32), ROOT = 'chrome-extension://' + EXT + '/', PASS = 'fictional local vault phrase';
const admin = {id: EXT, url: ROOT + 'workspace.html', frameId: 0};
const moodle = {id: EXT, url: 'https://moodle.colman.ac.il/course/view.php?id=17', frameId: 0, tab: {id: 77}};
const portal = {id: EXT, url: 'https://wwwi.colman.ac.il/yedion/fictional.aspx', frameId: 0, tab: {id: 88}};
const workerSender = {id: EXT, url: ROOT + 'background.js'};
function event() {
  const listeners = new Set();
  return {listeners, addListener: fn => listeners.add(fn), removeListener: fn => listeners.delete(fn), emit(...args) {for (const fn of [...listeners]) fn(...args);}};
}
function gate() {let release, entered; return {entered: new Promise(r => {entered = r;}), wait: new Promise(r => {release = r;}), enter: () => entered(), release: () => release()};}
function area(seed = {}) {
  let data = copy(seed); const access = [];
  return {access, snapshot: () => copy(data), api: {
    async setAccessLevel(value) {access.push(copy(value));},
    async get(keys) {const out = {}, names = keys == null ? Object.keys(data) : typeof keys === 'string' ? [keys] : Array.isArray(keys) ? keys : Object.keys(keys); for (const key of names) if (Object.hasOwn(data, key)) out[key] = copy(data[key]); return out;},
    async set(values) {data = {...data, ...copy(values)};},
    async remove(keys) {for (const key of typeof keys === 'string' ? [keys] : keys) delete data[key];}
  }};
}
const seed = () => ({mfPopupCache4: {account: '101', courses: [{id: '17', title: 'Fictional course', href: 'https://moodle.colman.ac.il/course/view.php?id=17'}], events: [], at: Date.now(), partial: false},
  mfSyncState41: {phase: 'ready', at: Date.now()}, mfStudy46: {profiles: {'101': {notes: {'17': 'FICTIONAL PRIVATE NOTE'}}}},
  mfPersonal4: [{title: 'Fictional task'}], mfMidanetAppearance: {mode: 'dark', font: 'normal'}});
function backgroundHarness() {
  const h = {local: area(seed()), session: area(), messages: [], collections: [], collectionStarted: gate(), clears: [], badge: '', notes: {old: {}}, statusGate: null, cacheGetGate: null, restoreGate: null, restoreCalls: 0};
  // Production PBKDF2 is verified in vault-worker.test.cjs; these lifecycle tests
  // retain real AES-GCM and use a one-iteration KDF facade to isolate the races.
  const crypto = {randomUUID, getRandomValues: value => webcrypto.getRandomValues(value), subtle: {
    importKey: (...args) => webcrypto.subtle.importKey(...args),
    deriveBits: (algorithm, key, size) => webcrypto.subtle.deriveBits({...algorithm, iterations: 1}, key, size),
    encrypt: (...args) => webcrypto.subtle.encrypt(...args), decrypt: (...args) => webcrypto.subtle.decrypt(...args)
  }};
  const runtime = {id: EXT, getURL: name => ROOT + name.replace(/^\//, ''), onMessage: event(), onInstalled: event(), onStartup: event(),
    async getContexts() {return [];},
    async sendMessage(message) {h.messages.push(copy(message)); if (message.target === 'offscreen42' && message.type === 'collect') {h.collections.push(copy(message)); h.collectionStarted.enter(); return {accepted: true};} return {};}
  };
  const chrome = {runtime, storage: {local: h.local.api, session: h.session.api},
    alarms: {onAlarm: event(), async get() {return {name: 'existing'};}, async create() {}},
    tabs: {onUpdated: event(), async query() {return [];}, async sendMessage() {return {};}, async create() {}, async update() {}},
    windows: {async update() {}}, offscreen: {async createDocument() {}},
    action: {async setBadgeText({text}) {h.badge = text;}, async setTitle() {}},
    notifications: {async getAll() {return copy(h.notes);}, async clear(id) {h.clears.push(id); delete h.notes[id]; return true;}}
  };
  const sandbox = {chrome, crypto, URL, TextEncoder, TextDecoder, Uint8Array, ArrayBuffer, AbortController, queueMicrotask, console,
    setTimeout: () => 1, clearTimeout() {}};
  let context;
  sandbox.importScripts = (...files) => {
    for (const file of files) {
      if (['study-notify.js', 'midanet-appearance-worker.js'].includes(file)) {
        assert.ok(context.MFPlatform?.storage, 'worker adapters must precede module boot'); continue;
      }
      vm.runInContext(source(file), context, {filename: file});
      if (file === 'vault-worker.js') {
        const original = context.MFVaultWorker;
        context.MFVaultWorker = {create(options) {
          h.core = original.create(options);
          return {...h.core,
            async status() {const value = await h.core.status(), held = h.statusGate; if (held) {h.statusGate = null; held.enter(); await held.wait;} return value;},
            async get(keys, options) {const value = await h.core.get(keys, options), held = keys === 'mfPopupCache4' && h.cacheGetGate; if (held) {h.cacheGetGate = null; held.enter(); await held.wait;} return value;},
            async restoreBackup(...args) {h.restoreCalls++; if (h.restoreGate) {const held = h.restoreGate; h.restoreGate = null; held.enter(); await held.wait;} return h.core.restoreBackup(...args);}
          };
        }};
      }
    }
  };
  context = vm.createContext(sandbox); h.context = context; h.chrome = chrome;
  vm.runInContext(source('background.js'), context, {filename: 'background.js'});
  h.send = (message, sender = admin) => new Promise(resolve => {
    let answered = false, async = false;
    const reply = value => {if (!answered) {answered = true; resolve(copy(value));}};
    for (const fn of runtime.onMessage.listeners) if (fn(message, sender, reply) === true) async = true;
    if (!answered && !async) resolve(undefined);
  });
  h.rpc = (action, fields = {}, sender = admin) => h.send({type: 'mfVault410', action, ...fields}, sender);
  h.status = async () => (await h.rpc('status')).value;
  h.setup = async () => {const before = await h.status(); const result = await h.rpc('setup', {passphrase: PASS, controlToken: before.controlToken}); assert.equal(result.ok, true); await h.core.status(); await flush(); return result.value;};
  h.unlock = async () => {const before = await h.status(); const result = await h.rpc('unlock', {passphrase: PASS, controlToken: before.controlToken}); assert.equal(result.ok, true); await h.core.status(); await flush(); return result.value;};
  return h;
}

test('locked worker boot installs trusted storage first and scopes every broker sender', async () => {
  const h = backgroundHarness(), state = await h.status(); await flush();
  assert.equal(state.unlocked, false); assert.equal(state.migrationPending, true);
  assert.equal(h.collections.length, 0); assert.equal(h.badge, ''); assert.ok(h.clears.includes('old'));
  for (const storage of [h.local, h.session]) assert.deepEqual(storage.access[0], {accessLevel: 'TRUSTED_CONTEXTS'});
  for (const sender of [{id: 'other', url: admin.url}, {id: EXT, url: ROOT + 'demo.html'}, {...moodle, frameId: 1}, {...moodle, url: 'https://moodle.colman.ac.il.evil.invalid/my/'}, {...portal, url: 'https://wwwi.colman.ac.il/login/'}])
    assert.equal((await h.rpc('status', {}, sender)).error.code, 'VAULT_FORBIDDEN');
  const open = await h.setup();
  assert.equal((await h.rpc('get', {keys: 'mfStudy46', epoch: open.epoch}, moodle)).ok, true);
  assert.equal((await h.rpc('get', {keys: 'mfStudy46', epoch: open.epoch}, portal)).error.code, 'VAULT_FORBIDDEN');
  assert.deepEqual((await h.rpc('get', {keys: null, epoch: open.epoch}, portal)).value, {mfMidanetAppearance: {mode: 'dark', font: 'normal'}});
  assert.equal((await h.rpc('exportBackup', {epoch: open.epoch}, moodle)).error.code, 'VAULT_FORBIDDEN');
  assert.equal((await h.rpc('unlock', {passphrase: PASS, controlToken: open.controlToken}, portal)).error.code, 'VAULT_FORBIDDEN');
  assert.equal((await h.rpc('get', {keys: 'mfVault410', epoch: open.epoch})).ok, false, 'vault internals are never data keys');
});

test('old-session basic set/remove and direct worker writes cannot adopt a later unlock', async () => {
  for (const operation of ['set', 'remove', 'worker-set']) {
    const h = backgroundHarness(), original = await h.setup();
    const held = gate(); h.statusGate = held;
    const pending = operation === 'worker-set'
      ? h.context.MFPlatform.storage.local.set({mfPersonal4: [{title: 'STALE WRITE'}]}).then(() => ({ok: true}), e => ({ok: false, error: {code: e.code}}))
      : h.rpc(operation, operation === 'set' ? {values: {mfPersonal4: [{title: 'STALE WRITE'}]}, epoch: original.epoch} : {keys: 'mfPersonal4', epoch: original.epoch});
    await held.entered;
    assert.equal((await h.rpc('lock')).ok, true); await h.unlock();
    held.release(); const result = await pending;
    assert.equal(result.ok, false); assert.equal(result.error.code, 'VAULT_SESSION_CHANGED');
    const current = await h.status();
    assert.deepEqual((await h.rpc('get', {keys: 'mfPersonal4', epoch: current.epoch})).value.mfPersonal4, [{title: 'Fictional task'}]);
  }
});

test('setup/unlock control token invalidates delayed password requests without replay', async () => {
  const h = backgroundHarness(); await h.setup(); await h.rpc('lock'); const before = await h.status();
  await h.rpc('lock');
  const stale = await h.rpc('unlock', {passphrase: PASS, controlToken: before.controlToken});
  assert.equal(stale.error.code, 'VAULT_SESSION_CHANGED'); assert.equal((await h.status()).unlocked, false);
  assert.equal((await h.unlock()).unlocked, true);
});

test('invalidation contains only keys and session metadata, never stored values', async () => {
  const h = backgroundHarness(), state = await h.setup(); h.messages.length = 0;
  await h.rpc('set', {values: {mfPersonal4: [{title: 'FICTIONAL SECRET SENTINEL'}]}, epoch: state.epoch});
  await h.core.status(); await flush();
  const invalidations = h.messages.filter(message => message.type === 'mfVaultChanged410');
  assert.ok(invalidations.some(message => message.keys.includes('mfPersonal4')));
  assert.ok(invalidations.every(message => Object.keys(message).sort().join(',') === 'epoch,keys,type'));
  assert.ok(!JSON.stringify(h.messages).includes('FICTIONAL SECRET SENTINEL'));
  assert.ok(!JSON.stringify(h.local.snapshot()).includes('FICTIONAL SECRET SENTINEL'));
});

test('manual force during an automatic freshness check still starts collection', {timeout: 10000}, async () => {
  const h = backgroundHarness(), held = gate(); h.cacheGetGate = held;
  const state = await h.setup(); await held.entered;
  // The real automatic job has read the fresh cache but cannot check it yet.
  // Await the real start() call so the force request is handled before release.
  await h.context.start(true, false, state.epoch);
  assert.equal(h.collections.length, 0);
  held.release(); await h.collectionStarted.entered;
  assert.equal(h.collections.length, 1);
  assert.equal(h.collections[0].target, 'offscreen42');
});

test('full encrypted restore cancels pending sync and ignores its late result without restarting it', {timeout: 10000}, async () => {
  const h = backgroundHarness(), state = await h.setup();
  const backup = (await h.rpc('exportBackup', {epoch: state.epoch})).value;
  await h.send({type: 'mfStart41', force: true, epoch: state.epoch});
  await h.collectionStarted.entered;
  assert.equal(h.collections.length, 1); const job = h.collections[0];
  const revision = (await h.rpc('read', {keys: [], epoch: state.epoch})).value.revision;
  const held = gate(); h.restoreGate = held;
  const pending = h.rpc('restoreBackup', {envelope: backup, passphrase: PASS, expectedRevision: revision, epoch: state.epoch});
  await held.entered; h.chrome.alarms.onAlarm.emit({name: 'mfAutoSync41'});
  await h.send({type: 'mfResult42', id: job.id, phase: 'ready', account: '101', courses: [{id: '17', title: 'STALE SYNC RESULT'}], events: [], at: Date.now()}, {id: EXT, url: ROOT + 'offscreen.html'});
  held.release(); assert.equal((await pending).ok, true); await h.core.status(); await flush();
  assert.equal(h.collections.length, 1); assert.ok(h.messages.some(m => m.target === 'offscreen42' && m.type === 'cancel'));
  const values = (await h.rpc('get', {keys: 'mfPopupCache4', epoch: state.epoch})).value;
  assert.equal(values.mfPopupCache4.courses[0].title, 'Fictional course');
});

test('broker refuses encrypted restore without the revision captured before preview', async () => {
  const h = backgroundHarness(), state = await h.setup();
  const backup = (await h.rpc('exportBackup', {epoch: state.epoch})).value;
  const before = h.local.snapshot();
  const result = await h.rpc('restoreBackup', {envelope: backup, passphrase: PASS, epoch: state.epoch});
  assert.equal(result.ok, false); assert.equal(result.error.code, 'VAULT_INPUT');
  assert.deepEqual(h.local.snapshot(), before);
});

test('a pending pre-restore assignment observation cannot overwrite the restored cache', async () => {
  const h = backgroundHarness(), state = await h.setup();
  const backup = (await h.rpc('exportBackup', {epoch: state.epoch})).value;
  const cache = seed().mfPopupCache4; cache.courses[0].title = 'FICTIONAL BEFORE RESTORE';
  await h.rpc('set', {values: {mfPopupCache4: cache}, epoch: state.epoch});
  const revision = (await h.rpc('read', {keys: [], epoch: state.epoch})).value.revision;
  const held = gate(); h.cacheGetGate = held;
  const href = 'https://moodle.colman.ac.il/mod/assign/view.php?id=701';
  const observing = h.send({type: 'mfAssignmentObserved42', epoch: state.epoch, account: '101', cid: '17',
    assignment: {href, title: 'FICTIONAL OBSERVATION', statusKnown: true, status: 'pending', done: false, checkedAt: Date.now()}},
    {id: EXT, frameId: 0, tab: {id: 77}, url: href});
  await held.entered;
  const restoring = h.rpc('restoreBackup', {envelope: backup, passphrase: PASS, expectedRevision: revision, epoch: state.epoch});
  await flush();
  assert.equal(h.restoreCalls, 0, 'restore waits for the same cache-mutation queue');
  held.release(); await observing; assert.equal((await restoring).ok, true);
  const restored = (await h.rpc('get', {keys: 'mfPopupCache4', epoch: state.epoch})).value.mfPopupCache4;
  assert.equal(restored.courses[0].title, 'Fictional course');
  assert.ok(!restored.courses[0].info?.assignments?.some(item => item.href === href));
});

function clientHarness({origin = ROOT, unlocked = true} = {}) {
  const h = {state: {state: unlocked ? 'unlocked' : 'locked', initialized: true, unlocked, migrationPending: false, epoch: unlocked ? 'session-A' : null, revision: unlocked ? 'revision-A' : null, controlToken: 'control-A'}, calls: [], holdGet: null, holdStatus: null, data: {mfPersonal4: [{title: 'FICTIONAL VALUE'}]}, conflict: false};
  const messages = event();
  const chrome = {runtime: {id: EXT, getURL: file => ROOT + file, onMessage: messages, async sendMessage(message) {
    h.calls.push(copy(message));
    if (message.type !== 'mfVault410') return {ok: true, started: true};
    if (message.action === 'status') {const value = copy(h.state), held = h.holdStatus; if (held) {h.holdStatus = null; held.enter(); await held.wait;} return {ok: true, value};}
    if (message.action === 'get') {const value = copy(h.data), held = h.holdGet; if (held) {h.holdGet = null; held.enter(); await held.wait;} return {ok: true, value};}
    if (message.action === 'read') return {ok: true, value: {values: copy(h.data), revision: h.state.revision}};
    if (message.action === 'compareAndSet') {if (h.conflict) {h.conflict = false; h.data.mfOther = 'concurrent'; return {ok: false, error: {code: 'VAULT_CONFLICT'}};} h.data = {...h.data, ...copy(message.values)}; return {ok: true, value: {revision: 'next'}};}
    return {ok: true, value: copy(h.state)};
  }}};
  const ctx = vm.createContext({chrome, location: new URL(origin.startsWith('http') ? origin : ROOT + 'workspace.html'), URL});
  vm.runInContext(source('vault-client.js'), ctx);
  h.api = ctx.MFVaultClient; h.platform = ctx.MFPlatform;
  h.emit = message => messages.emit(message, workerSender);
  h.lock = () => {h.state = {...h.state, state: 'locked', unlocked: false, epoch: null, revision: null, controlToken: 'control-lock'}; h.emit({type: 'mfVaultStatus410', status: h.state});};
  h.unlock = () => {h.state = {...h.state, state: 'unlocked', unlocked: true, epoch: 'session-B', revision: 'revision-B', controlToken: 'control-B'}; h.emit({type: 'mfVaultStatus410', status: h.state});};
  return h;
}

test('client drops a fetched invalidation after lock and never trusts a delayed unlock notice', async () => {
  const h = clientHarness(); await h.api.status(); const seen = []; h.platform.storage.onChanged.addListener(value => seen.push(value));
  const held = gate(); h.holdGet = held;
  h.emit({type: 'mfVaultChanged410', keys: ['mfPersonal4'], epoch: 'session-A'}); await held.entered;
  h.lock(); held.release(); await flush(); await flush();
  assert.equal(seen.length, 0); assert.equal(h.api.peekStatus().unlocked, false);
  h.emit({type: 'mfVaultStatus410', status: {state: 'unlocked', unlocked: true, epoch: 'STALE'}});
  await flush(); assert.equal(h.api.peekStatus().unlocked, false);
});

test('client entry guards reject pre-lock password and mutation intents before their first await', async () => {
  for (const action of ['unlock', 'set']) {
    const h = clientHarness({unlocked: action !== 'unlock'}); await h.api.status();
    const pending = action === 'unlock' ? h.api.unlock(PASS) : h.platform.storage.local.set({mfPersonal4: [{title: 'STALE'}]});
    h.lock();
    await assert.rejects(pending, e => e.code === 'VAULT_SESSION_CHANGED');
    assert.ok(!h.calls.some(call => call.action === action), 'an invalidated action is never sent');
  }
});

test('a second status response cannot replay a password action waiting on the initial ready query', async () => {
  const h = clientHarness({unlocked: false}), held = gate(); h.holdStatus = held;
  h.api.subscribeStatus(() => {}); await held.entered;
  await h.api.status(); // A separate UI status query can render the unlock form.
  const pending = h.api.unlock(PASS); h.lock(); held.release();
  await assert.rejects(pending, e => e.code === 'VAULT_SESSION_CHANGED');
  await flush(); assert.ok(!h.calls.some(call => call.action === 'unlock'));
});

test('client same-session CAS retries preserve concurrent fields but never cross an unlock boundary', async () => {
  const h = clientHarness(); await h.api.status(); h.conflict = true;
  await h.api.update(null, values => ({...values, mfPersonal4: [{title: 'new fictional task'}]}));
  assert.equal(h.data.mfOther, 'concurrent'); assert.equal(h.calls.filter(c => c.action === 'compareAndSet').length, 2);
  const held = gate(); const pending = h.api.update(['mfPersonal4'], async values => {held.enter(); await held.wait; return values;});
  await held.entered; h.lock(); h.unlock(); await flush(); held.release();
  await assert.rejects(pending, e => e.code === 'VAULT_SESSION_CHANGED');
  assert.equal(h.calls.filter(c => c.action === 'compareAndSet').length, 2);
});

test('worker restart control-token refresh does not invalidate ordinary same-epoch client reads', async () => {
  const h = clientHarness(); await h.api.status(); const held = gate(); h.holdGet = held;
  const pending = h.platform.storage.local.get('mfPersonal4'); await held.entered;
  h.state.controlToken = 'new-worker-token'; h.emit({type: 'mfVaultStatus410', status: h.state}); await flush();
  held.release(); assert.equal((await pending).mfPersonal4[0].title, 'FICTIONAL VALUE');
});

test('portal invalidations request only its settings, and runtime actions carry the current epoch', async () => {
  const h = clientHarness({origin: 'https://wwwi.colman.ac.il/yedion/fictional.aspx'}); await h.api.status();
  h.emit({type: 'mfVaultChanged410', keys: ['mfStudy46', 'mfMidanetAppearance'], epoch: 'session-A'}); await flush();
  assert.deepEqual(h.calls.find(c => c.action === 'get').keys, ['mfMidanetAppearance']);
  await h.platform.runtime.sendMessage({type: 'mfClear41'});
  assert.equal(h.calls.find(c => c.type === 'mfClear41').epoch, 'session-A');
});

test('same-origin reader aborts an in-flight collection and suppresses its late result after lock', async () => {
  const message = event(), sent = [], observers = []; let listener, pendingSignal;
  const held = gate(), chrome = {runtime: {id: EXT, getURL: value => ROOT + value, onMessage: message, async sendMessage(value) {sent.push(copy(value));}}};
  const ctx = vm.createContext({chrome, AbortController, location: new URL('https://moodle.colman.ac.il/course/view.php?id=17'), document: {},
    MFVaultClient: {subscribeStatus(fn) {listener = fn; fn({unlocked: false, epoch: null});}},
    collect42: async ({signal}) => {pendingSignal = signal; held.enter(); await held.wait; return {phase: 'ready', courses: [{title: 'LATE FICTIONAL'}]};},
    setTimeout: () => 1, clearTimeout() {}, MutationObserver: class {constructor(fn) {observers.push(fn);} observe() {}}});
  vm.runInContext(source('sync-content.js'), ctx);
  const send = (value, sender = workerSender) => {let reply; message.emit(value, sender, result => {reply = result;}); return reply;};
  assert.equal(send({type: 'mfPing42'}).ok, false);
  assert.equal(send({type: 'mfCollect42', id: 'bad', epoch: 'A'}).accepted, false);
  listener({unlocked: true, epoch: 'A'});
  assert.equal(send({type: 'mfCollect42', id: 'job', epoch: 'A'}).accepted, true); await held.entered;
  listener({unlocked: false, epoch: null}); assert.equal(pendingSignal.aborted, true);
  listener({unlocked: true, epoch: 'B'}); held.release(); await flush();
  assert.ok(!sent.some(value => value.type === 'mfResult42'));
  assert.equal(send({type: 'mfPing42'}, moodle), undefined, 'a content sender cannot impersonate the worker');
});

test('Moodle stays original while locked, exposes an unlock action, and performs no cache read/write', async () => {
  const elements = new Map(); let reads = 0, writes = 0, opens = 0;
  const element = tag => ({tagName: tag, attrs: {}, children: [], style: {}, setAttribute(k,v) {this.attrs[k] = v;}, append(...children) {this.children.push(...children); for (const child of children) if (child.id) elements.set(child.id, child);}});
  const body = element('body'); body.classList = {remove() {}, add() {throw Error('locked UI must not hide Moodle');}};
  const ctx = vm.createContext({location: new URL('https://moodle.colman.ac.il/course/view.php?id=17'), document: {body, getElementById: id => elements.get(id), createElement: element},
    MFFocus47: {homePath: () => false, clean: value => String(value || '')}, MFCourseView: {defaults: () => ({})}, MFStudy46: {normalize: () => ({}), forAccount: () => ({})},
    MFPlatform: {storage: {local: {async get() {reads++; return {};}, async set() {writes++;}}, onChanged: event()}},
    MFVaultClient: {subscribeStatus(fn) {fn({unlocked: false, epoch: null});}, async openUnlock() {opens++;}},
    matchMedia: () => ({matches: false, addEventListener() {}}), clearTimeout() {}, console});
  vm.runInContext(source('content.js'), ctx);
  const button = elements.get('mf-toggle'); assert.match(button.textContent, /פתיחת Moodle Focus/);
  button.onclick(); await flush(); assert.equal(opens, 1); assert.equal(reads, 0); assert.equal(writes, 0); assert.equal(elements.has('mf-panel'), false);
});

test('lock clears existing reminders and removes a notification whose creation finishes late', async () => {
  const held = gate(), changed = event(), listeners = [], cleared = [], notes = {existing: {}}, calls = [];
  let state = {state: 'locked', unlocked: false, epoch: null}, badge = '', updates = 0;
  const vault = {status: async () => copy(state), peekStatus: () => copy(state), subscribeStatus(fn) {listeners.push(fn); fn(copy(state));}, async update() {updates++;}};
  const chrome = {runtime: {getURL: file => ROOT + file, onInstalled: event(), onStartup: event()},
    alarms: {onAlarm: event(), async get() {return {};}, async create() {}}, permissions: {async contains() {return true;}},
    action: {async setBadgeBackgroundColor() {}, async setBadgeText({text}) {badge = text;}, async setTitle() {}},
    notifications: {async getAll() {return copy(notes);}, async clear(id) {cleared.push(id); delete notes[id];},
      async create() {held.enter(); await held.wait; notes.late = {}; return 'late';}}
  };
  const storage = {onChanged: changed, local: {async get() {calls.push('read'); return {mfPopupCache4: {account: '101'}, mfSyncState41: {phase: 'ready'}, mfStudy46: {notify: true}};}}};
  const study = {KEY: 'mfStudy46', normalize: value => value, assignmentEvents: () => [{}], urgent: items => items, notices: () => ({newCount: 1, dueCount: 0, ledger: {seen: ['fictional']}})};
  const ctx = vm.createContext({chrome, MFPlatform: {storage}, MFVaultClient: vault, MFStudy46: study});
  vm.runInContext(source('study-notify.js'), ctx); await flush();
  assert.equal(calls.length, 0); assert.ok(cleared.includes('existing')); assert.equal(badge, '');
  state = {state: 'unlocked', unlocked: true, epoch: 'A'}; for (const fn of listeners) fn(copy(state)); await held.entered;
  state = {state: 'locked', unlocked: false, epoch: null}; for (const fn of listeners) fn(copy(state));
  held.release(); await flush(); await flush();
  assert.ok(cleared.includes('late')); assert.equal(badge, ''); assert.equal(updates, 0, 'no notification ledger write after lock');
});
