/* Local-only versioned vault codec. No network or persistent key storage. */
(() => {
  'use strict';
  const FORMAT = 'Moodle Focus encrypted vault', VERSION = 1;
  const ITERATIONS = 600000, MAX_ITERATIONS = 2000000, MAX_BYTES = 2 * 1024 * 1024;
  const KEYS = Object.freeze({vault: 'mfVault410', stage: 'mfVaultStage410', session: 'mfVaultSession410'});
  const reserved = new Set(Object.values(KEYS));
  const messages = {
    VAULT_LOCKED: 'האחסון המוצפן נעול. יש להזין את סיסמת הפתיחה.',
    VAULT_NOT_CONFIGURED: 'יש להגדיר סיסמת פתיחה לאחסון המוצפן.',
    VAULT_ALREADY_CONFIGURED: 'כבר קיים אחסון מוצפן. יש לפתוח אותו בסיסמה הקיימת.',
    VAULT_AUTH: 'הסיסמה אינה נכונה או שהנתונים המוצפנים נפגמו.',
    VAULT_CORRUPT: 'מבנה האחסון המוצפן אינו תקין. הנתונים הקיימים לא הוחלפו.',
    VAULT_UNSUPPORTED: 'גרסת האחסון המוצפן אינה נתמכת.',
    VAULT_INPUT: 'הנתונים או סיסמת הפתיחה אינם תקינים.',
    VAULT_TOO_LARGE: 'הנתונים גדולים ממגבלת האחסון המוצפן. הנתונים הקיימים נשמרו.',
    VAULT_STORAGE: 'הפעולה באחסון המקומי נכשלה. אין לדרוס או למחוק את הנתונים הקיימים.',
    VAULT_MIGRATION: 'העברת הנתונים לא הושלמה. הנתונים נשמרו; יש לפתוח שוב את האחסון כדי לנסות להשלים אותה.',
    VAULT_SESSION_CHANGED: 'מצב הנעילה השתנה במהלך הפעולה. יש לפתוח שוב את המסך.',
    VAULT_CONFLICT: 'הנתונים השתנו במהלך הפעולה. יש לטעון אותם מחדש.',
    VAULT_UNAVAILABLE: 'הצפנה מקומית אינה זמינה בסביבה זו.'
  };
  class VaultError extends Error {
    constructor(code) { super(messages[code] || messages.VAULT_CORRUPT); this.name = 'VaultError'; this.code = code; }
  }
  const error = code => new VaultError(code);
  const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const isDataKey = key => typeof key === 'string' && key.startsWith('mf') && key.length <= 256 && !key.includes('\0') && !reserved.has(key);
  function exact(value, fields) {
    if (!object(value) || Object.keys(value).length !== fields.length || fields.some(key => !Object.prototype.hasOwnProperty.call(value, key))) throw error('VAULT_CORRUPT');
  }
  function clone(value) {
    try {
      const json = JSON.stringify(value, (_key, v) => {
        if (typeof v === 'function' || typeof v === 'symbol' || typeof v === 'bigint' || typeof v === 'number' && !Number.isFinite(v)) throw error('VAULT_INPUT');
        return v;
      });
      if (json === undefined) throw error('VAULT_INPUT');
      return JSON.parse(json);
    } catch (e) {if (e instanceof VaultError) throw e; throw error('VAULT_INPUT');}
  }
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  function b64(bytes) {
    const parts = [];
    for (let i = 0; i < bytes.length; i += 3) {
      const a = bytes[i], b = bytes[i + 1] || 0, c = bytes[i + 2] || 0;
      parts.push(alphabet[a >> 2] + alphabet[(a & 3) << 4 | b >> 4] +
        (i + 1 < bytes.length ? alphabet[(b & 15) << 2 | c >> 6] : '=') + (i + 2 < bytes.length ? alphabet[c & 63] : '='));
    }
    return parts.join('');
  }
  function unb64(value, min, max = min) {
    if (typeof value !== 'string' || value.length > Math.ceil(max / 3) * 4 || value.length % 4 || !/^[A-Za-z0-9+/]*={0,2}$/.test(value)) throw error('VAULT_CORRUPT');
    const pad = value.endsWith('==') ? 2 : value.endsWith('=') ? 1 : 0, size = value.length / 4 * 3 - pad;
    if (size < min || size > max) throw error('VAULT_CORRUPT');
    const bytes = new Uint8Array(size); let p = 0;
    for (let i = 0; i < value.length; i += 4) {
      const a = alphabet.indexOf(value[i]), b = alphabet.indexOf(value[i + 1]);
      const c = value[i + 2] === '=' ? 0 : alphabet.indexOf(value[i + 2]), d = value[i + 3] === '=' ? 0 : alphabet.indexOf(value[i + 3]);
      if (i + 4 === value.length && (pad === 2 && (b & 15) || pad === 1 && (c & 3))) throw error('VAULT_CORRUPT');
      bytes[p++] = a << 2 | b >> 4;
      if (p < size) bytes[p++] = b << 4 | c >> 2;
      if (p < size) bytes[p++] = c << 6 | d;
    }
    return bytes;
  }
  function validateData(value) {
    if (!object(value) || Object.keys(value).length > 1000 || Object.keys(value).some(key => !isDataKey(key) || value[key] === undefined)) throw error('VAULT_INPUT');
    const data = clone(value);
    const bytes = new TextEncoder().encode(JSON.stringify({format: 'Moodle Focus vault data', version: VERSION, values: data}));
    if (bytes.length > MAX_BYTES) throw error('VAULT_TOO_LARGE');
    return {data, bytes};
  }
  function validateEnvelope(value, purpose) {
    if (!object(value)) throw error('VAULT_CORRUPT');
    if (value.format !== FORMAT || value.version !== VERSION) throw error('VAULT_UNSUPPORTED');
    exact(value, ['format', 'version', 'purpose', 'id', 'revision', 'kdf', 'cipher', 'data']);
    if (!['vault', 'backup'].includes(value.purpose) || purpose && value.purpose !== purpose || !Number.isSafeInteger(value.revision) || value.revision < 1) throw error('VAULT_CORRUPT');
    unb64(value.id, 16);
    exact(value.kdf, ['name', 'hash', 'iterations', 'salt']);
    if (value.kdf.name !== 'PBKDF2' || value.kdf.hash !== 'SHA-256' || !Number.isInteger(value.kdf.iterations) || value.kdf.iterations < ITERATIONS || value.kdf.iterations > MAX_ITERATIONS) throw error('VAULT_CORRUPT');
    unb64(value.kdf.salt, 16);
    exact(value.cipher, ['name', 'iv', 'tagLength']);
    if (value.cipher.name !== 'AES-GCM' || value.cipher.tagLength !== 128) throw error('VAULT_CORRUPT');
    unb64(value.cipher.iv, 12); unb64(value.data, 16, MAX_BYTES + 16);
    return {format: FORMAT, version: VERSION, purpose: value.purpose, id: value.id, revision: value.revision,
      kdf: {name: 'PBKDF2', hash: 'SHA-256', iterations: value.kdf.iterations, salt: value.kdf.salt},
      cipher: {name: 'AES-GCM', iv: value.cipher.iv, tagLength: 128}, data: value.data};
  }
  function create(crypto = globalThis.crypto) {
    if (!crypto?.subtle || typeof crypto.getRandomValues !== 'function') throw error('VAULT_UNAVAILABLE');
    const random = size => crypto.getRandomValues(new Uint8Array(size));
    const randomToken = () => b64(random(16));
    function pass(value, fresh = false) {
      if (typeof value !== 'string' || value.length < (fresh ? 12 : 1) || value.length > 1024 || fresh && !value.trim()) throw error('VAULT_INPUT');
      const encoded = new TextEncoder().encode(value);
      if (new TextDecoder().decode(encoded) !== value) throw error('VAULT_INPUT');
      return encoded;
    }
    async function derive(passphrase, kdf, fresh = false) {
      const encoded = pass(passphrase, fresh);
      try {
        const base = await crypto.subtle.importKey('raw', encoded, 'PBKDF2', false, ['deriveBits']);
        return new Uint8Array(await crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt: unb64(kdf.salt, 16), iterations: kdf.iterations}, base, 256));
      } finally {encoded.fill(0);}
    }
    const aesKey = key => {
      if (!(key instanceof Uint8Array) || key.length !== 32) throw error('VAULT_CORRUPT');
      return crypto.subtle.importKey('raw', key, {name: 'AES-GCM'}, false, ['encrypt', 'decrypt']);
    };
    const aad = envelope => new TextEncoder().encode(JSON.stringify({format: envelope.format, version: envelope.version,
      purpose: envelope.purpose, id: envelope.id, revision: envelope.revision, kdf: envelope.kdf, cipher: envelope.cipher}));
    async function seal(values, key, metadata) {
      const {bytes} = validateData(values);
      const header = {format: FORMAT, version: VERSION, purpose: metadata.purpose, id: metadata.id, revision: metadata.revision,
        kdf: clone(metadata.kdf), cipher: {name: 'AES-GCM', iv: b64(random(12)), tagLength: 128}, data: b64(new Uint8Array(16))};
      const envelope = validateEnvelope(header);
      try {
        const encrypted = await crypto.subtle.encrypt({name: 'AES-GCM', iv: unb64(envelope.cipher.iv, 12), additionalData: aad(envelope), tagLength: 128}, await aesKey(key), bytes);
        envelope.data = b64(new Uint8Array(encrypted));
        return envelope;
      } finally {bytes.fill(0);}
    }
    async function openWithKey(value, key, purpose) {
      const envelope = validateEnvelope(value, purpose); let clear;
      try {
        clear = new Uint8Array(await crypto.subtle.decrypt({name: 'AES-GCM', iv: unb64(envelope.cipher.iv, 12), additionalData: aad(envelope), tagLength: 128}, await aesKey(key), unb64(envelope.data, 16, MAX_BYTES + 16)));
      } catch (e) {if (e instanceof VaultError) throw e; throw error('VAULT_AUTH');}
      try {
        const parsed = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(clear));
        exact(parsed, ['format', 'version', 'values']);
        if (parsed.format !== 'Moodle Focus vault data' || parsed.version !== VERSION) throw error('VAULT_CORRUPT');
        return validateData(parsed.values).data;
      } catch {throw error('VAULT_CORRUPT');}
      finally {clear.fill(0);}
    }
    async function build(values, passphrase, purpose = 'vault') {
      const metadata = {purpose, id: randomToken(), revision: 1, kdf: {name: 'PBKDF2', hash: 'SHA-256', iterations: ITERATIONS, salt: b64(random(16))}};
      const key = await derive(passphrase, metadata.kdf, true);
      try {return {envelope: await seal(values, key, metadata), key};}
      catch (e) {key.fill(0); throw e;}
    }
    async function open(value, passphrase, purpose) {
      const envelope = validateEnvelope(value, purpose), key = await derive(passphrase, envelope.kdf);
      try {return {envelope, values: await openWithKey(envelope, key, purpose), key};}
      catch (e) {key.fill(0); throw e;}
    }
    return Object.freeze({build, open, openWithKey, seal, randomToken, validateEnvelope, validateData, clone, b64, unb64, error, isDataKey});
  }
  globalThis.MFVaultCrypto = Object.freeze({create, VaultError, KEYS, FORMAT, VERSION, ITERATIONS, MAX_BYTES, error, isDataKey});
})();
