'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {webcrypto} = require('node:crypto');
const sources = ['vault-crypto.js', 'vault-worker.js'].map(name => fs.readFileSync(path.join(__dirname, '../moodle-local', name), 'utf8'));
const copy = value => value === undefined ? undefined : JSON.parse(JSON.stringify(value));
const PASS = 'fictional vault phrase 410', OTHER = 'different backup phrase 410';
const legacy = () => ({mfStudy46: {profiles: {'101': {notes: {a: 'פתק פיקטיבי'}, midanetGrades: {records: [{grade: '0'}]}}, '202': {notes: {b: 'another fictional account'}}}},
  mfPersonal4: [{title: 'fictional task'}], mfPopupCache4: {account: '101', courses: []}, mfPreferencesV3: {catalog: [{id: '42'}]},
  mfStudyAlertsLedger46: {'101': {seen: ['fictional']}}, mfMidanetAppearance: {mode: 'dark', font: 'large'}, mfUnknownFutureKey: {preserve: true}, unrelatedExtensionKey: {keep: true}});
function area(seed = {}) {
  let data = copy(seed);
  const calls = [], hooks = {};
  const api = {
    async setAccessLevel(value) {calls.push(['access', copy(value)]); if (hooks.access) await hooks.access(value);},
    async get(keys) {
      calls.push(['get', copy(keys)]); if (hooks.get) await hooks.get(keys);
      const out = {}, list = keys == null ? Object.keys(data) : typeof keys === 'string' ? [keys] : Array.isArray(keys) ? keys : Object.keys(keys);
      for (const key of list) if (Object.hasOwn(data, key)) out[key] = copy(data[key]);
      return out;
    },
    async set(values) {calls.push(['set', Object.keys(values)]); if (hooks.set) await hooks.set(values); data = {...data, ...copy(values)};},
    async remove(keys) {keys = typeof keys === 'string' ? [keys] : keys; calls.push(['remove', copy(keys)]); if (hooks.remove) await hooks.remove(keys); for (const key of keys) delete data[key];}
  };
  return {api, calls, hooks, snapshot: () => copy(data), replace: value => {data = copy(value);}, put: (key, value) => {data[key] = copy(value);}, drop: key => {delete data[key];}};
}
function harness(seed = {}, {real = false, local = area(seed), session = area()} = {}) {
  const cryptoHooks = {}, derived = [], derivedBuffers = [];
  // Bulk queue/failure tests retain real AES-GCM but reduce only test KDF work.
  // The first test below uses the full production 600,000 PBKDF2 iterations.
  const crypto = {getRandomValues: bytes => webcrypto.getRandomValues(bytes), subtle: {
    importKey: (...args) => webcrypto.subtle.importKey(...args),
    async deriveBits(algorithm, key, bits) {
      derived.push(copy(algorithm)); if (cryptoHooks.derive) await cryptoHooks.derive();
      const buffer = await webcrypto.subtle.deriveBits({...algorithm, iterations: real ? algorithm.iterations : 1}, key, bits);
      derivedBuffers.push(new Uint8Array(buffer)); return buffer;
    },
    async encrypt(...args) {if (cryptoHooks.encrypt) await cryptoHooks.encrypt(); return webcrypto.subtle.encrypt(...args);},
    decrypt: (...args) => webcrypto.subtle.decrypt(...args)
  }};
  const context = vm.createContext({crypto, TextEncoder, TextDecoder, Uint8Array, ArrayBuffer, console});
  for (const source of sources) vm.runInContext(source, context);
  const changes = [], states = [];
  const core = context.MFVaultWorker.create({local: local.api, session: session.api, crypto,
    onChange: value => changes.push(copy(value)), onStatus: value => states.push(copy(value))});
  return {core, context, C: context.MFVaultCrypto.create(crypto), K: context.MFVaultCrypto.KEYS, local, session, derived, derivedBuffers, cryptoHooks, changes, states};
}
const rejects = (promise, code) => assert.rejects(promise, error => error?.code === code);
function gate() {let entered, release; return {entered: new Promise(r => {entered = r;}), blocked: new Promise(r => {release = r;}), enter: () => entered(), release: () => release()};}

