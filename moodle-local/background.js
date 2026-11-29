'use strict';
importScripts('focus-utils.js','updates.js','study-core.js','study-notify.js');
MFGitHubUpdate.setupWorker();
const HOME='https://moodle.colman.ac.il/my/',ORIGIN='https://moodle.colman.ac.il';
const STATE='mfSyncState41',CACHE='mfPopupCache4',ALARM='mfAutoSync41';
const get=async k=>(await chrome.storage.local.get(k))[k];
let job=null,creating=null,serial=Promise.resolve();
const locked=fn=>{const p=serial.then(fn,fn);serial=p.catch(()=>{});return p};
const status=async(phase,extra={})=>chrome.storage.local.set({[STATE]:{phase,at:Date.now(),...extra}});
async function setup(){try{if(!await chrome.alarms.get(ALARM))await chrome.alarms.create(ALARM,{periodInMinutes:10})}catch{}}
chrome.runtime.onInstalled.addListener(()=>setup());chrome.runtime.onStartup.addListener(()=>{setup();start(false,false)});setup();
chrome.alarms.onAlarm.addListener(a=>{if(a.name===ALARM)start(false,false)});
async function ensureOffscreen(){const url=chrome.runtime.getURL('offscreen.html');if((await chrome.runtime.getContexts({contextTypes:['OFFSCREEN_DOCUMENT'],documentUrls:[url]})).length)return;if(!creating)creating=chrome.offscreen.createDocument({url:'offscreen.html',reasons:['DOM_PARSER'],justification:'Parse authorised Moodle read-only HTML and assignment metadata without opening a tab.'}).finally(()=>{creating=null});await creating}
const validId=x=>/^\d+$/.test(String(x||''));
function assignmentKey(href){try{const u=new URL(href);if(u.origin===ORIGIN&&u.pathname==='/mod/assign/view.php'&&validId(u.searchParams.get('id')))return ORIGIN+u.pathname+'?id='+u.searchParams.get('id')}catch{}return null}
function mergeAssignment(old,fresh){if(!old)return fresh;const known=fresh.statusKnown===true;const later=Number(old.checkedAt||0)>Number(fresh.checkedAt||0);const keepStatus=(!known&&old.statusKnown)||later;return {...old,...fresh,date:fresh.date||old.date||null,modified:fresh.modified||old.modified||null,status:keepStatus?old.status:fresh.status,statusKnown:keepStatus?old.statusKnown:fresh.statusKnown,done:keepStatus?old.done:fresh.done,statusText:keepStatus?old.statusText:fresh.statusText,checkedAt:keepStatus?old.checkedAt:fresh.checkedAt,stale:!known&&!!old.statusKnown&&!later}};
async function dispatch(j,existing=false){j.id=crypto.randomUUID();j.tabId=null;j.offscreen=!existing;const previous=await get(CACHE);
 if(existing){const tabs=await chrome.tabs.query({url:['https://moodle.colman.ac.il/my/*','https://moodle.colman.ac.il/my','https://moodle.colman.ac.il/course/view.php*','https://moodle.colman.ac.il/mod/assign/view.php*']});for(const tab of tabs){try{const p=await chrome.tabs.sendMessage(tab.id,{type:'mfPing42'});if(!p?.ok)continue;j.tabId=tab.id;const a=await chrome.tabs.sendMessage(tab.id,{type:'mfCollect42',id:j.id,previous});if(a?.accepted)return true}catch{}}return false}
 await ensureOffscreen();const a=await chrome.runtime.sendMessage({target:'offscreen42',type:'collect',id:j.id,previous});return !!a?.accepted;
}
async function start(force=false,interactive=false){if(job){if(interactive)job.interactive=true;return}const j={id:null,interactive,started:Date.now(),offscreen:true,tabId:null,timer:null};job=j;
 try{const s=await get(STATE),c=await get(CACHE);if(!force&&s?.phase==='ready'&&c?.at&&Date.now()-c.at<90000){job=null;return}if(!force&&s?.phase==='auth'&&Date.now()-s.at<30000){job=null;return}
  await status('loading',{message:'בודק חיבור ומעדכן נתונים ברקע, ללא פתיחת לשונית…'});
  let accepted=false;try{accepted=await dispatch(j)}catch{}if(!accepted){try{accepted=await dispatch(j,true)}catch{}}if(!accepted)throw Error('reader');
  j.timer=setTimeout(()=>{if(job===j)finish(j,'error',{message:'זמן הסנכרון חלף. הנתונים השמורים נשארו.'})},240000);
 }catch{if(job===j)await finish(j,'error',{message:'לא ניתן להתחיל קריאה ברקע. פתח את Moodle הרשמי פעם אחת ונסה שוב.'})}}
