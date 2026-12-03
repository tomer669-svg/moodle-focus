(() => {
'use strict';
if (globalThis.MF_DEMO || globalThis.MFMidanetAppearanceWorker) return;
const api = globalThis.MFPlatform, vault = globalThis.MFVaultClient;
if (!api?.storage?.local || !api?.scripting || !api?.permissions || !vault) return;
const KEY = 'mfMidanetAppearance', ORIGIN = 'https://wwwi.colman.ac.il/*';
const MATCH = 'https://wwwi.colman.ac.il/yedion/*', ID = 'mf-midanet-appearance';
const definition = {id: ID, matches: [MATCH], js: ['vault-client.js','midanet-appearance.js'], runAt: 'document_idle', allFrames: false, persistAcrossSessions: true, world: 'ISOLATED'};
const knownTabs = new Set();
let queue = Promise.resolve(), reloadRequired = false;
function normalize(value) {
  return {mode: ['off', 'light', 'dark'].includes(value?.mode) ? value.mode : 'off', font: value?.font === 'large' ? 'large' : 'normal'};
}
function portalTab(tab) {
  try {
    const url = new URL(tab.url);
    return Number.isInteger(tab.id) && tab.id >= 0 && url.origin === 'https://wwwi.colman.ac.il' && url.pathname.startsWith('/yedion/');
  } catch {return false;}
}
function trusted(sender) {
  if (sender?.id !== api.runtime.id) return false;
  try {
    const url = new URL(sender.url), extension = new URL(api.runtime.getURL('/'));
    return url.protocol === extension.protocol && url.host === extension.host && ['/popup.html', '/workspace.html'].includes(url.pathname);
  } catch {return false;}
}
async function currentTabs() {
  try {return (await api.tabs.query({url: [MATCH]})).filter(portalTab);} catch {return [];}
}
async function restoreTabs(permitted) {
  const current = new Set((await currentTabs()).map(tab => tab.id));
  const ids = new Set([...knownTabs, ...current]);
  let failed = false;
  for (const tabId of ids) {
    try {
      const answer = await api.tabs.sendMessage(tabId, {type: 'mfMidanetAppearanceRestore'}, {frameId: 0});
      if (!answer?.restored) throw Error('restore');
    } catch {
      if (!permitted) {failed = true; continue;}
      // A known tab may have navigated elsewhere since injection. A fresh
      // portal match is required before any fallback script execution.
      if (!current.has(tabId)) {knownTabs.delete(tabId); continue;}
      try {
        await api.scripting.executeScript({target: {tabId, frameIds: [0]}, func: () => {
          if (location.origin !== 'https://wwwi.colman.ac.il' || !location.pathname.startsWith('/yedion/')) return;
          globalThis.__mfMidanetAppearance?.restore();
        }});
      } catch {failed = true;}
    }
    knownTabs.delete(tabId);
  }
  return failed;
}
async function run() {
  const state = await vault.status(), epoch = state.epoch;
  const unlocked = () => state.unlocked && vault.peekStatus().unlocked && vault.peekStatus().epoch === epoch;
  const permitted = await api.permissions.contains({origins: [ORIGIN]});
  if (!unlocked()) {
    const registered = await api.scripting.getRegisteredContentScripts({ids: [ID]});
    if (registered.length) await api.scripting.unregisterContentScripts({ids: [ID]});
    const failed = await restoreTabs(permitted); reloadRequired = permitted ? failed : reloadRequired || failed;
    return {ok: true, active: false, locked: true, permission: permitted, reloadRequired};
  }
  const raw = (await api.storage.local.get(KEY))[KEY];
  if (!unlocked()) return run();
  const settings = normalize(raw), permissionLost = !permitted && settings.mode !== 'off';
  if (!permitted) settings.mode = 'off';
  if (!raw || Object.keys(raw).length !== 2 || raw.mode !== settings.mode || raw.font !== settings.font)
    await api.storage.local.set({[KEY]: settings});
  const registered = await api.scripting.getRegisteredContentScripts({ids: [ID]});
  if (!unlocked()) return run();
  const active = permitted && settings.mode !== 'off';
  if (!active) {
    if (registered.length) await api.scripting.unregisterContentScripts({ids: [ID]});
    const failed = await restoreTabs(permitted);
    // After revocation Chrome may prevent reaching a previously styled tab.
    // Keep a reload hint until a permitted restoration can be confirmed.
    reloadRequired = permitted ? failed : reloadRequired || failed || permissionLost || registered.length > 0;
    return {ok: true, active: false, permission: permitted, reloadRequired};
  }
  const existing = registered[0];
  const matches = existing && JSON.stringify(existing.matches) === JSON.stringify(definition.matches) &&
    JSON.stringify(existing.js) === JSON.stringify(definition.js) && existing.runAt === definition.runAt &&
    existing.allFrames === false && existing.persistAcrossSessions !== false && (!existing.world || existing.world === 'ISOLATED');
  if (registered.length && !matches) await api.scripting.unregisterContentScripts({ids: [ID]});
  if (!unlocked()) return run();
  if (!matches) await api.scripting.registerContentScripts([definition]);
  if (!unlocked()) return run();
  let failed = false;
  for (const tab of await currentTabs()) {
    if (!unlocked()) return run();
    try {
      await api.scripting.executeScript({target: {tabId: tab.id, frameIds: [0]}, files: ['vault-client.js','midanet-appearance.js']});
      knownTabs.add(tab.id);
    } catch {failed = true;}
  }
  if (!unlocked()) return run();
  reloadRequired = failed;
  return {ok: true, active: true, permission: true, reloadRequired};
}
function reconcile() {
  const pending = queue.then(run, run);
  queue = pending.catch(() => {});
  return pending;
}
const schedule = () => {void reconcile().catch(() => {});};
api.runtime.onMessage.addListener((message, sender, reply) => {
  if (message?.type !== 'mfMidanetAppearance' || !trusted(sender)) return;
  reconcile().then(reply, () => reply({ok: false, reloadRequired: true}));
  return true;
});
api.storage.onChanged.addListener((changes, area) => {if (area === 'local' && Object.prototype.hasOwnProperty.call(changes, KEY)) schedule();});
api.permissions.onRemoved.addListener(schedule);
api.runtime.onInstalled.addListener(schedule);
api.runtime.onStartup.addListener(schedule);
vault.subscribeStatus(value => {if (!value.unlocked) void restoreTabs(false).catch(() => {}); schedule();});
api.tabs.onRemoved?.addListener(tabId => knownTabs.delete(tabId));
globalThis.MFMidanetAppearanceWorker = Object.freeze({normalize, reconcile});
schedule();
})();
