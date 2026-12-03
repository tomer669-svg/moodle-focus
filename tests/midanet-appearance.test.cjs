'use strict';
// Lifecycle and DOM-operation unit tests with fictional nodes/API fakes.
// These do not verify the portal's real markup or native Chrome rendering.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const KEY = 'mfMidanetAppearance', ORIGIN = 'https://wwwi.colman.ac.il/*';
const MATCH = 'https://wwwi.colman.ac.il/yedion/*', ID = 'mf-midanet-appearance';
const EXT = 'a'.repeat(32), clone = value => value === undefined ? undefined : JSON.parse(JSON.stringify(value));
const source = file => fs.readFileSync(path.join(__dirname, '../moodle-local', file), 'utf8');
const flush = () => new Promise(resolve => setImmediate(resolve));
function event() {
  const listeners = [];
  return {listeners, addListener(fn) {listeners.push(fn);}, emit(...args) {for (const fn of listeners) fn(...args);}};
}
function platform(settings = {mode: 'off', font: 'normal'}, granted = false) {
  const h = {data: {[KEY]: clone(settings)}, granted, requestResult: true, calls: [], registered: new Map(), tabs: [{id: 1, url: 'https://wwwi.colman.ac.il/yedion/fictional.aspx'}], failMessages: false, failQuery: false, failRegistration: false};
  const changed = event(), removed = event();
  const vaultListeners = new Set();
  h.vaultState = {state: 'unlocked', initialized: true, unlocked: true, epoch: 'fictional-session', revision: 'fictional-revision'};
  h.vault = {status: async () => clone(h.vaultState), peekStatus: () => clone(h.vaultState), subscribeStatus(fn) {vaultListeners.add(fn); fn(clone(h.vaultState)); return () => vaultListeners.delete(fn);}};
  h.lock = () => {h.vaultState = {...h.vaultState, state: 'locked', unlocked: false, epoch: null}; for (const fn of vaultListeners) fn(clone(h.vaultState));};
  const origins = value => assert.deepEqual(clone(value), {origins: [ORIGIN]});
  h.api = {
    storage: {onChanged: changed, local: {
      async get(key) {assert.equal(key, KEY, 'appearance must not read academic storage'); h.calls.push(['get', key]); return {[KEY]: clone(h.data[KEY])};},
      async set(value) {
        assert.deepEqual(Object.keys(value), [KEY]);
        assert.deepEqual(Object.keys(value[KEY]).sort(), ['font', 'mode']);
        h.calls.push(['set', clone(value)]); const oldValue = h.data[KEY]; h.data[KEY] = clone(value[KEY]);
        if (JSON.stringify(oldValue) !== JSON.stringify(value[KEY])) changed.emit({[KEY]: {oldValue, newValue: clone(value[KEY])}}, 'local');
      }
    }},
    permissions: {
      onRemoved: removed,
      async contains(value) {origins(value); h.calls.push(['contains']); return h.granted;},
      request(value) {origins(value); h.calls.push(['request']); return Promise.resolve(h.requestResult).then(ok => {if (ok) h.granted = true; return ok;});},
      async remove(value) {origins(value); h.calls.push(['remove']); h.granted = false; removed.emit({origins: [ORIGIN]}); return true;}
    },
    runtime: {
      id: EXT, getURL: value => 'chrome-extension://' + EXT + '/' + value.replace(/^\//, ''),
      onMessage: event(), onInstalled: event(), onStartup: event(),
      async sendMessage(message) {assert.deepEqual(clone(message), {type: 'mfMidanetAppearance'}); h.calls.push(['message']); return {ok: true, reloadRequired: false};}
    },
    tabs: {
      onRemoved: event(),
      async query(value) {assert.deepEqual(clone(value), {url: [MATCH]}); if (h.failQuery) throw Error('query'); return clone(h.tabs);},
      async sendMessage(tabId, message, options) {
        assert.deepEqual(clone(message), {type: 'mfMidanetAppearanceRestore'}); assert.deepEqual(clone(options), {frameId: 0});
        h.calls.push(['restore', tabId]); if (h.failMessages) throw Error('no receiver'); return {restored: true};
      }
    },
    scripting: {
      async getRegisteredContentScripts(value) {assert.deepEqual(clone(value), {ids: [ID]}); return clone([...h.registered.values()].filter(entry => value.ids.includes(entry.id)));},
      async registerContentScripts(entries) {
        if (h.failRegistration) throw Error('registration unavailable');
        for (const entry of entries) {if (h.registered.has(entry.id)) throw Error('duplicate registration'); h.registered.set(entry.id, clone(entry));}
        h.calls.push(['register', clone(entries)]);
      },
      async unregisterContentScripts(value) {assert.deepEqual(clone(value), {ids: [ID]}); value.ids.forEach(id => h.registered.delete(id)); h.calls.push(['unregister']);},
      async executeScript(value) {
        assert.deepEqual(clone(value.target.frameIds), [0]);
        h.calls.push([value.files ? 'inject' : 'cleanup', value.target.tabId]);
        if (value.files) assert.deepEqual(clone(value.files), ['vault-client.js', 'midanet-appearance.js']);
        return [{result: undefined}];
      }
    }
  };
  return h;
}
function worker(h) {
  const ctx = vm.createContext({chrome: h.api, MFPlatform: h.api, MFVaultClient: h.vault, URL});
  vm.runInContext(source('midanet-appearance-worker.js'), ctx);
  return {ctx, api: ctx.MFMidanetAppearanceWorker};
}
class Element {
  constructor(tag) {this.tagName = tag.toUpperCase(); this.nodeType = 1; this.childNodes = []; this.parentNode = null; this.attributes = new Map(); this.style = {cssText: ''}; this._text = ''; this.value = '';}
  get children() {return this.childNodes;}
  get isConnected() {return this.root === true || !!this.parentNode?.isConnected;}
  get id() {return this.getAttribute('id') || '';}
  set id(value) {this.setAttribute('id', value);}
  get textContent() {return this._text + this.childNodes.map(child => child.textContent).join('');}
  set textContent(value) {this._text = String(value); this.childNodes = [];}
  setAttribute(key, value) {this.attributes.set(key, String(value));}
  getAttribute(key) {return this.attributes.get(key) ?? null;}
  removeAttribute(key) {this.attributes.delete(key);}
  append(...nodes) {for (const node of nodes) {node.remove(); node.parentNode = this; this.childNodes.push(node);}}
  remove() {if (this.parentNode) {this.parentNode.childNodes = this.parentNode.childNodes.filter(node => node !== this); this.parentNode = null;}}
}
function dom() {
  const html = new Element('html'); html.root = true;
  const head = new Element('head'), body = new Element('body'); html.append(head, body);
  const observers = [], selectors = [];
  const walk = node => [node, ...node.children.flatMap(walk)];
  const secret = new Element('input');
  Object.defineProperty(secret, 'value', {get() {throw Error('credential values must never be read');}});
  const document = {
    documentElement: html, head, body, credentials: false,
    createElement: tag => new Element(tag),
    getElementById: id => walk(html).find(node => node.id === id) || null,
    querySelector(selector) {selectors.push(selector); assert.match(selector, /type="password"/); return this.credentials ? secret : null;}
  };
  class MutationObserver {
    constructor(callback) {this.callback = callback; this.active = false; observers.push(this);}
    observe(target, options) {this.active = true; this.options = options;}
    disconnect() {this.active = false;}
  }
  return {document, MutationObserver, observers, selectors, walk, mutate() {for (const observer of observers) if (observer.active) observer.callback([]);}};
}
function content(h, d = dom(), href = 'https://wwwi.colman.ac.il/yedion/fictional.aspx') {
  const frame = {}, url = new URL(href);
  const ctx = vm.createContext({chrome: h.api, MFPlatform: h.api, MFVaultClient: h.vault, URL, location: url, top: frame, self: frame, document: d.document, MutationObserver: d.MutationObserver});
  vm.runInContext(source('midanet-appearance.js'), ctx);
  return {ctx, dom: d};
}
function ui(h, demo = false) {
  const d = dom(), main = new Element('main'); d.document.body.append(main);
  const nodes = (tag, cls, text) => {const node = new Element(tag); node.className = cls || ''; if (text != null) node.textContent = text; return node;};
  const sandbox = {MF_DEMO: demo, main, nodes, panel: title => {const p = nodes('section'); p.append(nodes('h2', '', title)); return p;}, b: (text, fn, cls) => {const button = nodes('button', cls, text); button.onclick = fn; return button;}};
  if (demo) Object.defineProperty(sandbox, 'chrome', {get() {throw Error('demo must never access real Chrome');}});
  else {sandbox.chrome = h.api; sandbox.MFPlatform = h.api; sandbox.MFVaultClient = h.vault;}
  const ctx = vm.createContext(sandbox);
  vm.runInContext(source('midanet-appearance-ui.js'), ctx);
  assert.equal(main.children.length, 0, 'UI module must not auto-render');
  ctx.MFMidanetAppearanceUI.render();
  const all = () => d.walk(main), button = text => all().find(node => node.tagName === 'BUTTON' && node.textContent === text);
  const select = label => all().find(node => node.tagName === 'SELECT' && node.getAttribute('aria-label') === label);
  return {ctx, main, all, button, select};
}

test('worker settings allowlist, default off, and lifecycle reconciliation never request permission', async () => {
  const h = platform({mode: 'off', font: 'large', academic: 'FICTIONAL IGNORED'});
  const w = worker(h); await w.api.reconcile();
  assert.deepEqual(clone(w.api.normalize({mode: 'unexpected', font: 'huge', credentials: 'IGNORE'})), {mode: 'off', font: 'normal'});
  assert.deepEqual(h.data[KEY], {mode: 'off', font: 'large'});
  assert.equal(h.registered.size, 0);
  assert.ok(h.calls.every(call => call[0] !== 'request' && call[0] !== 'inject'));
  h.granted = true; h.data[KEY] = {mode: 'light', font: 'normal'};
  h.api.runtime.onStartup.emit(); await w.api.reconcile(); assert.ok(h.registered.has(ID));
  h.api.runtime.onInstalled.emit(); await w.api.reconcile(); assert.equal(h.registered.size, 1);
});

test('enabled theme registers only a persistent isolated portal top-frame script and injects valid tabs', async () => {
  const h = platform({mode: 'dark', font: 'large'}, true);
  h.tabs.push({id: 2, url: 'https://moodle.colman.ac.il/my/'}, {id: 3, url: 'https://wwwi.colman.ac.il/other/'}, {id: 4, url: 'https://wwwi.colman.ac.il.evil.invalid/yedion/'});
  h.registered.set('unrelated-script', {id: 'unrelated-script'});
  const w = worker(h); await w.api.reconcile();
  assert.deepEqual(h.registered.get(ID), {id: ID, matches: [MATCH], js: ['vault-client.js', 'midanet-appearance.js'], runAt: 'document_idle', allFrames: false, persistAcrossSessions: true, world: 'ISOLATED'});
  assert.ok(h.registered.has('unrelated-script'));
  assert.deepEqual([...new Set(h.calls.filter(call => call[0] === 'inject').map(call => call[1]))], [1]);
  assert.equal(h.calls.filter(call => call[0] === 'register').length, 1);
});

test('off and permission revocation remove only the managed registration and restore open content', async () => {
  const h = platform({mode: 'dark', font: 'large'}, true), w = worker(h); await w.api.reconcile();
  h.registered.set('unrelated-script', {id: 'unrelated-script'});
  await h.api.storage.local.set({[KEY]: {mode: 'off', font: 'large'}});
  const off = await w.api.reconcile();
  assert.equal(off.active, false); assert.ok(!h.registered.has(ID)); assert.ok(h.registered.has('unrelated-script'));
  assert.ok(h.calls.some(call => call[0] === 'restore'));
  await h.api.storage.local.set({[KEY]: {mode: 'dark', font: 'large'}}); await w.api.reconcile();
  h.granted = false; h.failMessages = true; h.failQuery = true;
  h.api.permissions.onRemoved.emit({origins: [ORIGIN]});
  const revoked = await w.api.reconcile();
  assert.deepEqual(h.data[KEY], {mode: 'off', font: 'large'}); assert.ok(!h.registered.has(ID));
  assert.equal(revoked.reloadRequired, true); assert.ok(h.calls.every(call => call[0] !== 'request'));
});

test('vault lock restores portal presentation and unregisters injection without erasing saved settings', async () => {
  const h = platform({mode: 'dark', font: 'large'}, true), w = worker(h), c = content(h);
  await w.api.reconcile(); await c.ctx.__mfMidanetAppearance.refresh();
  assert.equal(c.dom.document.documentElement.getAttribute('data-mf-midanet-mode'), 'dark');
  h.calls.length = 0; h.lock();
  assert.equal(c.dom.document.documentElement.getAttribute('data-mf-midanet-mode'), null);
  const result = await w.api.reconcile();
  assert.equal(result.locked, true); assert.equal(result.active, false);
  assert.ok(!h.registered.has(ID));
  assert.deepEqual(h.data[KEY], {mode: 'dark', font: 'large'});
  assert.ok(h.calls.every(call => !['get', 'set', 'inject', 'request'].includes(call[0])));
});

test('a previously styled tab that navigates away never receives fallback script execution', async () => {
  const h = platform({mode: 'light', font: 'normal'}, true), w = worker(h); await w.api.reconcile();
  h.tabs = [{id: 1, url: 'https://moodle.colman.ac.il/my/'}]; h.failMessages = true; h.calls.length = 0;
  await h.api.storage.local.set({[KEY]: {mode: 'off', font: 'normal'}}); await w.api.reconcile();
  assert.ok(h.calls.every(call => call[0] !== 'inject' && call[0] !== 'cleanup'));
});

test('worker messages require same-extension popup/workspace URLs, and failures return a safe status', async () => {
  const h = platform(), w = worker(h); await w.api.reconcile();
  const handler = h.api.runtime.onMessage.listeners[0]; let replies = 0;
  for (const sender of [{id: EXT, url: 'https://wwwi.colman.ac.il/yedion/fictional.aspx'}, {id: 'other', url: h.api.runtime.getURL('workspace.html')}, {id: EXT, url: h.api.runtime.getURL('demo.html')}])
    assert.equal(handler({type: 'mfMidanetAppearance'}, sender, () => replies++), undefined);
  assert.equal(replies, 0);
  const send = () => new Promise(resolve => assert.equal(handler({type: 'mfMidanetAppearance'}, {id: EXT, url: h.api.runtime.getURL('workspace.html?view=midanet')}, resolve), true));
  assert.equal((await send()).ok, true);
  h.granted = true; h.data[KEY] = {mode: 'dark', font: 'normal'}; h.failRegistration = true;
  assert.deepEqual(clone(await send()), {ok: false, reloadRequired: true});
});

test('content theme is reentrant, changes only its own presentation nodes, and restores cleanly', async () => {
  const h = platform({mode: 'dark', font: 'large'}, true), d = dom();
  const original = new Element('style'); original.id = 'portal-original-style'; original.textContent = 'FICTIONAL PORTAL CSS'; d.document.head.append(original);
  const c = content(h, d); await c.ctx.__mfMidanetAppearance.refresh();
  assert.equal(d.document.documentElement.getAttribute('data-mf-midanet-mode'), 'dark');
  assert.equal(d.document.documentElement.getAttribute('data-mf-midanet-font'), 'large');
  vm.runInContext(source('midanet-appearance.js'), c.ctx); await c.ctx.__mfMidanetAppearance.refresh();
  assert.equal(d.walk(d.document.documentElement).filter(node => node.id === 'mf-midanet-appearance-style').length, 1);
  assert.equal(h.api.storage.onChanged.listeners.length, 1);
  const toolbar = d.document.getElementById('mf-midanet-appearance-restore'); toolbar.onclick(); await flush();
  assert.deepEqual(h.data[KEY], {mode: 'off', font: 'large'});
  assert.equal(d.document.documentElement.getAttribute('data-mf-midanet-mode'), null);
  assert.equal(d.document.getElementById('mf-midanet-appearance-style'), null);
  assert.equal(d.document.getElementById('mf-midanet-appearance-restore'), null);
  assert.equal(original.isConnected, true); assert.equal(original.textContent, 'FICTIONAL PORTAL CSS');
});

test('password/OTP metadata suspends the theme without reading credential values or hiding portal nodes', async () => {
  const h = platform({mode: 'light', font: 'normal'}, true), d = dom(); d.document.credentials = true;
  const c = content(h, d); await c.ctx.__mfMidanetAppearance.refresh();
  assert.equal(d.document.documentElement.getAttribute('data-mf-midanet-mode'), null);
  assert.ok(d.selectors.every(selector => selector.includes('one-time-code')));
  assert.ok(d.observers.every(observer => !observer.options.attributeFilter.includes('value')));
  d.document.credentials = false; d.mutate();
  assert.equal(d.document.documentElement.getAttribute('data-mf-midanet-mode'), 'light');
  d.document.credentials = true; d.mutate();
  assert.equal(d.document.documentElement.getAttribute('data-mf-midanet-mode'), null);
  assert.ok(h.calls.every(call => call[0] !== 'set'));
});

test('content storage changes apply only the appearance key; unrelated sites do nothing', async () => {
  const h = platform({mode: 'light', font: 'normal'}, true), c = content(h); await c.ctx.__mfMidanetAppearance.refresh();
  h.api.storage.onChanged.emit({mfPopupCache4: {newValue: 'UNREAD FICTIONAL DATA'}}, 'local');
  assert.equal(c.dom.document.documentElement.getAttribute('data-mf-midanet-mode'), 'light');
  await h.api.storage.local.set({[KEY]: {mode: 'dark', font: 'large'}});
  assert.equal(c.dom.document.documentElement.getAttribute('data-mf-midanet-mode'), 'dark');
  const other = platform({mode: 'dark', font: 'normal'}, true);
  assert.equal(content(other, dom(), 'https://moodle.colman.ac.il/my/').ctx.__mfMidanetAppearance, undefined);
  assert.equal(other.calls.length, 0);
});

test('UI requests permission in the direct click stack, then writes only allowlisted settings', async () => {
  const h = platform(), view = ui(h); await flush();
  let grant; h.requestResult = new Promise(resolve => {grant = resolve;}); h.calls.length = 0;
  view.select('מראה האתר').value = 'dark'; view.select('מראה האתר').onchange();
  view.select('גודל הכיתוב').value = 'large'; view.select('גודל הכיתוב').onchange();
  view.button('החלת העיצוב במידע־נט').onclick();
  assert.deepEqual(h.calls.map(call => call[0]), ['request']);
  grant(true); await flush();
  assert.deepEqual(h.data[KEY], {mode: 'dark', font: 'large'});
  assert.ok(h.calls.findIndex(call => call[0] === 'set') > h.calls.findIndex(call => call[0] === 'request'));
  assert.ok(h.calls.some(call => call[0] === 'message'));
});

test('denied permission does not save; original/revoke actions never request permission', async () => {
  const denied = platform(), deniedView = ui(denied); await flush(); denied.requestResult = false; denied.calls.length = 0;
  deniedView.select('מראה האתר').value = 'dark'; deniedView.select('מראה האתר').onchange();
  deniedView.button('החלת העיצוב במידע־נט').onclick(); await flush();
  assert.ok(denied.calls.every(call => call[0] !== 'set')); assert.match(deniedView.main.textContent, /לא ניתנה הרשאה/);
  const h = platform({mode: 'dark', font: 'large'}, true), view = ui(h); await flush(); h.calls.length = 0;
  await view.button('חזרה לתצוגה המקורית').onclick();
  assert.equal(h.data[KEY].mode, 'off'); assert.ok(h.calls.every(call => call[0] !== 'request'));
  await view.button('ביטול הגישה למידע־נט').onclick();
  assert.equal(h.granted, false);
  assert.ok(h.calls.findIndex(call => call[0] === 'message') < h.calls.findIndex(call => call[0] === 'remove'));
  assert.match(view.main.textContent, /רענן/);
});

test('permission revoked during save leaves the UI and stored preference off', async () => {
  const h = platform(), view = ui(h); await flush();
  h.api.runtime.sendMessage = async () => {h.granted = false; h.data[KEY] = {mode: 'off', font: 'normal'}; return {ok: true, active: false, permission: false, reloadRequired: true};};
  view.select('מראה האתר').value = 'dark'; view.select('מראה האתר').onchange();
  view.button('החלת העיצוב במידע־נט').onclick(); await flush();
  assert.equal(h.data[KEY].mode, 'off');
  assert.equal(view.select('מראה האתר').value, 'off');
  assert.match(view.main.textContent, /העיצוב אינו פעיל/);
  assert.doesNotMatch(view.main.textContent, /העיצוב נשמר למידע־נט/);
});

test('demo shows only fictional preview, disables host actions, and never accesses Chrome', async () => {
  const view = ui(null, true);
  view.select('מראה האתר').value = 'dark'; view.select('מראה האתר').onchange();
  view.select('גודל הכיתוב').value = 'large'; view.select('גודל הכיתוב').onchange();
  for (const label of ['החלת העיצוב במידע־נט', 'חזרה לתצוגה המקורית', 'ביטול הגישה למידע־נט']) {
    assert.equal(view.button(label).disabled, true); await view.button(label).onclick();
  }
  assert.match(view.main.textContent, /דוגמה פיקטיבית/);
  assert.match(view.main.textContent, /חשיבה יצירתית/);
  for (const file of ['midanet-appearance-worker.js', 'midanet-appearance.js']) {
    const sandbox = {MF_DEMO: true};
    Object.defineProperty(sandbox, 'chrome', {get() {throw Error('demo Chrome access');}});
    vm.runInContext(source(file), vm.createContext(sandbox));
  }
});