test('real WebCrypto uses AES-GCM-256 and 600k PBKDF2, preserves exact passphrase and survives offline unlock', async () => {
  const h = harness({mfText: 'נתוני דוגמה 🌍'}, {real: true}), pass = '  exact fictional phrase 🔐  ';
  await h.core.setup(pass);
  const env = h.local.snapshot()[h.K.vault];
  assert.equal(env.kdf.iterations, 600000); assert.equal(env.cipher.name, 'AES-GCM'); assert.equal(env.cipher.tagLength, 128);
  assert.equal(h.C.unb64(env.kdf.salt,16).length,16); assert.equal(h.C.unb64(env.cipher.iv,12).length,12);
  assert.equal(h.C.unb64(h.session.snapshot()[h.K.session].key,32).length,32);
  await h.core.lock();
  await rejects(h.core.unlock(pass.trim()), 'VAULT_AUTH');
  await h.core.unlock(pass);
  assert.deepEqual(copy(await h.core.get(null)), {mfText:'נתוני דוגמה 🌍'});
  assert.ok(h.derived.every(item => item.name === 'PBKDF2' && item.hash === 'SHA-256' && item.iterations === 600000));
});

test('migration preserves every mf key and account, verifies before deletion, and does not touch unrelated keys', async () => {
  const seed = legacy(), h = harness(seed);
  const before = await h.core.status();
  assert.equal(before.initialized,false); assert.equal(before.migrationPending,true); assert.equal(before.maxPlaintextBytes,2097152);
  await h.core.setup(PASS);
  const stored = h.local.snapshot(), expected = {...seed}; delete expected.unrelatedExtensionKey;
  assert.deepEqual(Object.keys(stored).sort(), [h.K.vault,'unrelatedExtensionKey'].sort());
  assert.deepEqual(copy(await h.core.get(null)), expected);
  assert.deepEqual(stored.unrelatedExtensionKey,seed.unrelatedExtensionKey);
  assert.ok(!JSON.stringify(stored).includes('fictional task')); assert.ok(!JSON.stringify(stored).includes(PASS));
  assert.ok(!JSON.stringify(stored).includes(h.session.snapshot()[h.K.session].key));
  const sequence=h.local.calls.map(([type,keys])=>type+':'+(Array.isArray(keys)?keys.join(','):''));
  assert.ok(sequence.indexOf('set:'+h.K.stage)<sequence.indexOf('set:'+h.K.vault));
  assert.ok(sequence.findIndex(x=>x.startsWith('remove:mfStudy46'))>sequence.indexOf('set:'+h.K.vault));
  for (const area of [h.local,h.session]) assert.deepEqual(area.calls[0],['access',{accessLevel:'TRUSTED_CONTEXTS'}]);
  assert.ok(h.changes.flat().every(key=>typeof key==='string'&&key.startsWith('mf')));
  assert.ok(!JSON.stringify(h.states).includes('fictional task'));
});

test('worker suspend resumes only from trusted volatile session; full session loss requires a new unlock', async () => {
  const h=harness({mfValue:{private:'fictional'}}); await h.core.setup(PASS);
  const oldRevision=(await h.core.read([])).revision;
  const resumed=harness({}, {local:h.local,session:h.session});
  await resumed.core.ready; assert.deepEqual(resumed.states,[]);
  assert.equal((await resumed.core.status()).unlocked,true);
  assert.equal((await resumed.core.read([])).revision,oldRevision); assert.ok(resumed.states.every(state=>state.unlocked));
  assert.equal(resumed.derived.length,0);
  assert.deepEqual(copy(await resumed.core.get('mfValue')),{mfValue:{private:'fictional'}});
  h.session.replace({});
  const restarted=harness({}, {local:h.local,session:h.session});
  assert.equal((await restarted.core.status()).unlocked,false);
  await rejects(restarted.core.get({mfValue:'must not be a fallback'}),'VAULT_LOCKED');
  await restarted.core.unlock(PASS);
  assert.notEqual((await restarted.core.read([])).revision,oldRevision);
});

