(() => {
'use strict';
// Extension-page UI only. The demo uses its own memory store and never opens a vault.
if (globalThis.MF_DEMO || globalThis.MFVaultUI) return;
const client = () => globalThis.MFVaultClient;
const node = (tag, text, cls = '') => {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  if (cls) n.className = cls;
  return n;
};
const button = (text, action, cls = 'button') => {
  const n = node('button', text, cls); n.type = 'button'; n.onclick = action; return n;
};
const byId = id => document.getElementById(id);
const transient = new Set();
let current = {state: 'checking', initialized: false, unlocked: false, epoch: null};
let allowed = false, started = false, booting = false, reloadSent = false, session = 0, gateVersion = 0;
let onLock = () => {}, gateShown = false;

function message(error) {
  return ({
    VAULT_AUTH: 'הסיסמה אינה מתאימה, או שהמידע המוצפן נפגם. בדוק את הסיסמה ונסה שוב.',
    VAULT_CORRUPT: 'לא ניתן לקרוא את המידע המוצפן. הנתונים הקיימים לא הוחלפו.',
    VAULT_UNSUPPORTED: 'פורמט הגיבוי אינו נתמך בגרסה הזו.',
    VAULT_TOO_LARGE: 'המידע גדול ממגבלת האחסון. הנתונים הקיימים לא הוחלפו.',
    VAULT_INPUT: 'בדוק את פרטי הסיסמה או קובץ הגיבוי ונסה שוב.',
    VAULT_MIGRATION: 'העברת הנתונים הישנים לא הושלמה. שמור את הסיסמה שבחרת ונסה לפתוח שוב את הכספת באותה סיסמה.',
    VAULT_STORAGE: 'לא ניתן להשלים את השמירה במחשב. שמור את הסיסמה שבחרת ונסה שוב לאחר פתיחה מחדש של התוסף.',
    VAULT_CONFLICT: 'הנתונים השתנו מאז התצוגה המקדימה. בחר שוב את הגיבוי ובדוק אותו לפני שחזור.',
    VAULT_SESSION_CHANGED: 'הכספת ננעלה או נפתחה מחדש מאז תחילת הפעולה. פתח אותה ונסה שוב.',
    VAULT_LOCKED: 'יש לפתוח את הכספת לפני הגישה לנתונים.',
    VAULT_UNAVAILABLE: 'החיבור לכספת אינו זמין. פתח מחדש את חלון התוסף.'
  })[error?.code] || 'הפעולה לא הושלמה. נסה שוב.';
}
function discardDrafts() {
  for (const clear of [...transient]) { try { clear(); } catch {} }
  transient.clear();
}
function clearTree(root) {
  if (!root) return;
  for (const n of root.querySelectorAll('input,textarea,select')) n.value = '';
  root.replaceChildren();
}
function clearPrivate() {
  session++;
  discardDrafts();
  try { onLock(); } catch {}
  clearTree(byId('main'));
  byId('nav')?.replaceChildren();
}
function header() {
  document.body.dataset.mfVault = allowed ? 'unlocked' : current.state;
  for (const id of ['sync', 'settings']) { const n = byId(id); if (n) n.disabled = !allowed; }
  const nav = byId('nav'); if (nav) nav.hidden = !allowed;
  const lock = byId('mf-vault-lock'); if (lock) { lock.hidden = !allowed; lock.disabled = !allowed; }
}
function setStatus(text, warn = false) {
  const n = byId('status'); if (n) { n.textContent = text; n.className = warn ? 'warn' : ''; }
}
function reloadOnce(text = 'הכספת נפתחה. טוען את המידע השמור…') {
  if (reloadSent) return;
  reloadSent = true; allowed = false; clearPrivate(); header();
  gateShown = false;
  byId('main')?.append(node('p', text, 'vault-message'));
  setStatus(text);
  globalThis.location.reload();
}
function passwordField(label, fresh = false) {
  const wrap = node('label', undefined, 'vault-field'), input = node('input');
  input.type = 'password'; input.maxLength = 1024; input.required = true;
  input.autocomplete = fresh ? 'new-password' : 'current-password';
  input.spellcheck = false; input.autocapitalize = 'none'; input.dir = 'ltr';
  input.setAttribute('aria-label', label);
  wrap.append(node('span', label), input); return {wrap, input};
}
function showPasswords(inputs) {
  const label = node('label', undefined, 'vault-check'), checkbox = node('input');
  checkbox.type = 'checkbox'; checkbox.onchange = () => {
    for (const input of inputs) input.type = checkbox.checked ? 'text' : 'password';
  };
  label.append(checkbox, node('span', 'הצגת הסיסמה')); return label;
}
function fullTab(section) {
  if (globalThis.location?.pathname !== '/popup.html') return;
  section.append(button('פתיחה בלשונית מלאה', async () => {
    try { await client().openUnlock(); }
    catch { setStatus('לא ניתן לפתוח לשונית כרגע. אפשר להמשיך בחלון הזה.', true); }
  }, 'button subtle'), node('p', 'בלשונית מלאה אפשר להשלים את ההגדרה בלי שחלון התוסף ייסגר. הסיסמה שהוקלדה כאן אינה מועברת ללשונית.', 'muted'));
}
function drawGate() {
  if (allowed) return;
  gateVersion++; const version = gateVersion; gateShown = true;
  const main = byId('main'); if (!main) return;
  clearTree(main); header();
  const section = node('section', undefined, 'panel vault-gate');
  if (current.state === 'checking') {
    section.append(node('h1', 'בודק את הכספת המקומית…'), node('p', 'המידע הלימודי יוצג רק לאחר פתיחת הכספת.', 'muted'));
    setStatus('בודק את מצב הכספת…'); main.append(section); return;
  }
  if (!['locked', 'unconfigured'].includes(current.state)) {
    const corrupt = current.state === 'corrupt';
    section.append(node('h1', corrupt ? 'לא ניתן לקרוא את הכספת' : 'לא ניתן להתחבר לכספת'),
      node('p', corrupt ? 'המידע לא יוצג ולא יוחלף. סגירה ופתיחה מחדש של התוסף עשויות לעזור. שמור כל גיבוי קיים; הסרת התוסף או מחיקת האחסון עלולות לאבד את העותק המקומי.' : 'לא נטען מידע לימודי. פתח מחדש את חלון התוסף כדי לנסות שוב.'),
      button('פתיחה מחדש של התוסף', () => globalThis.location.reload()));
    fullTab(section); main.append(section); setStatus('המידע הלימודי אינו זמין כרגע.', true); return;
  }
  const fresh = current.state === 'unconfigured';
  section.append(node('h1', fresh ? 'הגדרת הכספת המקומית' : 'פתיחת הכספת המקומית'),
    node('p', fresh ? 'בחר סיסמה נפרדת לשמירת המידע הלימודי במחשב. זו אינה סיסמת המכללה, והיא אינה נשלחת למכללה או למפתח.' : 'הזן את הסיסמה המקומית שבחרת לתוסף. לאחר הפתיחה אפשר לצפות במידע השמור גם ללא חיבור לרשת.'));
  if (fresh && current.migrationPending) section.append(node('p', 'נמצאו נתונים מגרסה קודמת. בהשלמת ההגדרה הם יועברו לכספת המקומית, כולל הנתונים של כל החשבונות. אין צורך לייבא אותם מחדש.', 'vault-notice'));
  if (!fresh && current.migrationPending) section.append(node('p', 'העברת הנתונים מהגרסה הקודמת עדיין ממתינה להשלמה. פתח את הכספת באותה סיסמה שכבר בחרת כדי להמשיך; אין צורך להגדיר סיסמה חדשה.', 'vault-notice'));
  section.append(node('p', 'שמור את הסיסמה במקום בטוח. אין אפשרות לאפס אותה ולקבל בחזרה את המידע הקיים; בלי הסיסמה או גיבוי שניתן לפתוח, לא ניתן לשחזר אותו.', 'vault-notice'));
  const form = node('form', undefined, 'vault-form'), first = passwordField(fresh ? 'סיסמה מקומית חדשה' : 'הסיסמה המקומית', fresh);
  if (fresh) first.input.minLength = 12;
  form.append(first.wrap);
  const second = fresh ? passwordField('אימות הסיסמה המקומית', true) : null;
  if (second) form.append(second.wrap);
  form.append(showPasswords([first.input, ...(second ? [second.input] : [])]));
  if (fresh) form.append(node('p', 'לפחות 12 תווים. אפשר להשתמש במשפט ארוך שקל לך לזכור.', 'muted'));
  const submit = node('button', fresh ? 'הגדרת סיסמה ופתיחת הכספת' : 'פתיחת הכספת', 'button primary'); submit.type = 'submit';
  const error = node('p', '', 'vault-error'); error.setAttribute('role', 'alert');
  form.append(submit, error); let busy = false;
  form.onsubmit = async event => {
    event.preventDefault(); if (busy || version !== gateVersion || allowed) return;
    let secret = first.input.value;
    if (!secret || secret.length > 1024 || fresh && (secret.length < 12 || !secret.trim())) { error.textContent = fresh ? 'יש לבחור סיסמה באורך 12 עד 1024 תווים, שאינה מורכבת מרווחים בלבד.' : 'יש להזין את הסיסמה המקומית, עד 1024 תווים.'; return; }
    if (fresh && secret !== second.input.value) { error.textContent = 'הסיסמאות אינן תואמות. הקלד אותן שוב.'; return; }
    busy = true; submit.disabled = true; first.input.value = ''; if (second) second.input.value = ''; error.textContent = 'פותח את הכספת…';
    try {
      const operation = fresh ? client().setup(secret) : client().unlock(secret); secret = '';
      const result = await operation;
      if (version !== gateVersion || reloadSent) return;
      if (!result?.unlocked || result.state !== 'unlocked') throw Object.assign(new Error(), {code: 'VAULT_LOCKED'});
      accept(result);
    } catch (e) {
      secret = '';
      if (version !== gateVersion || reloadSent) return;
      // Setup can have safely staged or committed a vault before a storage error.
      // Re-read its state so the same password can resume migration via unlock.
      if (fresh) {
        try { const latest = await client().status(); if (version !== gateVersion || reloadSent) return; accept(latest); }
        catch (error) { fail(error); return; }
        if (version !== gateVersion || reloadSent) return;
      }
      if (e.code === 'VAULT_CORRUPT') { fail(e); return; }
      error.textContent = message(e); first.input.focus();
    } finally { secret = ''; if (version === gateVersion) { busy = false; submit.disabled = false; } }
  };
  section.append(form, node('p', 'כשהכספת נעולה, הסנכרון והתזכורות מושהים. פתיחת הכספת אינה מחייבת כניסה מחדש לאתר המכללה.', 'muted'));
  if (fresh) section.append(node('p', 'קובצי גיבוי ישנים שכבר נשמרו מחוץ לתוסף אינם משתנים ואינם מוצפנים אוטומטית.', 'muted'));
  fullTab(section); main.append(section); setStatus(fresh ? 'נדרשת הגדרה חד־פעמית של סיסמה מקומית.' : 'הכספת נעולה · הסנכרון והתזכורות מושהים.');
}
function accept(next) {
  if (!next || !['unconfigured', 'locked', 'unlocked', 'corrupt'].includes(next.state)) { fail({code: 'VAULT_UNAVAILABLE'}); return; }
  const changed = current.state !== next.state || current.epoch !== next.epoch || current.migrationPending !== next.migrationPending;
  const wasAllowed = allowed; current = next;
  if (next.state === 'unlocked' && next.unlocked) {
    if (!booting && (!wasAllowed || changed)) reloadOnce();
    return;
  }
  allowed = false;
  if (changed || wasAllowed || !gateShown) { clearPrivate(); drawGate(); }
}
function fail(error) {
  allowed = false; current = {...current, state: error?.code === 'VAULT_CORRUPT' ? 'corrupt' : 'unavailable', unlocked: false};
  clearPrivate(); drawGate();
}
function handleError(error) {
  if (!['VAULT_LOCKED', 'VAULT_SESSION_CHANGED', 'VAULT_CORRUPT', 'VAULT_UNAVAILABLE'].includes(error?.code)) return false;
  if (error.code === 'VAULT_LOCKED' || error.code === 'VAULT_SESSION_CHANGED') {
    allowed = false; current = {...current, state: current.initialized ? 'locked' : 'unconfigured', unlocked: false};
    clearPrivate(); drawGate();
    void client()?.status().then(accept).catch(fail);
  } else fail(error);
  return true;
}
async function start(options = {}) {
  if (globalThis.MF_DEMO) return true;
  if (started) return allowed;
  started = true; booting = true; onLock = typeof options.onLock === 'function' ? options.onLock : () => {};
  clearPrivate(); drawGate();
  const actions = document.querySelector('header .actions');
  if (actions && !byId('mf-vault-lock')) {
    const lock = button('נעילת הכספת', async () => {
      if (!allowed) return;
      allowed = false; current = {...current, state: 'locked', unlocked: false}; clearPrivate(); drawGate();
      try { accept(await client().lock()); } catch (error) { fail(error); }
    }, 'button subtle'); lock.id = 'mf-vault-lock'; lock.hidden = true; actions.append(lock);
  }
  try {
    if (!client()?.status || !globalThis.MFPlatform) throw Object.assign(new Error(), {code: 'VAULT_UNAVAILABLE'});
    client().subscribeStatus(accept);
    accept(await client().status()); booting = false;
    if (current.state === 'unlocked' && current.unlocked) { allowed = true; gateShown = false; header(); byId('main')?.replaceChildren(); return true; }
    drawGate(); return false;
  } catch (error) { booting = false; fail(error); return false; }
}
const token = () => allowed ? session + ':' + String(current.epoch) : null;
const active = value => value !== null && value === token();

function counts(values) {
  const profiles = Object.values(values?.mfStudy46?.profiles || {}).filter(v => v && typeof v === 'object');
  const total = fn => profiles.reduce((sum, p) => sum + fn(p), 0), length = v => Array.isArray(v) ? v.length : 0;
  return [['פרופילי למידה', profiles.length], ['משימות אישיות', length(values?.mfPersonal4)],
    ['פתקים', total(p => Object.keys(p.notes || {}).length)],
    ['שיעורים אישיים ומיובאים', total(p => length(p.lessons) + length(p.midanet?.lessons))],
    ['ציונים מיובאים', total(p => length(p.midanetGrades?.records))],
    ['קורסים במטמון Moodle', length(values?.mfPopupCache4?.courses)]];
}
function backupPanel({account, restoreLegacy} = {}) {
  discardDrafts();
  const box = node('section', undefined, 'vault-backup');
  box.append(node('h3', 'גיבוי מוצפן של כל המידע המקומי'), node('p', 'הגיבוי כולל את כל החשבונות, מטמון Moodle, המשימות, הפתקים, הסימונים, מערכת השעות, הציונים וההעדפות השמורים בתוסף. לפתיחתו תידרש הסיסמה המקומית הנוכחית של הכספת.', 'muted'));
  if (!allowed) { box.append(node('p', 'יש לפתוח את הכספת כדי להשתמש בגיבוי.')); return box; }
  let live = true, revision = 0, draft = null, objectUrl = null;
  // A damaged selected backup does not mean the open local vault is corrupt.
  const backupError = error => error?.code !== 'VAULT_CORRUPT' && handleError(error);
  const valid = (op, key) => live && op === revision && active(key);
  const clearDraft = () => { if (draft) { draft.password = ''; draft.envelope = null; draft.patch = null; } draft = null; };
  const area = node('div', undefined, 'vault-restore'), feedback = node('p', '', 'vault-error'); feedback.setAttribute('role', 'alert');
  const file = node('input'); file.type = 'file'; file.accept = '.json,application/json'; file.hidden = true; file.setAttribute('aria-label', 'בחירת קובץ גיבוי');
  const clear = () => { live = false; revision++; clearDraft(); file.value = ''; clearTree(area); if (objectUrl) URL.revokeObjectURL(objectUrl); objectUrl = null; };
  transient.add(clear);
  const exportButton = button('ייצוא גיבוי מוצפן', async () => {
    const key = token(), op = revision; if (!valid(op, key)) return;
    exportButton.disabled = true; feedback.textContent = '';
    try {
      const envelope = await client().exportBackup(); if (!valid(op, key)) return;
      if (envelope?.format !== 'Moodle Focus encrypted vault' || envelope.purpose !== 'backup' || envelope.version !== 1) throw Object.assign(new Error(), {code: 'VAULT_UNSUPPORTED'});
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = URL.createObjectURL(new Blob([JSON.stringify(envelope, null, 2)], {type: 'application/json'}));
      const download = node('a'); download.href = objectUrl; download.download = 'moodle-focus-encrypted-backup-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.append(download); download.click(); download.remove();
      const url = objectUrl; setTimeout(() => { URL.revokeObjectURL(url); if (objectUrl === url) objectUrl = null; }, 30000);
      feedback.textContent = 'הגיבוי המוצפן הוכן להורדה. שמור גם את הסיסמה במקום בטוח.';
    } catch (error) { if (valid(op, key) && !handleError(error)) feedback.textContent = message(error); }
    finally { if (valid(op, key)) exportButton.disabled = false; }
  });
  const controls = node('div', undefined, 'quick'); controls.append(exportButton, button('בחירת גיבוי לשחזור', () => file.click()), file);
  box.append(controls, area, feedback);
  function review(summary, op, key) {
    clearTree(area);
    const legacy = draft.kind === 'legacy';
    area.append(node('h3', 'בדיקת הגיבוי לפני שחזור'), node('p', legacy ? 'זהו גיבוי אישי ישן שאינו מוצפן. השחזור מיועד לחשבון המזוהה כרגע, ויחליף גם את המשימות והעדפות התצוגה המשותפות. לאחר האישור המידע יישמר בכספת; קובץ הגיבוי המקורי לא ישתנה.' : 'השחזור יחליף את כל המידע המקומי של כל החשבונות בתוסף, כולל המטמון וההעדפות. הוא אינו משנה דבר באתר המכללה.', 'vault-notice'));
    const list = node('ul'); for (const [label, number] of summary) list.append(node('li', label + ': ' + number)); area.append(list);
    const agree = node('input'); agree.type = 'checkbox';
    const label = node('label', undefined, 'vault-check'); label.append(agree, node('span', legacy ? 'בדקתי את הגיבוי ואני מאשר/ת להחליף את המידע בחשבון הנוכחי ואת המשימות וההעדפות המשותפות.' : 'בדקתי את הגיבוי ואני מאשר/ת להחליף את כל הנתונים המקומיים של כל החשבונות.'));
    const commit = button(legacy ? 'שחזור הגיבוי הישן לכספת' : 'החלפת כל הנתונים מהגיבוי', async () => {
      if (!agree.checked || !draft || !valid(op, key)) return;
      if (draft.kind === 'legacy' && String(account?.() || '') !== draft.account) { clearDraft(); clearTree(area); feedback.textContent = 'החשבון השתנה. בחר שוב את הגיבוי לאחר זיהוי החשבון המתאים.'; return; }
      commit.disabled = true; agree.disabled = true;
      try {
        if (draft.kind === 'legacy') await client().compareAndSet(draft.patch, draft.revision);
        else await client().restoreBackup(draft.envelope, draft.password, draft.revision);
        if (!valid(op, key)) return;
        clearDraft(); reloadOnce('הגיבוי שוחזר. טוען את המידע המעודכן…');
      } catch (error) {
        if (!valid(op, key)) return;
        clearDraft(); clearTree(area);
        if (!backupError(error)) feedback.textContent = message(error);
      }
    }, 'button primary'); commit.disabled = true; agree.onchange = () => { commit.disabled = !agree.checked; };
    area.append(label, commit, button('ביטול השחזור', () => { revision++; clearDraft(); clearTree(area); feedback.textContent = ''; }));
  }
  file.onchange = async () => {
    const op = ++revision, key = token(); clearDraft(); clearTree(area); feedback.textContent = '';
    let chosen = file.files?.[0], data = null; file.value = ''; if (!chosen || !valid(op, key)) return;
    try {
      if (chosen.size > 4 * 1024 * 1024) { feedback.textContent = 'קובץ הגיבוי גדול מדי. אפשר לבחור קובץ עד 4 MB.'; return; }
      data = JSON.parse(await chosen.text()); chosen = null; if (!valid(op, key)) { data = null; return; }
      if (data?.format === 'Moodle Focus personal backup' && data.version === 1) {
        const owner = String(account?.() || '');
        if (!/^\d{1,15}$/.test(owner) || data.account !== owner || typeof restoreLegacy !== 'function') { data = null; feedback.textContent = 'הגיבוי הישן אינו שייך לחשבון המזוהה. פתח את חשבון Moodle המתאים וסנכרן לפני ניסיון נוסף.'; return; }
        let snapshot = await client().read(['mfStudy46', 'mfLocalMarks41', 'mfPopupCache4']);
        if (!valid(op, key)) { data = null; snapshot = null; return; }
        if (String(account?.() || '') !== owner || String(snapshot.values.mfPopupCache4?.account || '') !== owner) { data = null; snapshot = null; feedback.textContent = 'חשבון Moodle השתנה או אינו מזוהה. סנכרן את החשבון המתאים ובחר שוב את הגיבוי.'; return; }
        const patch = restoreLegacy(data, owner, snapshot.values); data = null;
        draft = {kind: 'legacy', patch, account: owner, revision: snapshot.revision}; snapshot = null;
        review(counts({mfPersonal4: patch.mfPersonal4, mfStudy46: {profiles: {[owner]: patch.mfStudy46?.profiles?.[owner]}}}), op, key); return;
      }
      if (data?.format !== 'Moodle Focus encrypted vault' || data.version !== 1 || data.purpose !== 'backup') throw Object.assign(new Error(), {code: 'VAULT_UNSUPPORTED'});
      draft = {kind: 'encrypted', envelope: data, password: ''}; data = null;
      const form = node('form', undefined, 'vault-form'), password = passwordField('סיסמת קובץ הגיבוי');
      form.append(node('p', 'הזן את הסיסמה שהייתה בשימוש בעת ייצוא הגיבוי. תחילה תוצג בדיקה; הנתונים לא ישתנו בשלב הזה.'), password.wrap, showPasswords([password.input]));
      const preview = node('button', 'בדיקת הגיבוי', 'button primary'); preview.type = 'submit'; form.append(preview); area.append(form);
      form.onsubmit = async event => {
        event.preventDefault(); if (!valid(op, key) || !draft || preview.disabled) return;
        let secret = password.input.value; if (!secret || secret.length > 1024) { feedback.textContent = 'יש להזין את סיסמת הגיבוי, עד 1024 תווים.'; return; }
        password.input.value = ''; preview.disabled = true; feedback.textContent = 'בודק את הגיבוי…';
        let plain = null;
        try {
          const snapshot = await client().read([]); if (!valid(op, key)) return;
          plain = await client().decryptBackup(draft.envelope, secret); if (!valid(op, key)) return;
          const summary = counts(plain); plain = null;
          draft.password = secret; secret = ''; draft.revision = snapshot.revision; feedback.textContent = ''; review(summary, op, key);
        } catch (error) { if (valid(op, key) && !backupError(error)) { feedback.textContent = message(error); password.input.focus(); } }
        finally { secret = ''; plain = null; if (valid(op, key)) preview.disabled = false; }
      };
    } catch (error) {
      data = null; chosen = null;
      if (!valid(op, key)) return;
      clearDraft(); clearTree(area); if (!backupError(error)) feedback.textContent = error instanceof SyntaxError ? 'זה אינו קובץ גיבוי JSON תקין.' : message(error);
    }
  };
  box.append(node('p', 'אין ייצוא של מידע אישי לקובץ פתוח. אפשר לייבא גיבוי אישי ישן רק אחרי בדיקה ושיוך לחשבון המתאים. עותקים ישנים מחוץ לתוסף נשארים באחריותך.', 'muted'));
  return box;
}
globalThis.MFVaultUI = Object.freeze({start, isUnlocked: () => allowed, token, active, handleError, fail,
  show: () => { if (!allowed && !gateShown) drawGate(); }, clearTransient: discardDrafts, backupPanel});
})();