async function finish(j,phase,extra={}){if(job!==j)return;clearTimeout(j.timer);await status(phase,extra);job=null;try{if(j.offscreen)await chrome.runtime.sendMessage({target:'offscreen42',type:'cancel'})}catch{}if(phase==='auth'&&j.interactive){try{const tabs=await chrome.tabs.query({url:['https://moodle.colman.ac.il/login/*','https://moodle.colman.ac.il/my/*']});const t=tabs[0];if(t?.id!=null){await chrome.tabs.update(t.id,{active:true});if(t.windowId!=null)await chrome.windows.update(t.windowId,{focused:true})}else await chrome.tabs.create({url:HOME})}catch{}}}
function sourceOK(j,sender){return j.offscreen?sender.url===chrome.runtime.getURL('offscreen.html'):sender.tab?.id===j.tabId}
async function commit(msg){return locked(async()=>{const prev=await get(CACHE),same=!!msg.account&&prev?.account===msg.account;
 if(!msg.account&&prev?.account)throw Error('account');
 const courses=msg.courses.map(c=>{const old=same?prev.courses?.find(x=>String(x.id)===String(c.id)):null;if(!old)return c;if(!c.info||c.info.error)return {...c,official:c.official??old.official,info:old.info,stale:true};const map=new Map((old.info?.assignments||[]).map(a=>[assignmentKey(a.href),a]));const current=new Map();for(const a of c.info.assignments||[]){const k=assignmentKey(a.href);if(k)current.set(k,mergeAssignment(map.get(k),{...a,href:k}));}if(c.info.assignmentFailed){for(const [k,a] of map)if(k&&!current.has(k))current.set(k,{...a,stale:true})}else{for(const [k,a] of map)if(k&&!current.has(k)&&Number(a.checkedAt||0)>Number(msg.startedAt||0))current.set(k,{...a,stale:true})}return {...c,info:{...c.info,assignments:[...current.values()]},stale:!!c.info.assignmentFailed}});
 const events=(msg.events?.length?msg.events:(same?prev?.events||[]:[]));const snapshot={account:msg.account,courses,events,at:msg.at,partial:!!msg.failed,fullAt:msg.failed?(same?(prev.fullAt||(!prev.partial?prev.at:null)):null):msg.at};await chrome.storage.local.set({[CACHE]:snapshot});return snapshot;
 })}
async function observe(msg,sender){if(!sender.tab||!sender.url?.startsWith(ORIGIN+'/mod/assign/view.php')||!validId(msg.account))return;const href=assignmentKey(msg.assignment?.href);if(!href||href!==assignmentKey(sender.url))return;await locked(async()=>{const old=await get(CACHE);if(!old||old.account!==msg.account)return;const c=old.courses.find(x=>String(x.id)===String(msg.cid))||old.courses.find(x=>x.info?.assignments?.some(a=>assignmentKey(a.href)===href));if(!c)return;const a=msg.assignment;const info=c.info||{assignments:[],exams:[]};const list=info.assignments||[];const ix=list.findIndex(x=>assignmentKey(x.href)===href);if(ix>=0)list[ix]=mergeAssignment(list[ix],a);else list.push(a);c.info={...info,assignments:list};old.lastActivityAt=Date.now();await chrome.storage.local.set({[CACHE]:old})});}
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{if(sender.id!==chrome.runtime.id)return;
 if(msg?.type==='mfStart41'){start(msg.force===true,msg.interactive===true);reply({started:true});return}
 if(msg?.type==='mfClear41'){(async()=>{const j=job;if(j){job=null;clearTimeout(j.timer);try{await chrome.runtime.sendMessage({target:'offscreen42',type:'cancel'})}catch{}}await locked(()=>chrome.storage.local.remove([CACHE,'mfLiveSnapshot4',STATE]));reply({ok:true})})().catch(()=>reply({ok:false}));return true}
 if(msg?.type==='mfAssignmentObserved42'){observe(msg,sender).then(()=>reply({ok:true}),()=>reply({ok:false}));return true}
 const j=job;if(!j||msg?.id!==j.id||!sourceOK(j,sender))return;
 if(msg.type==='mfProgress42'){status('scanning',{finished:msg.finished,total:msg.total,message:msg.detailTotal!=null?`מחובר · בודק מטלות ${msg.detailDone}/${msg.detailTotal}`:`מחובר · סורק קורסים ${msg.finished}/${msg.total}`}).then(()=>reply({ok:true}),()=>reply({ok:false}));return true}
 if(msg.type==='mfResult42'){(async()=>{if(j.offscreen&&msg.phase!=='ready'){// Some institutions restrict cross-origin session cookies. Reuse an existing tab if one is open, never create it for sync.
   try{const prior=msg.phase;const ok=await dispatch(j,true);if(ok){await status('loading',{message:'משתמש בחיבור הקיים ל־Moodle…'});reply({ok:true});return}await finish(j,prior==='auth'?'auth':'error',{message:prior==='auth'?'נדרשת התחברות. הנתונים השמורים נשארו.':msg.message||'קריאה ברקע לא הצליחה. פתח את Moodle הרשמי ונסה שוב.'})}catch{await finish(j,'error',{message:'הסנכרון לא הצליח. הנתונים השמורים נשארו.'})}
  }else if(msg.phase==='ready'){const snapshot=await commit({...msg,startedAt:j.started});await finish(j,'ready',{at:msg.at,failed:msg.failed,finished:msg.finished,total:msg.total,message:snapshot.partial?'סנכרון חלקי':'סנכרון הושלם'})}else await finish(j,msg.phase==='auth'?'auth':'error',{message:msg.message||'הסנכרון לא הצליח. הנתונים השמורים נשארו.'});reply({ok:true})})().catch(async()=>{if(job===j)await finish(j,'error',{message:'שגיאה בסנכרון. הנתונים השמורים נשארו.'});reply({ok:false})});return true}
});
chrome.tabs.onUpdated.addListener((id,change,tab)=>{if(change.status==='complete'&&!job&&tab.url?.startsWith(ORIGIN+'/my/'))get(STATE).then(s=>start(s?.phase==='auth',false)).catch(()=>{})});