test('selectors, internal-key exclusion and locked operations are fail closed', async () => {
  const h=harness();
  await rejects(h.core.get(null),'VAULT_NOT_CONFIGURED');
  for(const pass of ['short',' '.repeat(12),'\t'.repeat(16),'x'.repeat(1025)]) await rejects(h.core.setup(pass),'VAULT_INPUT');
  await h.core.setup(PASS); await h.core.set({mfA:1,mfB:{x:2}});
  const empty=await h.core.read([]); assert.deepEqual(copy(empty.values),{}); assert.equal(typeof empty.revision,'string');
  assert.deepEqual(copy(await h.core.get({mfA:0,mfMissing:3})),{mfA:1,mfMissing:3});
  for(const key of [h.K.vault,h.K.stage,h.K.session,'unrelated']) {
    await rejects(h.core.get(key),'VAULT_INPUT'); await rejects(h.core.set({[key]:'no'}),'VAULT_INPUT'); await rejects(h.core.remove(key),'VAULT_INPUT');
  }
  await h.core.lock(); assert.deepEqual(h.session.snapshot(),{});
  for(const call of [()=>h.core.get(null),()=>h.core.set({mfA:0}),()=>h.core.remove('mfA'),()=>h.core.exportBackup(),()=>h.core.transact(()=>{})]) await rejects(call(),'VAULT_LOCKED');
});

test('serialized writes, pure CAS conflicts, atomic transactions and stale-session rejection', async () => {
  const h=harness({mfCount:0}); await h.core.setup(PASS);
  await Promise.all([h.core.set({mfA:1}),h.core.set({mfB:2})]);
  const stale=await h.core.read('mfCount');
  const fresh=await h.core.compareAndSet({mfCount:1},stale.revision);
  assert.notEqual(fresh.revision,stale.revision);
  await rejects(h.core.compareAndSet({mfCount:99},stale.revision),'VAULT_CONFLICT');
  await Promise.all(Array.from({length:10},()=>h.core.transact(data=>{data.mfCount++; return data.mfCount;})));
  assert.equal((await h.core.get('mfCount')).mfCount,11);
  const before=copy(h.local.snapshot());
  await assert.rejects(h.core.transact(data=>{data.mfCount=999; throw Error('fictional abort');}));
  assert.deepEqual(h.local.snapshot(),before);
  const old=await h.core.status(); await h.core.lock(); await h.core.unlock(PASS);
  await rejects(h.core.compareAndSet({mfCount:99},fresh.revision),'VAULT_SESSION_CHANGED');
  for(const op of [()=>h.core.set({mfA:4},{epoch:old.epoch}),()=>h.core.remove('mfA',{epoch:old.epoch}),()=>h.core.get(null,{epoch:old.epoch})]) await rejects(op(),'VAULT_SESSION_CHANGED');
  const current=await h.core.status();
  await Promise.all([h.core.set({mfC:3},{epoch:current.epoch}),h.core.set({mfD:4},{epoch:current.epoch})]);
  assert.deepEqual(copy(await h.core.get(['mfA','mfB','mfC','mfD'])),{mfA:1,mfB:2,mfC:3,mfD:4});
});

test('lock cancels in-flight crypto and queued reads before plaintext return or new encrypted write', async () => {
  const h=harness({mfValue:1}); await h.core.setup(PASS); const before=h.local.snapshot();
  const pause=gate(); h.cryptoHooks.encrypt=async()=>{pause.enter();await pause.blocked;};
  const write=h.core.set({mfValue:2}); const writeCheck=rejects(write,'VAULT_SESSION_CHANGED');
  await pause.entered;
  const read=h.core.get(null), readCheck=rejects(read,'VAULT_SESSION_CHANGED');
  const locking=h.core.lock(); pause.release();
  await Promise.all([writeCheck,readCheck,locking]);
  assert.deepEqual(h.local.snapshot(),before); assert.deepEqual(h.session.snapshot(),{});
  assert.equal((await h.core.status()).unlocked,false);
});

test('lock during passphrase derivation does not reopen the vault or leave a session key', async () => {
  const h=harness({mfA:1}); await h.core.setup(PASS); await h.core.lock();
  const pause=gate(); h.cryptoHooks.derive=async()=>{pause.enter();await pause.blocked;};
  const unlocking=h.core.unlock(PASS), check=rejects(unlocking,'VAULT_SESSION_CHANGED');
  await pause.entered; const locking=h.core.lock(); pause.release(); await Promise.all([check,locking]);
  assert.deepEqual(h.session.snapshot(),{}); assert.equal((await h.core.status()).unlocked,false);
  assert.ok(h.derivedBuffers.every(bytes=>bytes.every(byte=>byte===0)));
});

