(() => {
'use strict';
if (globalThis.MF_DEMO || globalThis.location?.pathname === '/demo.html' || globalThis.MFVaultClient) return;
const api = globalThis.chrome;
if (!api?.runtime?.sendMessage) return;
const TYPE = 'mfVault410', STATUS = 'mfVaultStatus410', CHANGED = 'mfVaultChanged410';
const listeners = new Set(), statusListeners = new Set();
let current = {state: 'locked', initialized: false, unlocked: false, migrationPending: false, revision: null, epoch: null};
let generation = 0, lockSignals = 0, known = false, initial = null, changesQueue = Promise.resolve();
const copy = value => value === undefined ? undefined : JSON.parse(JSON.stringify(value));
function failure(code, message) {
  const e = new Error(message || (code === 'VAULT_SESSION_CHANGED' ? 'הכספת ננעלה מאז תחילת הפעולה. פתח אותה ונסה שוב.' : 'יש לפתוח את הכספת כדי לגשת לנתונים.'));
  e.code = code; return e;
}
function safeStatus(value) {
  const state = ['unconfigured', 'locked', 'unlocked', 'corrupt'].includes(value?.state) ? value.state : 'locked';
  return {state, initialized: value?.initialized === true, unlocked: state === 'unlocked' && value?.unlocked === true,
    migrationPending: value?.migrationPending === true, revision: typeof value?.revision === 'string' ? value.revision : null,
    epoch: typeof value?.epoch === 'string' ? value.epoch : null, controlToken: typeof value?.controlToken === 'string' ? value.controlToken : null,
    ...(typeof value?.errorCode === 'string' ? {errorCode: value.errorCode} : {})};
}
function acceptStatus(value, lockSignal = false) {
  if (lockSignal) lockSignals++;
  const next = safeStatus(value);
  const changed = !known || ['state', 'initialized', 'unlocked', 'migrationPending', 'epoch', 'errorCode'].some(key => current[key] !== next[key]);
  if (!known || current.unlocked !== next.unlocked || current.epoch !== next.epoch || (!next.unlocked && current.controlToken !== next.controlToken)) generation++;
  current = next; known = true;
  if (changed) for (const fn of [...statusListeners]) {try {fn(copy(current));} catch {}}
  return copy(current);
}
async function rpc(action, payload = {}) {
  let reply;
  try {reply = await api.runtime.sendMessage({type: TYPE, action, ...payload});}
  catch {throw failure('VAULT_UNAVAILABLE', 'החיבור לכספת אינו זמין. פתח מחדש את חלון התוסף.');}
  if (!reply?.ok) {
    const code = typeof reply?.error?.code === 'string' ? reply.error.code : 'VAULT_UNAVAILABLE';
    if (code === 'VAULT_LOCKED') acceptStatus({...current, state: current.initialized ? 'locked' : 'unconfigured', unlocked: false, epoch: null, revision: null});
    throw failure(code, reply?.error?.message);
  }
  return reply.value;
}
async function getStatus() {
  const started = generation, value = await rpc('status');
  return started !== generation && known ? copy(current) : acceptStatus(value);
}
async function adminStatus(action, payload) {
  const entry = entrySnapshot(); await ready(); assertEntry(entry, true);
  const started = generation, value = await rpc(action, {...payload, controlToken: entry.known ? entry.controlToken : current.controlToken});
  if (started !== generation && known && value?.epoch !== current.epoch) throw failure('VAULT_SESSION_CHANGED');
  return acceptStatus(value);
}
function ready() {return known ? Promise.resolve(copy(current)) : initial || (initial = getStatus().catch(error => {initial = null; throw error;}));}
const entrySnapshot = () => ({generation, known, locks: lockSignals, controlToken: current.controlToken});
function assertEntry(entry, admin = false) {
  if (entry.locks !== lockSignals || entry.known && (entry.generation !== generation || admin && entry.controlToken !== current.controlToken)) throw failure('VAULT_SESSION_CHANGED');
}
async function protectedCall(action, payload) {
  const entry = entrySnapshot(); await ready(); assertEntry(entry);
  if (!current.unlocked) throw failure('VAULT_LOCKED');
  const started = generation, epoch = current.epoch;
  const result = await rpc(action, {...payload, epoch});
  if (!current.unlocked || started !== generation || epoch !== current.epoch) throw failure('VAULT_SESSION_CHANGED');
  return result;
}
async function update(keys, transform) {
  if (typeof transform !== 'function') throw new TypeError('A transform is required');
  const entry = entrySnapshot(); await ready(); assertEntry(entry);
  const started = generation, epoch = current.epoch;
  for (let attempt = 0; attempt < 5; attempt++) {
    if (!current.unlocked || started !== generation || epoch !== current.epoch) throw failure('VAULT_SESSION_CHANGED');
    const read = await protectedCall('read', {keys});
    const values = await transform(copy(read.values));
    if (!values || typeof values !== 'object' || Array.isArray(values)) throw new TypeError('The transform must return a data map');
    if (started !== generation || epoch !== current.epoch) throw failure('VAULT_SESSION_CHANGED');
    try {await protectedCall('compareAndSet', {values, expectedRevision: read.revision}); return copy(values);}
    catch (error) {if (error.code !== 'VAULT_CONFLICT' || attempt === 4) throw error;}
  }
}
function trustedWorker(sender) {
  if (sender?.id !== api.runtime.id || sender.tab) return false;
  return !sender.url || sender.url === api.runtime.getURL('background.js');
}
const portal = globalThis.location?.origin === 'https://wwwi.colman.ac.il';
const moodle = globalThis.location?.origin === 'https://moodle.colman.ac.il';
const moodleKeys = new Set(['mfPreferencesV3','mfFocusEnabled47','mfTheme42','mfCourseView43','mfStudy46','mfPopupCache4','mfSyncState41','mfLiveSnapshot4','mfPersonal4','mfLocalMarks41']);
api.runtime.onMessage.addListener((message, sender) => {
  if (!trustedWorker(sender)) return;
  if (message?.type === STATUS) {
    // A delayed unlock notification must never reopen an already locked UI.
    // Close immediately on lock; opening always confirms the worker's state.
    if (message.status?.unlocked !== true) acceptStatus(message.status, true);
    void getStatus().catch(() => {}); return;
  }
  if (message?.type !== CHANGED || !Array.isArray(message.keys)) return;
  const keys = [...new Set(message.keys.filter(key => typeof key === 'string' && key.startsWith('mf') && (!portal || key === 'mfMidanetAppearance') && (!moodle || moodleKeys.has(key))))];
  if (!keys.length) return;
  const started = generation, epoch = message.epoch;
  changesQueue = changesQueue.catch(() => {}).then(async () => {
    if (!known || !current.unlocked || started !== generation || epoch !== current.epoch) return;
    const values = await protectedCall('get', {keys});
    if (started !== generation || epoch !== current.epoch || !current.unlocked) return;
    const changes = {};
    for (const key of keys) changes[key] = Object.prototype.hasOwnProperty.call(values, key) ? {newValue: values[key]} : {};
    for (const fn of [...listeners]) {try {fn(copy(changes), 'local');} catch {}}
  }).catch(() => {});
});
const vault = {
  status: getStatus, getStatus, peekStatus: () => copy(current),
  subscribeStatus(fn) {
    if (typeof fn !== 'function') throw new TypeError('A listener is required');
    statusListeners.add(fn);
    if (known) {try {fn(copy(current));} catch {}}
    else void ready().catch(() => {if (statusListeners.has(fn)) {try {fn(copy(current));} catch {}}});
    return () => statusListeners.delete(fn);
  },
  setup: passphrase => adminStatus('setup', {passphrase}),
  unlock: passphrase => adminStatus('unlock', {passphrase}),
  lock: async () => {
    // Clear local gates immediately, before the round trip completes.
    acceptStatus({...current, state: current.initialized ? 'locked' : 'unconfigured', unlocked: false, epoch: null, revision: null}, true);
    return acceptStatus(await rpc('lock'));
  },
  openUnlock: () => rpc('open'),
  read: keys => protectedCall('read', {keys}),
  compareAndSet: (values, expectedRevision) => protectedCall('compareAndSet', {values, expectedRevision}),
  update,
  exportBackup: passphrase => protectedCall('exportBackup', {passphrase}),
  decryptBackup: (envelope, passphrase) => protectedCall('decryptBackup', {envelope, passphrase}),
  restoreBackup: (envelope, passphrase, expectedRevision) => protectedCall('restoreBackup', {envelope, passphrase, expectedRevision})
};
const platform = Object.create(api);
const runtime = Object.create(api.runtime);
Object.defineProperty(runtime, 'sendMessage', {value: async (message, ...args) => {
  if (!['mfStart41', 'mfClear41'].includes(message?.type)) return api.runtime.sendMessage(message, ...args);
  const entry = entrySnapshot(); await ready(); assertEntry(entry); if (!current.unlocked) throw failure('VAULT_LOCKED');
  const started = generation, epoch = current.epoch;
  const result = await api.runtime.sendMessage({...message, epoch}, ...args);
  if (started !== generation || epoch !== current.epoch || !current.unlocked) throw failure('VAULT_SESSION_CHANGED');
  if (result?.code?.startsWith('VAULT_')) throw failure(result.code);
  return result;
}});
Object.defineProperty(platform, 'runtime', {value: runtime});
Object.defineProperty(platform, 'storage', {value: Object.freeze({
  local: Object.freeze({
    get: keys => protectedCall('get', {keys: keys ?? null}),
    set: async values => {await protectedCall('set', {values});},
    remove: async keys => {await protectedCall('remove', {keys});}
  }),
  onChanged: Object.freeze({addListener: fn => listeners.add(fn), removeListener: fn => listeners.delete(fn), hasListener: fn => listeners.has(fn)})
})});
globalThis.MFPlatform = platform;
globalThis.MFVaultClient = Object.freeze(vault);
})();
