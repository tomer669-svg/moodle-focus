(() => {
'use strict';
if (globalThis.MF_DEMO || globalThis.top !== globalThis.self) return;
try {
  const url = new URL(globalThis.location.href);
  if (url.origin !== 'https://wwwi.colman.ac.il' || !url.pathname.startsWith('/yedion/')) return;
} catch {return;}
if (globalThis.__mfMidanetAppearance?.version === '4.10') {void globalThis.__mfMidanetAppearance.refresh(); return;}
globalThis.__mfMidanetAppearance?.restore();
const api = globalThis.MFPlatform, vault = globalThis.MFVaultClient;
if (!api?.storage?.local || !vault) return;
const KEY = 'mfMidanetAppearance', MODE = 'data-mf-midanet-mode', FONT = 'data-mf-midanet-font';
const OWNER = 'mida-appearance-v1', STYLE_ID = 'mf-midanet-appearance-style', BUTTON_ID = 'mf-midanet-appearance-restore';
const CREDENTIALS = 'input[type="password" i],input[autocomplete="current-password" i],input[autocomplete="new-password" i],input[autocomplete="one-time-code" i],input[name*="otp" i],input[id*="otp" i],input[name*="verificationcode" i],input[id*="verificationcode" i],input[name*="verification_code" i],input[id*="verification_code" i]';
const CSS = `
html[data-mf-midanet-mode="light"]{--mf-mn-bg:#f3f5fa;--mf-mn-surface:#ffffff;--mf-mn-alt:#edf2fa;--mf-mn-ink:#17263c;--mf-mn-line:#cbd5e3;--mf-mn-link:#174eb5;color-scheme:light}
html[data-mf-midanet-mode="dark"]{--mf-mn-bg:#101722;--mf-mn-surface:#172231;--mf-mn-alt:#202f43;--mf-mn-ink:#edf3fb;--mf-mn-line:#43536a;--mf-mn-link:#9cc5ff;color-scheme:dark}
html[data-mf-midanet-mode] body{background-color:var(--mf-mn-bg)!important;color:var(--mf-mn-ink)!important;font-family:Arial,system-ui,sans-serif!important;line-height:1.5}
html[data-mf-midanet-mode] :where(main,section,article,aside,header,footer,nav,form,fieldset,div,table,thead,tbody,tfoot,tr,td,th){background-color:var(--mf-mn-surface)!important;color:var(--mf-mn-ink)!important;border-color:var(--mf-mn-line)!important}
html[data-mf-midanet-mode] :where(p,span,label,font,li,h1,h2,h3,h4){color:var(--mf-mn-ink)!important;font-family:Arial,system-ui,sans-serif!important}
html[data-mf-midanet-mode] :where(td,th){padding:.4rem .55rem!important;line-height:1.45;border-color:var(--mf-mn-line)!important}
html[data-mf-midanet-mode] tbody>tr:nth-child(even)>td{background-color:var(--mf-mn-alt)!important}
html[data-mf-midanet-mode] th{background-color:var(--mf-mn-alt)!important;font-weight:700}
html[data-mf-midanet-mode] a{color:var(--mf-mn-link)!important;text-underline-offset:.15em}
html[data-mf-midanet-mode] :where(button,select,textarea,input:not([type="image"]):not([type="checkbox"]):not([type="radio"])){background-color:var(--mf-mn-surface)!important;color:var(--mf-mn-ink)!important;border-color:var(--mf-mn-line)!important;border-radius:5px;font-family:Arial,system-ui,sans-serif!important}
html[data-mf-midanet-mode] :where(a,button,input,select,textarea):focus-visible{outline:3px solid var(--mf-mn-link)!important;outline-offset:2px}
html[data-mf-midanet-mode][data-mf-midanet-font="large"] body{font-size:18px!important}
html[data-mf-midanet-mode][data-mf-midanet-font="large"] :where(td,th,p,li,span,font,label,input,select,textarea,button,a){font-size:18px!important}
html[data-mf-midanet-mode] #mf-midanet-appearance-restore{position:fixed!important;bottom:12px!important;left:12px!important;right:auto!important;z-index:2147483647!important;padding:9px 13px!important;border:1px solid var(--mf-mn-line)!important;border-radius:9px!important;background:var(--mf-mn-surface)!important;color:var(--mf-mn-ink)!important;font:14px Arial,sans-serif!important;box-shadow:0 3px 14px #0003;cursor:pointer!important}
`;
let settings = {mode: 'off', font: 'normal'}, revision = 0, observer = null, style = null, button = null;
const normalize = value => ({mode: ['off', 'light', 'dark'].includes(value?.mode) ? value.mode : 'off', font: value?.font === 'large' ? 'large' : 'normal'});
function owned(id) {
  const element = document.getElementById(id);
  return element?.getAttribute('data-mf-owned') === OWNER ? element : null;
}
function clearAppearance() {
  (style || owned(STYLE_ID))?.remove(); (button || owned(BUTTON_ID))?.remove();
  style = null; button = null;
  document.documentElement.removeAttribute(MODE);
  document.documentElement.removeAttribute(FONT);
}
function restore() {
  revision++; settings = {mode: 'off', font: settings.font};
  observer?.disconnect(); observer = null;
  clearAppearance();
}
function observe() {
  if (observer) return;
  observer = new MutationObserver(() => apply());
  observer.observe(document.documentElement, {subtree: true, childList: true, attributes: true, attributeFilter: ['type', 'autocomplete', 'name', 'id']});
}
function apply() {
  if (!vault.peekStatus().unlocked) {restore(); return;}
  if (!document.documentElement || settings.mode === 'off') {restore(); return;}
  observe();
  // Only field metadata is inspected. Credential values and portal data are
  // never read; the whole page keeps its original styling during sign-in/OTP.
  if (document.querySelector(CREDENTIALS)) {clearAppearance(); return;}
  if (!document.body) return;
  style = style?.isConnected ? style : owned(STYLE_ID);
  if (!style) {
    style = document.createElement('style'); style.id = STYLE_ID;
    style.setAttribute('data-mf-owned', OWNER); style.textContent = CSS;
    (document.head || document.documentElement).append(style);
  }
  document.documentElement.setAttribute(MODE, settings.mode);
  document.documentElement.setAttribute(FONT, settings.font);
  button = button?.isConnected ? button : owned(BUTTON_ID);
  if (!button) {
    button = document.createElement('button'); button.id = BUTTON_ID; button.type = 'button';
    button.setAttribute('data-mf-owned', OWNER); button.setAttribute('aria-label', 'חזרה לתצוגה המקורית של מידע־נט');
    button.textContent = 'תצוגה מקורית';
    document.body.append(button);
  }
  button.onclick = () => {
    const value = {mode: 'off', font: settings.font}; restore();
    void api.storage.local.set({[KEY]: value}).catch(() => {});
  };
}
async function refresh() {
  const current = ++revision;
  try {
    const state = await vault.status();
    if (!state.unlocked || current !== revision) {if (current === revision) restore(); return;}
    const value = (await api.storage.local.get(KEY))[KEY];
    if (current !== revision || !vault.peekStatus().unlocked || state.epoch !== vault.peekStatus().epoch) return;
    settings = normalize(value); apply();
  } catch {if (current === revision) restore();}
}
api.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !Object.prototype.hasOwnProperty.call(changes, KEY) || !vault.peekStatus().unlocked) return;
  revision++; settings = normalize(changes[KEY].newValue); apply();
});
api.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender?.id !== api.runtime.id || message?.type !== 'mfMidanetAppearanceRestore') return;
  restore(); reply({ok: true, restored: true});
});
globalThis.__mfMidanetAppearance = Object.freeze({version: '4.10', refresh, restore});
vault.subscribeStatus(value => {if (!value.unlocked) restore(); else void refresh();});
void refresh();
})();