test('wrong passwords and authenticated tampering never overwrite the vault', async () => {
  const h=harness({mfSecret:'fictional'}); await h.core.setup(PASS); await h.core.lock();
  const before=h.local.snapshot(); await rejects(h.core.unlock(OTHER),'VAULT_AUTH'); assert.deepEqual(h.local.snapshot(),before);
  await h.core.unlock(PASS);
  const damaged=copy(before[h.K.vault]); damaged.revision++;
  h.local.put(h.K.vault,damaged);
  await rejects(h.core.get(null),'VAULT_AUTH'); await rejects(h.core.set({mfSecret:'overwrite'}),'VAULT_AUTH');
  assert.deepEqual(h.local.snapshot()[h.K.vault],damaged);
  assert.equal((await h.core.status()).state,'corrupt');
});

test('all cryptographic metadata is authenticated; malformed and unknown envelopes reject before work', async () => {
  const h=harness(), built=await h.C.build({mfTest:'fictional'},PASS);
  try {
    for(const change of [e=>e.revision++,e=>e.purpose='backup',e=>e.id=h.C.randomToken(),e=>e.kdf.iterations++,e=>e.kdf.salt=h.C.randomToken(),e=>{const iv=h.C.unb64(e.cipher.iv,12);iv[0]^=1;e.cipher.iv=h.C.b64(iv);},e=>{const data=h.C.unb64(e.data,16,2097168);data[0]^=1;e.data=h.C.b64(data);}]) {
      const e=copy(built.envelope);change(e);await rejects(h.C.openWithKey(e,built.key),'VAULT_AUTH');
    }
    for(const change of [e=>e.kdf.iterations=599999,e=>e.kdf.iterations=2000001,e=>e.cipher.tagLength=32,e=>e.data='not base64',e=>e.extra='unexpected']) {
      const e=copy(built.envelope);change(e);await rejects(h.C.open(e,PASS),'VAULT_CORRUPT');
    }
    const unknown=copy(built.envelope);unknown.version=2;await rejects(h.C.open(unknown,PASS),'VAULT_UNSUPPORTED');
  } finally {built.key.fill(0);}
});

test('unknown/corrupt stored state is not reinitialized or overwritten', async () => {
  const h=harness({mfVault410:{format:'unknown',version:77},mfLegacy:'retain'}), before=h.local.snapshot();
  assert.equal((await h.core.status()).state,'corrupt');
  await rejects(h.core.setup(PASS),'VAULT_UNSUPPORTED'); await rejects(h.core.set({mfNew:1}),'VAULT_UNSUPPORTED');
  assert.deepEqual(h.local.snapshot(),before);
});

test('failed migration commit leaves encrypted stage and all original data; unlock resumes after restart', async () => {
  const seed=legacy(), h=harness(seed); h.local.hooks.set=values=>{if(Object.hasOwn(values,h.K.vault))throw Error('quota simulation');};
  await rejects(h.core.setup(PASS),'VAULT_STORAGE');
  const interrupted=h.local.snapshot();assert.ok(interrupted[h.K.stage]);assert.equal(interrupted[h.K.vault],undefined);
  for(const key of Object.keys(seed))assert.deepEqual(interrupted[key],seed[key]);
  delete h.local.hooks.set;
  const restarted=harness({}, {local:h.local,session:h.session});
  const status=await restarted.core.status();assert.equal(status.initialized,true);assert.equal(status.migrationPending,true);
  await restarted.core.unlock(PASS);
  const expected={...seed};delete expected.unrelatedExtensionKey;
  assert.deepEqual(copy(await restarted.core.get(null)),expected);assert.equal(h.local.snapshot()[h.K.stage],undefined);
});

test('partial legacy cleanup failure is resumable without losing any account', async () => {
  const seed=legacy(), h=harness(seed);let once=true;
  h.local.hooks.remove=keys=>{if(once&&keys.includes('mfStudy46')){once=false;h.local.drop('mfStudy46');throw Error('interrupted cleanup');}};
  await rejects(h.core.setup(PASS),'VAULT_STORAGE');
  assert.ok(h.local.snapshot()[h.K.vault]);assert.ok(h.local.snapshot()[h.K.stage]);
  const restarted=harness({}, {local:h.local,session:h.session});await restarted.core.unlock(PASS);
  assert.deepEqual(copy((await restarted.core.get('mfStudy46')).mfStudy46),seed.mfStudy46);
  assert.equal((await restarted.core.status()).migrationPending,false);
});

