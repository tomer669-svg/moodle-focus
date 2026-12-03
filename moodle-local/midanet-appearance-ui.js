(() => {
'use strict';
if (globalThis.MFMidanetAppearanceUI) return;
const KEY = 'mfMidanetAppearance', ORIGIN = 'https://wwwi.colman.ac.il/*';
const normalize = value => ({mode: ['off', 'light', 'dark'].includes(value?.mode) ? value.mode : 'off', font: value?.font === 'large' ? 'large' : 'normal'});
function select(label, values) {
  const wrap = nodes('label', 'study-field'), control = nodes('select', 'study-input');
  control.setAttribute('aria-label', label);
  for (const [value, text] of values) {const option = nodes('option', '', text); option.value = value; control.append(option);}
  wrap.append(nodes('span', '', label), control);
  return {wrap, control};
}
function render() {
  const demo = globalThis.MF_DEMO === true;
  const p = panel('עיצוב מידע־נט · בטא');
  p.append(nodes('p', '', 'בחר תצוגה בהירה או כהה וגודל כיתוב לאתר מידע־נט. אפשר לחזור לתצוגה המקורית בכל רגע.'),
    nodes('p', 'muted', 'העיצוב ניסיוני וטרם נבדק באתר מידע־נט בפועל. הדוגמה שלהלן פיקטיבית. דפי סיסמה וקוד אימות מזוהים נשארים בתצוגה המקורית.'));
  const mode = select('מראה האתר', [['off', 'תצוגה מקורית'], ['light', 'בהיר'], ['dark', 'כהה']]);
  const font = select('גודל הכיתוב', [['normal', 'רגיל'], ['large', 'גדול']]);
  const controls = nodes('div', 'quick'); controls.append(mode.wrap, font.wrap); p.append(controls);
  const preview = nodes('div', 'midanet-appearance-preview');
  preview.setAttribute('aria-label', 'תצוגת עיצוב פיקטיבית');
  const table = nodes('table');
  const header = nodes('tr'); ['קורס לדוגמה', 'יום', 'שעה'].forEach(text => header.append(nodes('th', '', text))); table.append(header);
  for (const row of [['חשיבה יצירתית', 'ראשון', '09:00'], ['מבוא לנתונים', 'רביעי', '11:30']]) {
    const tr = nodes('tr'); row.forEach(text => tr.append(nodes('td', '', text))); table.append(tr);
  }
  preview.append(nodes('strong', '', 'מידע־נט · דוגמה פיקטיבית'), table); p.append(preview);
  const notice = nodes('p', 'muted'); notice.setAttribute('role', 'status'); notice.setAttribute('aria-live', 'polite');
  const actions = nodes('div', 'quick');
  let busy = false, edited = false, permission = false, canUseHost = !demo, actionRevision = 0;
  const applyButton = b('החלת העיצוב במידע־נט', applyClick, 'button primary');
  const original = b('חזרה לתצוגה המקורית', () => saveChoice({mode: 'off', font: font.control.value}, Promise.resolve(true)));
  const revoke = b('ביטול הגישה למידע־נט', revokeClick);
  actions.append(applyButton, original, revoke); p.append(actions, notice); main.append(p);
  function draw() {
    const dark = mode.control.value === 'dark';
    preview.style.cssText = 'border:1px solid ' + (dark ? '#43536a' : '#cbd5e3') + ';border-radius:12px;padding:16px;margin:12px 0;overflow:auto;background:' + (dark ? '#172231' : '#f3f5fa') + ';color:' + (dark ? '#edf3fb' : '#17263c') + ';font-size:' + (mode.control.value !== 'off' && font.control.value === 'large' ? '18px' : '14px');
    table.style.cssText = 'width:100%;margin-top:12px;border-collapse:collapse;color:inherit;font-size:inherit';
    for (const row of table.children) for (const cell of row.children) cell.style.cssText = 'padding:9px 12px;text-align:start;border-bottom:1px solid ' + (dark ? '#43536a' : '#cbd5e3');
    applyButton.disabled = original.disabled = !canUseHost || busy;
    revoke.disabled = !canUseHost || busy || !permission;
    mode.control.disabled = busy;
    font.control.disabled = busy || mode.control.value === 'off';
  }
  mode.control.onchange = font.control.onchange = () => {edited = true; draw();};
  mode.control.value = demo ? 'light' : 'off'; font.control.value = 'normal'; draw();
  if (demo) {
    notice.textContent = 'הדגמה בלבד: אפשר לשנות את הדוגמה כאן. הפעלה באתר והרשאות מושבתות, ואין גישה להגדרות האמיתיות.';
    return;
  }
  const api = globalThis.MFPlatform;
  if (!api?.storage?.local || !api?.permissions?.request || !api?.runtime) {
    canUseHost = false; draw();
    notice.textContent = 'אפשר להפעיל את העיצוב מתוך התוסף המותקן ב־Chrome.';
    return;
  }
  p.append(nodes('p', 'muted', 'ההפעלה מבקשת הרשאה אופציונלית ל־wwwi.colman.ac.il לשינוי המראה. עיצוב זה אינו קורא טבלאות, ציונים או פרטי התחברות.'));
  void Promise.all([api.storage.local.get(KEY), api.permissions.contains({origins: [ORIGIN]})]).then(([stored, granted]) => {
    if (actionRevision) return;
    permission = granted;
    if (!edited) {const value = normalize(stored[KEY]); mode.control.value = value.mode; font.control.value = value.font;}
    draw();
    notice.textContent = granted ? 'הבחירה תחול גם בדפי מידע־נט פתוחים.' : 'הגישה לאתר כבויה. הפעלה תבקש הרשאה; לאחר ביטול הרשאה, רענן דף שבו העיצוב עדיין מופיע.';
  }).catch(() => {notice.textContent = 'לא ניתן לקרוא את הגדרות העיצוב כרגע.';});
  function applyClick() {
    if (!canUseHost || busy) return;
    const value = normalize({mode: mode.control.value, font: font.control.value});
    let grant;
    try {
      // Call directly in the click stack, before any await loses the gesture.
      grant = value.mode === 'off' ? Promise.resolve(true) : api.permissions.request({origins: [ORIGIN]});
    } catch {notice.textContent = 'לא ניתן לבקש כרגע הרשאה לאתר.'; return;}
    void saveChoice(value, grant);
  }
  async function notifyWorker() {
    try {return await api.runtime.sendMessage({type: 'mfMidanetAppearance'});} catch {return {ok: false, reloadRequired: true};}
  }
  async function saveChoice(value, grant) {
    if (!canUseHost || busy) return;
    actionRevision++;
    busy = true; draw();
    try {
      if (!await grant) {notice.textContent = 'לא ניתנה הרשאה. העיצוב באתר לא השתנה.'; return;}
      const safe = normalize(value);
      await api.storage.local.set({[KEY]: safe});
      const result = await notifyWorker();
      permission = await api.permissions.contains({origins: [ORIGIN]});
      const blocked = safe.mode !== 'off' && (!permission || result?.active === false);
      if (blocked && !permission) await api.storage.local.set({[KEY]: {mode: 'off', font: safe.font}});
      mode.control.value = blocked ? 'off' : safe.mode; font.control.value = safe.font; edited = true;
      notice.textContent = blocked ? 'העיצוב אינו פעיל. נבחרה התצוגה המקורית; להפעלה יש לאפשר שוב גישה למידע־נט.' :
        safe.mode === 'off' ? 'נבחרה התצוגה המקורית.' : 'העיצוב נשמר למידע־נט.';
      if (!result?.ok || result.reloadRequired) notice.textContent += ' רענן דף מידע־נט פתוח אם המראה עדיין לא התעדכן.';
    } catch {notice.textContent = 'לא ניתן לשמור את העיצוב כרגע. אפשר לנסות שוב.';}
    finally {busy = false; draw();}
  }
  async function revokeClick() {
    if (!canUseHost || busy) return;
    actionRevision++;
    busy = true; draw();
    try {
      await api.storage.local.set({[KEY]: {mode: 'off', font: font.control.value === 'large' ? 'large' : 'normal'}});
      await notifyWorker();
      const removed = await api.permissions.remove({origins: [ORIGIN]});
      permission = await api.permissions.contains({origins: [ORIGIN]});
      mode.control.value = 'off'; edited = true;
      notice.textContent = removed && !permission ? 'הגישה למידע־נט בוטלה. אם עיצוב קודם עדיין מופיע בדף פתוח, רענן אותו.' : 'נבחרה התצוגה המקורית. לא ניתן היה לבטל את ההרשאה כרגע.';
    } catch {notice.textContent = 'לא ניתן לבטל את הגישה כרגע. אם העיצוב נשאר בדף, רענן אותו ונסה שוב.';}
    finally {busy = false; draw();}
  }
}
globalThis.MFMidanetAppearanceUI = Object.freeze({render});
})();
