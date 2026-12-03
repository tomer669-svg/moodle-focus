/* One worker-owned queue for encrypted storage; callers must use the broker. */
(() => {
  'use strict';
  const factory = globalThis.MFVaultCrypto;
  if (!factory) throw new Error('vault-crypto.js must load first');
  const KEYS = factory.KEYS, owns = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  function create({local, session, crypto = globalThis.crypto, onChange, onStatus} = {}) {
    const C = factory.create(crypto), E = factory.error;
    for (const area of [local, session]) for (const method of ['get', 'set', 'remove', 'setAccessLevel'])
      if (typeof area?.[method] !== 'function') throw E('VAULT_UNAVAILABLE');
    let queue = Promise.resolve(), cancellation = 0, blocked = false, cache = null;
    let last = {state: 'unconfigured', initialized: false, unlocked: false, migrationPending: false,
      revision: null, epoch: null, maxPlaintextBytes: factory.MAX_BYTES};

    // Start restrictions synchronously at factory creation. The integration
    // awaits ready before enabling its legacy collectors or RPC handlers.
    function restrict(area) {
      try {return Promise.resolve(area.setAccessLevel({accessLevel: 'TRUSTED_CONTEXTS'}));}
      catch (e) {return Promise.reject(e);}
    }
    const ready = Promise.all([restrict(local), restrict(session)]).then(() => undefined, () => {throw E('VAULT_STORAGE');});
    ready.catch(() => {});
    function guard(ticket) {if (ticket !== cancellation) throw E('VAULT_SESSION_CHANGED');}
    function enqueue(fn) {
      const ticket = cancellation;
      const result = queue.then(() => fn(ticket), () => fn(ticket));
      queue = result.catch(() => {});
      return result;
    }
    async function io(fn, ticket) {
      guard(ticket);
      try {const value = await fn(); guard(ticket); return value;}
      catch (e) {guard(ticket); if (e instanceof factory.VaultError) throw e; throw E('VAULT_STORAGE');}
    }
    async function crypt(fn, ticket) {
      guard(ticket);
      try {
        const value = await fn();
        if (ticket !== cancellation && value?.key instanceof Uint8Array) value.key.fill(0);
        guard(ticket); return value;
      }
      catch (e) {guard(ticket); if (e instanceof factory.VaultError) throw e; throw E('VAULT_UNAVAILABLE');}
    }
    function discard() {if (cache) cache.key.fill(0); cache = null;}
    function notify(fn, value) {
      try {Promise.resolve(fn?.(C.clone(value))).catch(() => {});} catch {}
    }
    function publish(value) {
      if (!same(value, last)) {last = value; notify(onStatus, value);}
      return C.clone(value);
    }
    const revision = entry => entry.envelope.id + ':' + entry.envelope.revision + ':' + entry.epoch;
    function state(info, active = null, errorCode) {
      const value = {state: active ? 'unlocked' : info.envelope ? 'locked' : 'unconfigured', initialized: !!info.envelope,
        unlocked: !!active, migrationPending: !!info.stage || Object.keys(info.legacy).length > 0,
        revision: active ? revision(active) : null, epoch: active?.epoch || null, maxPlaintextBytes: factory.MAX_BYTES};
      if (errorCode) {value.state = 'corrupt'; value.errorCode = errorCode; value.unlocked = false; value.revision = value.epoch = null;}
      return value;
    }
    function inventory(raw) {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw) || owns(raw, KEYS.session)) throw E('VAULT_CORRUPT');
      const primary = owns(raw, KEYS.vault) ? C.validateEnvelope(raw[KEYS.vault], 'vault') : null;
      const stage = owns(raw, KEYS.stage) ? C.validateEnvelope(raw[KEYS.stage], 'vault') : null;
      if (primary && stage && !same(primary, stage)) throw E('VAULT_MIGRATION');
      const legacy = {};
      for (const key of Object.keys(raw)) {
        if (!key.startsWith('mf') || Object.values(KEYS).includes(key)) continue;
        if (!C.isDataKey(key) || raw[key] === undefined) throw E('VAULT_MIGRATION');
        legacy[key] = raw[key];
      }
      return {primary, stage, envelope: primary || stage, legacy};
    }
    async function snapshot(ticket) {
      await ready; guard(ticket);
      return inventory(await io(() => local.get(null), ticket));
    }
    function legacyMatches(info, values) {
      for (const [key, value] of Object.entries(info.legacy))
        if (!owns(values, key) || !same(values[key], value)) throw E('VAULT_MIGRATION');
    }
    async function finishMigration(info, values, key, ticket) {
      if (!info.stage && !Object.keys(info.legacy).length) return info;
      const envelope = info.envelope;
      legacyMatches(info, values);
      if (!info.primary) {
        await io(() => local.set({[KEYS.vault]: envelope}), ticket);
        info = await snapshot(ticket);
        if (!info.primary || !same(info.primary, envelope)) throw E('VAULT_MIGRATION');
        const verified = await crypt(() => C.openWithKey(info.primary, key, 'vault'), ticket);
        if (!same(verified, values)) throw E('VAULT_MIGRATION');
      }
      // Re-read immediately before cleanup; preserve both versions if an old
      // context wrote legacy data after staging instead of guessing a winner.
      info = await snapshot(ticket);
      if (!info.primary || !same(info.primary, envelope)) throw E('VAULT_MIGRATION');
      legacyMatches(info, values);
      const legacyKeys = Object.keys(info.legacy);
      if (legacyKeys.length) await io(() => local.remove(legacyKeys), ticket);
      info = await snapshot(ticket);
      if (Object.keys(info.legacy).length || !same(info.primary, envelope)) throw E('VAULT_MIGRATION');
      if (info.stage) await io(() => local.remove(KEYS.stage), ticket);
      return snapshot(ticket);
    }
    function sessionRecord(record, envelope) {
      if (!record || typeof record !== 'object' || Array.isArray(record) ||
          Object.keys(record).length !== 7 || record.version !== 1 || record.id !== envelope.id ||
          record.salt !== envelope.kdf.salt || record.iterations !== envelope.kdf.iterations || record.hash !== 'SHA-256') return null;
      try {C.unb64(record.key, 32); C.unb64(record.epoch, 16); return record;} catch {return null;}
    }
    async function activate(envelope, values, key, ticket) {
      const epoch = C.randomToken();
      const record = {version: 1, id: envelope.id, salt: envelope.kdf.salt, iterations: envelope.kdf.iterations,
        hash: 'SHA-256', key: C.b64(key), epoch};
      await io(() => session.set({[KEYS.session]: record}), ticket);
      discard(); cache = {envelope, values: C.clone(values), key: new Uint8Array(key), epoch}; blocked = false;
      publish(state({envelope, stage: null, legacy: {}}, cache));
      return cache;
    }
    async function ensureUnlocked(ticket, supplied) {
      const info = supplied || await snapshot(ticket);
      if (!info.envelope) {discard(); throw E('VAULT_NOT_CONFIGURED');}
      if (blocked) throw E('VAULT_LOCKED');
      const stored = await io(() => session.get(KEYS.session), ticket);
      const record = sessionRecord(stored?.[KEYS.session], info.envelope);
      if (!record) {
        discard();
        if (stored && owns(stored, KEYS.session)) await io(() => session.remove(KEYS.session), ticket);
        throw E('VAULT_LOCKED');
      }
      if (cache && cache.epoch === record.epoch && same(cache.envelope, info.envelope) && C.b64(cache.key) === record.key) {
        await finishMigration(info, cache.values, cache.key, ticket);
        guard(ticket); return cache;
      }
      const key = C.unb64(record.key, 32);
      try {
        const values = await crypt(() => C.openWithKey(info.envelope, key, 'vault'), ticket);
        await finishMigration(info, values, key, ticket);
        discard(); cache = {envelope: info.envelope, values, key: new Uint8Array(key), epoch: record.epoch};
        publish(state({envelope: info.envelope, stage: null, legacy: {}}, cache));
        return cache;
      } catch (e) {discard(); throw e;}
      finally {key.fill(0);}
    }
    async function statusWork(ticket) {
      let info;
      try {
        info = await snapshot(ticket);
        if (!info.envelope || blocked) return publish(state(info));
        try {const active = await ensureUnlocked(ticket, info); return publish(state({envelope: active.envelope, stage: null, legacy: {}}, active));}
        catch (e) {if (e.code === 'VAULT_LOCKED') return publish(state(info)); throw e;}
      } catch (e) {
        if (e.code === 'VAULT_SESSION_CHANGED') return C.clone(last);
        if (['VAULT_CORRUPT', 'VAULT_UNSUPPORTED', 'VAULT_AUTH', 'VAULT_MIGRATION'].includes(e.code)) {
          discard();
          return publish({state: 'corrupt', initialized: true, unlocked: false, migrationPending: !!info?.stage || !!Object.keys(info?.legacy || {}).length,
            revision: null, epoch: null, maxPlaintextBytes: factory.MAX_BYTES, errorCode: e.code});
        }
        throw e;
      }
    }
    function validKeys(keys) {
      if (typeof keys === 'string') keys = [keys];
      if (!Array.isArray(keys) || keys.length > 1000 || keys.some(key => !C.isDataKey(key))) throw E('VAULT_INPUT');
      return [...new Set(keys)];
    }
    function select(values, keys) {
      if (keys == null) return C.clone(values);
      let defaults = null;
      if (keys && typeof keys === 'object' && !Array.isArray(keys)) {defaults = keys; keys = Object.keys(keys);}
      const out = {};
      for (const key of validKeys(keys)) {
        if (owns(values, key)) out[key] = C.clone(values[key]);
        else if (defaults && defaults[key] !== undefined) out[key] = C.clone(defaults[key]);
      }
      return out;
    }
    function checkRevision(expected, active) {
      if (typeof expected !== 'string') throw E('VAULT_INPUT');
      const parts = expected.split(':');
      if (parts.length !== 3) throw E('VAULT_INPUT');
      if (parts[2] !== active.epoch) throw E('VAULT_SESSION_CHANGED');
      if (expected !== revision(active)) throw E('VAULT_CONFLICT');
    }
    function checkEpoch(options, active) {
      if (options === undefined) return;
      if (!options || typeof options !== 'object' || Array.isArray(options) || Object.keys(options).length !== 1 || typeof options.epoch !== 'string') throw E('VAULT_INPUT');
      if (options.epoch !== active.epoch) throw E('VAULT_SESSION_CHANGED');
    }
    async function commit(values, active, ticket) {
      const next = C.validateData(values).data;
      if (active.envelope.revision >= Number.MAX_SAFE_INTEGER) throw E('VAULT_CORRUPT');
      const envelope = await crypt(() => C.seal(next, active.key, {...active.envelope, revision: active.envelope.revision + 1}), ticket);
      const current = await snapshot(ticket);
      if (!same(current.primary, active.envelope) || current.stage || Object.keys(current.legacy).length) throw E('VAULT_CONFLICT');
      await io(() => local.set({[KEYS.vault]: envelope}), ticket);
      // Only publish the new in-memory state after the encrypted write succeeds.
      const changed = [...new Set([...Object.keys(active.values), ...Object.keys(next)])].filter(key => !same(active.values[key], next[key]));
      active.envelope = envelope; active.values = next; cache = active;
      const token = revision(active);
      notify(onChange, changed); publish(state({envelope, stage: null, legacy: {}}, active));
      guard(ticket); return {revision: token};
    }
    const status = () => enqueue(statusWork);
    function setup(passphrase) {
      return enqueue(async ticket => {
        const info = await snapshot(ticket);
        if (info.envelope) throw E('VAULT_ALREADY_CONFIGURED');
        const built = await crypt(() => C.build(info.legacy, passphrase), ticket);
        try {
          // Stage and decrypt-verify before committing; never delete plaintext
          // until a verified committed ciphertext exists.
          await io(() => local.set({[KEYS.stage]: built.envelope}), ticket);
          const staged = await snapshot(ticket);
          if (!staged.stage || staged.primary || !same(staged.stage, built.envelope)) throw E('VAULT_MIGRATION');
          const verified = await crypt(() => C.openWithKey(staged.stage, built.key, 'vault'), ticket);
          if (!same(verified, C.validateData(info.legacy).data)) throw E('VAULT_MIGRATION');
          const complete = await finishMigration(staged, verified, built.key, ticket);
          await activate(complete.envelope, verified, built.key, ticket);
          notify(onChange, Object.keys(verified));
          return C.clone(last);
        } finally {built.key.fill(0);}
      });
    }
    function unlock(passphrase) {
      return enqueue(async ticket => {
        const info = await snapshot(ticket);
        if (!info.envelope) throw E('VAULT_NOT_CONFIGURED');
        const opened = await crypt(() => C.open(info.envelope, passphrase, 'vault'), ticket);
        try {
          const complete = await finishMigration(info, opened.values, opened.key, ticket);
          await activate(complete.envelope, opened.values, opened.key, ticket);
          return C.clone(last);
        } finally {opened.key.fill(0);}
      });
    }
    function lock() {
      // Invalidate old queued reads/CAS and close the gate before awaiting IO.
      blocked = true; cancellation++; discard();
      publish({...last, state: last.initialized ? 'locked' : 'unconfigured', unlocked: false, revision: null, epoch: null});
      return enqueue(async ticket => {
        await ready; guard(ticket);
        try {await io(() => session.remove(KEYS.session), ticket);}
        catch (e) {
          if (e.code === 'VAULT_SESSION_CHANGED') throw e;
          // A tombstone is still key-free if removal itself is unavailable.
          await io(() => session.set({[KEYS.session]: {locked: true}}), ticket);
        }
        return statusWork(ticket);
      });
    }
    const read = (keys, options) => enqueue(async ticket => {
      const active = await ensureUnlocked(ticket); checkEpoch(options, active);
      const values = select(active.values, keys);
      guard(ticket); return {values, revision: revision(active)};
    });
    const get = (keys, options) => {const ticket = cancellation; return read(keys, options).then(result => {guard(ticket); return result.values;});};
    const set = (values, options) => enqueue(async ticket => {
      const active = await ensureUnlocked(ticket); checkEpoch(options, active);
      const patch = C.validateData(values).data;
      await commit({...active.values, ...patch}, active, ticket);
    });
    const remove = (keys, options) => enqueue(async ticket => {
      const active = await ensureUnlocked(ticket); checkEpoch(options, active);
      const next = C.clone(active.values);
      for (const key of validKeys(keys)) delete next[key];
      await commit(next, active, ticket);
    });
    const compareAndSet = (values, expectedRevision) => enqueue(async ticket => {
      const active = await ensureUnlocked(ticket); checkRevision(expectedRevision, active);
      const patch = C.validateData(values).data;
      return commit({...active.values, ...patch}, active, ticket);
    });
    const transact = (fn, options) => enqueue(async ticket => {
      if (typeof fn !== 'function') throw E('VAULT_INPUT');
      const active = await ensureUnlocked(ticket); checkEpoch(options, active);
      const next = C.clone(active.values);
      const value = await fn(next); guard(ticket);
      const result = await commit(next, active, ticket); guard(ticket);
      return {value, revision: result.revision};
    });
    const exportBackup = (passphrase, options) => enqueue(async ticket => {
      const active = await ensureUnlocked(ticket); checkEpoch(options, active);
      if (passphrase === undefined) return crypt(() => C.seal(active.values, active.key, {...active.envelope, purpose: 'backup'}), ticket);
      const built = await crypt(() => C.build(active.values, passphrase, 'backup'), ticket);
      try {guard(ticket); return built.envelope;} finally {built.key.fill(0);}
    });
    const decryptBackup = (envelope, passphrase, options) => enqueue(async ticket => {
      const active = await ensureUnlocked(ticket); checkEpoch(options, active);
      const opened = await crypt(() => C.open(envelope, passphrase, 'backup'), ticket);
      try {guard(ticket); return C.clone(opened.values);} finally {opened.key.fill(0);}
    });
    const restoreBackup = (envelope, passphrase, expectedRevision) => enqueue(async ticket => {
      const active = await ensureUnlocked(ticket);
      if (expectedRevision !== undefined) checkRevision(expectedRevision, active);
      const opened = await crypt(() => C.open(envelope, passphrase, 'backup'), ticket);
      try {return await commit(opened.values, active, ticket);} finally {opened.key.fill(0);}
    });
    return Object.freeze({ready, status, setup, unlock, lock, get, set, remove, read, compareAndSet, transact, exportBackup, decryptBackup, restoreBackup});
  }
  globalThis.MFVaultWorker = Object.freeze({create, KEYS});
})();
