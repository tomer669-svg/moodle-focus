(() => {
'use strict';
const S=globalThis.MFStudy46, ALARM='mfStudyAlerts46', LEDGER='mfStudyAlertsLedger46';
let queue=Promise.resolve();
async function check(){
 const v=await chrome.storage.local.get(['mfPopupCache4','mfLocalMarks41','mfSyncState41',S.KEY,LEDGER]),cache=v.mfPopupCache4,settings=S.normalize(v[S.KEY]),phase=v.mfSyncState41?.phase,items=S.assignmentEvents(cache,v.mfLocalMarks41),count=S.urgent(items).length;
 await chrome.action.setBadgeBackgroundColor({color:'#6938d3'});await chrome.action.setBadgeText({text:count?String(Math.min(99,count))+(count>99?'+':''):''});await chrome.action.setTitle({title:'Moodle Focus'+(count?' · '+count+' הגשות ב־48 השעות הקרובות לפי המידע השמור':'')});
 if(!cache?.account||phase!=='ready'||cache.partial||!settings.notify||!await chrome.permissions.contains({permissions:['notifications']}))return;
 const ledger=v[LEDGER]||{},key=String(cache.account),r=S.notices(items,ledger[key]);if(r.newCount||r.dueCount){const parts=[];if(r.newCount)parts.push('זוהו '+r.newCount+' מטלות חדשות מאז הבדיקה האחרונה.');if(r.dueCount)parts.push(r.dueCount+' הגשות פתוחות ב־48 השעות הקרובות.');await chrome.notifications.create({type:'basic',iconUrl:chrome.runtime.getURL('icons/icon128.png'),title:'Moodle Focus',message:parts.join(' '),priority:1})}
 ledger[key]=r.ledger;await chrome.storage.local.set({[LEDGER]:ledger});
}
const run=()=>{queue=queue.catch(()=>{}).then(check).catch(()=>{});return queue};
async function setup(){try{if(!await chrome.alarms.get(ALARM))await chrome.alarms.create(ALARM,{periodInMinutes:10});await run()}catch{}}
chrome.runtime.onInstalled.addListener(setup);chrome.runtime.onStartup.addListener(setup);chrome.alarms.onAlarm.addListener(a=>{if(a.name===ALARM)run()});chrome.storage.onChanged.addListener((x,area)=>{if(area==='local'&&['mfPopupCache4','mfLocalMarks41','mfSyncState41',S.KEY].some(k=>x[k]))run()});setup();
})();