test('legacy writes after staging are retained as a conflict, not silently deleted or merged', async () => {
  const h=harness({mfLegacy:{value:'original'}});h.local.hooks.set=values=>{if(Object.hasOwn(values,h.K.vault))throw Error('interrupt');};
  await rejects(h.core.setup(PASS),'VAULT_STORAGE');delete h.local.hooks.set;
  h.local.put('mfLegacy',{value:'later change'});const before=h.local.snapshot();
  await rejects(h.core.unlock(PASS),'VAULT_MIGRATION');assert.deepEqual(h.local.snapshot(),before);
});

test('size bounds and failed writes preserve legacy data or the previous committed vault', async () => {
  const large='x'.repeat(2097152), migrating=harness({mfTooLarge:large});
  await rejects(migrating.core.setup(PASS),'VAULT_TOO_LARGE');assert.deepEqual(migrating.local.snapshot(),{mfTooLarge:large});
  const h=harness({mfValue:1});await h.core.setup(PASS);const before=h.local.snapshot();
  await rejects(h.core.set({mfTooLarge:large}),'VAULT_TOO_LARGE');assert.deepEqual(h.local.snapshot(),before);
  h.local.hooks.set=()=>{throw Error('quota');};
  await rejects(h.core.set({mfValue:2}),'VAULT_STORAGE');assert.deepEqual(h.local.snapshot(),before);
  delete h.local.hooks.set;assert.equal((await h.core.get('mfValue')).mfValue,1);
});

test('encrypted backups cover all accounts, use fresh nonces, and independently protected backups restore atomically', async () => {
  const seed=legacy(), h=harness(seed);await h.core.setup(PASS);
  const first=await h.core.exportBackup(),second=await h.core.exportBackup(),independent=await h.core.exportBackup(OTHER);
  assert.equal(first.purpose,'backup');assert.notEqual(first.cipher.iv,second.cipher.iv);
  assert.notEqual(first.cipher.iv,h.local.snapshot()[h.K.vault].cipher.iv);
  assert.notEqual(independent.kdf.salt,first.kdf.salt);assert.ok(!JSON.stringify(first).includes('fictional task'));
  const expected={...seed};delete expected.unrelatedExtensionKey;
  assert.deepEqual(copy(await h.core.decryptBackup(first,PASS)),expected);
  assert.deepEqual(copy(await h.core.decryptBackup(independent,OTHER)),expected);
  await rejects(h.core.decryptBackup(independent,PASS),'VAULT_AUTH');
  await h.core.set({mfTemporary:'discard on full restore',mfStudy46:{profiles:{}}});
  const before=h.local.snapshot(),token=(await h.core.read([])).revision;
  const broken=copy(first);broken.data=broken.data.replace(/^./,broken.data[0]==='A'?'B':'A');
  await rejects(h.core.restoreBackup(broken,PASS,token),'VAULT_AUTH');assert.deepEqual(h.local.snapshot(),before);
  const result=await h.core.restoreBackup(independent,OTHER,token);
  assert.notEqual(result.revision,token);assert.deepEqual(copy(await h.core.get(null)),expected);
  assert.deepEqual(h.local.snapshot().unrelatedExtensionKey,seed.unrelatedExtensionKey);
  await rejects(h.core.restoreBackup(first,PASS,token),'VAULT_CONFLICT');
});

test('access-level failures cannot cause a plaintext fallback or read legacy values', async () => {
  for (const synchronous of [false,true]) {
    const local=area({mfSecret:'fictional'});
    if (synchronous) local.api.setAccessLevel=()=>{throw Error('denied');};
    else local.hooks.access=()=>{throw Error('denied');};
    const h=harness({}, {local});
    await rejects(h.core.ready,'VAULT_STORAGE');await rejects(h.core.get(null),'VAULT_STORAGE');
    assert.equal(local.calls.some(([name])=>name==='get'||name==='set'),false);
  }
});
