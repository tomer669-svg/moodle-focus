(() => {
'use strict';
const S=globalThis.MFStudy46, ALARM='mfStudyAlerts46', LEDGER='mfStudyAlertsLedger46';
const storage=globalThis.MFPlatform?.storage,vault=globalThis.MFVaultClient;
let queue=Promise.resolve();
const unlocked=epoch=>vault?.peekStatus().unlocked===true&&vault.peekStatus().epoch===epoch;
async function clear(){
 try{await chrome.action.setBadgeText({text:''});await chrome.action.setTitle({title:'Moodle Focus · הכספת נעולה'})}catch{}
 try{const all=await chrome.notifications?.getAll();if(all)await Promise.allSettled(Object.keys(all).map(id=>chrome.notifications.clear(id)))}catch{}
}
async function check(){
 if(!vault||!storage){await clear();return}const current=await vault.status();if(!current.unlocked){await clear();return}const epoch=current.epoch;
 const v=await storage.local.get(['mfPopupCache4','mfLocalMarks41','mfSyncState41',S.KEY,LEDGER]);if(!unlocked(epoch))return;
 const cache=v.mfPopupCache4,settings=S.normalize(v[S.KEY]),phase=v.mfSyncState41?.phase,items=S.assignmentEvents(cache,v.mfLocalMarks41),count=S.urgent(items).length;
 await chrome.action.setBadgeBackgroundColor({color:'#6938d3'});if(!unlocked(epoch)){await clear();return}
 await chrome.action.setBadgeText({text:count?String(Math.min(99,count))+(count>99?'+':''):''});if(!unlocked(epoch)){await clear();return}
 await chrome.action.setTitle({title:'Moodle Focus'+(count?' · '+count+' הגשות ב־48 השעות הקרובות לפי המידע השמור':'')});if(!unlocked(epoch)){await clear();return}
 if(!cache?.account||phase!=='ready'||cache.partial||!settings.notify||!await chrome.permissions.contains({permissions:['notifications']}))return;
 if(!unlocked(epoch))return;
 const ledger=v[LEDGER]||{},key=String(cache.account),r=S.notices(items,ledger[key]);if(r.newCount||r.dueCount){const parts=[];if(r.newCount)parts.push('זוהו '+r.newCount+' מטלות חדשות מאז הבדיקה האחרונה.');if(r.dueCount)parts.push(r.dueCount+' הגשות פתוחות ב־48 השעות הקרובות.');const notice=await chrome.notifications.create({type:'basic',iconUrl:chrome.runtime.getURL('icons/icon128.png'),title:'Moodle Focus',message:parts.join(' '),priority:1});if(!unlocked(epoch)){try{await chrome.notifications.clear(notice)}catch{}return}}
 if(unlocked(epoch))await vault.update([LEDGER],data=>{if(!unlocked(epoch))throw Error('locked');return {[LEDGER]:{...(data[LEDGER]||{}),[key]:r.ledger}}});
}
const run=()=>{queue=queue.catch(()=>{}).then(check).catch(()=>{});return queue};
async function setup(){try{if(!await chrome.alarms.get(ALARM))await chrome.alarms.create(ALARM,{periodInMinutes:10});await run()}catch{}}
chrome.runtime.onInstalled.addListener(setup);chrome.runtime.onStartup.addListener(setup);chrome.alarms.onAlarm.addListener(a=>{if(a.name===ALARM)run()});storage?.onChanged.addListener((x,area)=>{if(area==='local'&&['mfPopupCache4','mfLocalMarks41','mfSyncState41',S.KEY].some(k=>x[k]))run()});vault?.subscribeStatus(value=>{if(!value.unlocked)void clear();else void run()});setup();
})();
