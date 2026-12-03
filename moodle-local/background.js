'use strict';
importScripts('vault-crypto.js','vault-worker.js','focus-utils.js','study-core.js');

// Only this trusted worker receives the native persistent/session storage APIs.
// Other extension contexts receive data through the scoped broker below.
const VAULT_TYPE='mfVault410', VAULT_STATUS='mfVaultStatus410', VAULT_CHANGED='mfVaultChanged410';
const dataListeners=new Set(), vaultListeners=new Set();
let vaultControl=crypto.randomUUID();
let vaultState={state:'locked',initialized:false,unlocked:false,migrationPending:false,revision:null,epoch:null,controlToken:vaultControl},vaultGeneration=0;
let vaultReady, dataEvents=Promise.resolve(), restoringVault=false, vaultBooted=false, explicitLocks=0;
const cloneVaultValue=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));
const vaultError=(code,message)=>Object.assign(Error(message||'יש לפתוח את הכספת כדי לגשת לנתונים.'),{code});
const vault=MFVaultWorker.create({local:chrome.storage.local,session:chrome.storage.session,
 onChange:keys=>queueMicrotask(()=>vaultDataChanged(keys)),onStatus:value=>queueMicrotask(()=>{if(!value.unlocked)vaultStatusChanged(value);else void currentVaultStatus().catch(()=>{})})});
const VAULT_TABS=['https://moodle.colman.ac.il/my/*','https://moodle.colman.ac.il/my','https://moodle.colman.ac.il/course/view.php*','https://moodle.colman.ac.il/mod/assign/view.php*','https://wwwi.colman.ac.il/yedion/*'];
async function broadcastVault(message,generation=vaultGeneration){
 try{await chrome.runtime.sendMessage(message)}catch{}
 try{const tabs=await chrome.tabs.query({url:VAULT_TABS});if(generation!==vaultGeneration)return;await Promise.allSettled(tabs.filter(t=>Number.isInteger(t.id)).map(t=>chrome.tabs.sendMessage(t.id,message,{frameId:0})))}catch{}
}
async function clearVaultIndicators(){
 try{await chrome.action.setBadgeText({text:''});await chrome.action.setTitle({title:'Moodle Focus · הכספת נעולה'})}catch{}
 try{const all=await chrome.notifications?.getAll();if(all)await Promise.allSettled(Object.keys(all).map(id=>chrome.notifications.clear(id)))}catch{}
}
function closeVaultGate(){
 explicitLocks++;vaultGeneration++;vaultControl=crypto.randomUUID();vaultState={...vaultState,state:vaultState.initialized?'locked':'unconfigured',unlocked:false,epoch:null,revision:null,controlToken:vaultControl};
 const pending=stopSync();void clearVaultIndicators();
 for(const fn of [...vaultListeners]){try{fn(cloneVaultValue(vaultState))}catch{}}
 void broadcastVault({type:VAULT_STATUS,status:vaultState});return pending;
}
function vaultStatusChanged(value){
 const next={state:value.state,initialized:value.initialized===true,unlocked:value.unlocked===true,migrationPending:value.migrationPending===true,revision:value.revision||null,epoch:value.epoch||null,...(value.errorCode?{errorCode:value.errorCode}:{})};
 const wasUnlocked=vaultState.unlocked,changed=['state','initialized','unlocked','migrationPending','epoch','errorCode'].some(k=>vaultState[k]!==next[k]);
 if(vaultState.unlocked!==next.unlocked||vaultState.epoch!==next.epoch){vaultGeneration++;vaultControl=crypto.randomUUID()}
 next.controlToken=vaultControl;
 vaultState=next;
 if(!next.unlocked){void stopSync();void clearVaultIndicators()}
 if(changed){for(const fn of [...vaultListeners]){try{fn(cloneVaultValue(next))}catch{}}void broadcastVault({type:VAULT_STATUS,status:next})}
 if(next.unlocked&&!wasUnlocked)void start(false,false);
 return cloneVaultValue(next);
}
async function currentVaultStatus(){await vaultReady;const generation=vaultGeneration,value=await vault.status();return generation===vaultGeneration?vaultStatusChanged(value):cloneVaultValue(vaultState)}
async function withVault(operation,expectedEpoch){
 const entered=vaultGeneration,locks=explicitLocks,beforeBoot=!vaultBooted;
 await vaultReady;
 if(locks!==explicitLocks||!beforeBoot&&entered!==vaultGeneration)throw vaultError('VAULT_SESSION_CHANGED');
 const checking=vaultGeneration,state=await vault.status();
 if(locks!==explicitLocks||checking!==vaultGeneration)throw vaultError('VAULT_SESSION_CHANGED');
 if(!state.unlocked||!vaultState.unlocked)throw vaultError('VAULT_LOCKED');
 if(expectedEpoch!==undefined&&expectedEpoch!==state.epoch)throw vaultError('VAULT_SESSION_CHANGED');
 const generation=vaultGeneration,epoch=state.epoch,value=await operation(state);
 if(generation!==vaultGeneration||!vaultState.unlocked||epoch!==vaultState.epoch)throw vaultError('VAULT_SESSION_CHANGED','הכספת ננעלה מאז תחילת הפעולה.');
 return value;
}
function vaultDataChanged(keys){
 const list=[...new Set(keys)],generation=vaultGeneration,epoch=vaultState.epoch;
 if(!vaultState.unlocked)return;
 void broadcastVault({type:VAULT_CHANGED,keys:list,epoch},generation);
 dataEvents=dataEvents.catch(()=>{}).then(async()=>{
  if(generation!==vaultGeneration||!vaultState.unlocked)return;
  const values=await withVault(state=>vault.get(list,{epoch:state.epoch}),epoch);if(generation!==vaultGeneration)return;
  const changes={};for(const key of list)changes[key]=Object.prototype.hasOwnProperty.call(values,key)?{newValue:values[key]}:{};
  for(const fn of [...dataListeners]){try{fn(cloneVaultValue(changes),'local')}catch{}}
 }).catch(()=>{});
}
async function updateVault(keys,transform){
 const generation=vaultGeneration;
 for(let attempt=0;attempt<5;attempt++){
  const read=await withVault(state=>vault.read(keys,{epoch:state.epoch})),values=await transform(cloneVaultValue(read.values));
  if(generation!==vaultGeneration)throw vaultError('VAULT_SESSION_CHANGED');
  try{await withVault(()=>vault.compareAndSet(values,read.revision));return cloneVaultValue(values)}catch(e){if(e.code!=='VAULT_CONFLICT'||attempt===4)throw e}
 }
}
const workerPlatform=Object.create(chrome);
Object.defineProperty(workerPlatform,'storage',{value:{local:{get:keys=>withVault(state=>vault.get(keys,{epoch:state.epoch})),set:values=>withVault(state=>vault.set(values,{epoch:state.epoch})),remove:keys=>withVault(state=>vault.remove(keys,{epoch:state.epoch}))},onChanged:{addListener:fn=>dataListeners.add(fn),removeListener:fn=>dataListeners.delete(fn),hasListener:fn=>dataListeners.has(fn)}}});
globalThis.MFPlatform=workerPlatform;
globalThis.MFVaultClient=Object.freeze({status:currentVaultStatus,getStatus:currentVaultStatus,peekStatus:()=>cloneVaultValue(vaultState),
 subscribeStatus(fn){vaultListeners.add(fn);void currentVaultStatus().then(s=>{if(vaultListeners.has(fn))fn(s)}).catch(()=>{});return()=>vaultListeners.delete(fn)},
 update:updateVault,read:keys=>withVault(state=>vault.read(keys,{epoch:state.epoch})),compareAndSet:(values,revision)=>withVault(()=>vault.compareAndSet(values,revision))});
vaultReady=Promise.resolve(vault.ready).then(async()=>{const generation=vaultGeneration,value=await vault.status();const result=generation===vaultGeneration?vaultStatusChanged(value):cloneVaultValue(vaultState);vaultBooted=true;return result});

const MOODLE_KEYS=new Set(['mfPreferencesV3','mfFocusEnabled47','mfTheme42','mfCourseView43','mfStudy46','mfPopupCache4','mfSyncState41','mfLiveSnapshot4','mfPersonal4','mfLocalMarks41']);
function vaultRole(sender){
 if(sender?.id!==chrome.runtime.id||sender.frameId!=null&&sender.frameId!==0)return null;
 try{const u=new URL(sender.url),ext=new URL(chrome.runtime.getURL('/'));
  if(u.origin===ext.origin&&u.protocol===ext.protocol&&u.host===ext.host&&['/popup.html','/workspace.html'].includes(u.pathname))return 'admin';
  if(sender.tab&&u.origin==='https://moodle.colman.ac.il'&&(/^\/my\/?$/.test(u.pathname)||u.pathname.startsWith('/my/')||['/course/view.php','/mod/assign/view.php'].includes(u.pathname)))return 'moodle';
  if(sender.tab&&u.origin==='https://wwwi.colman.ac.il'&&u.pathname.startsWith('/yedion/'))return 'portal';
 }catch{}return null;
}
function scopedKeys(role,keys){
 if(role==='admin')return keys;
 const allowed=role==='portal'?new Set(['mfMidanetAppearance']):MOODLE_KEYS;
 if(keys==null)return [...allowed];
 const list=typeof keys==='string'?[keys]:Array.isArray(keys)?keys:keys&&typeof keys==='object'?Object.keys(keys):null;
 if(!list||list.some(key=>typeof key!=='string'||!allowed.has(key)))throw vaultError('VAULT_FORBIDDEN','אין הרשאה לנתונים המבוקשים.');
 return keys;
}
function scopedValues(role,values){
 if(!values||typeof values!=='object'||Array.isArray(values))throw vaultError('VAULT_INVALID','נתונים לא תקינים.');
 scopedKeys(role,Object.keys(values));
 if(role==='portal'){
  const s=values.mfMidanetAppearance;
  if(Object.keys(values).length!==1||!s||!['off','light','dark'].includes(s.mode)||!['normal','large'].includes(s.font)||Object.keys(s).some(k=>!['mode','font'].includes(k)))throw vaultError('VAULT_FORBIDDEN','הגדרת תצוגה לא תקינה.');
 }
 return values;
}
async function openVaultWorkspace(){
 const url=chrome.runtime.getURL('workspace.html');
 let tabs=[];try{tabs=await chrome.tabs.query({url:url+'*'})}catch{}
 const tab=tabs.find(t=>Number.isInteger(t.id));
 if(tab){await chrome.tabs.update(tab.id,{active:true});if(tab.windowId!=null)await chrome.windows.update(tab.windowId,{focused:true})}
 else await chrome.tabs.create({url});
 return {opened:true};
}
async function routeVault(message,role){
 if(!role)throw vaultError('VAULT_FORBIDDEN','הפעולה אינה מורשית.');
 const action=message.action;
 if(action==='status')return currentVaultStatus();
 if(action==='open')return openVaultWorkspace();
 if(['setup','unlock','lock','exportBackup','decryptBackup','restoreBackup'].includes(action)&&role!=='admin')throw vaultError('VAULT_FORBIDDEN','פתח את חלון התוסף כדי לבצע פעולה זו.');
 if(action==='lock'){const abort=closeVaultGate();await vault.lock();await abort;await clearVaultIndicators();return currentVaultStatus()}
 if(action==='setup'||action==='unlock'){const generation=vaultGeneration;if(message.controlToken!==vaultControl)throw vaultError('VAULT_SESSION_CHANGED');await vaultReady;if(generation!==vaultGeneration||message.controlToken!==vaultControl)throw vaultError('VAULT_SESSION_CHANGED');await vault[action](message.passphrase);return currentVaultStatus()}
 if(typeof message.epoch!=='string')throw vaultError('VAULT_SESSION_CHANGED');
 if(action==='restoreBackup'){
  if(typeof message.expectedRevision!=='string'||!message.expectedRevision)throw vaultError('VAULT_INPUT','יש לבדוק מחדש את הגיבוי לפני השחזור.');
  if(restoringVault)throw vaultError('VAULT_CONFLICT','שחזור אחר עדיין מתבצע.');
  restoringVault=true;
  try{await stopSync();return await locked(()=>withVault(()=>vault.restoreBackup(message.envelope,message.passphrase,message.expectedRevision),message.epoch))}
  finally{restoringVault=false}
 }
 return withVault(state=>{
  const options={epoch:state.epoch};
  if(action==='get')return vault.get(scopedKeys(role,message.keys),options);
  if(action==='read')return vault.read(scopedKeys(role,message.keys),options);
  if(action==='set')return vault.set(scopedValues(role,message.values),options);
  if(action==='remove')return vault.remove(scopedKeys(role,message.keys),options);
  if(action==='compareAndSet')return vault.compareAndSet(scopedValues(role,message.values),message.expectedRevision);
  if(action==='exportBackup')return vault.exportBackup(message.passphrase,options);
  if(action==='decryptBackup')return vault.decryptBackup(message.envelope,message.passphrase,options);
  throw vaultError('VAULT_INVALID','פעולה לא מוכרת.');
 },message.epoch);
}
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
 if(message?.type!==VAULT_TYPE)return;
 routeVault(message,vaultRole(sender)).then(value=>reply({ok:true,value}),error=>reply({ok:false,error:{code:typeof error?.code==='string'?error.code:'VAULT_ERROR',message:String(error?.message||'הפעולה בכספת נכשלה.').slice(0,300)}}));return true;
});
importScripts('study-notify.js','midanet-appearance-worker.js');

const HOME='https://moodle.colman.ac.il/my/',ORIGIN='https://moodle.colman.ac.il';
const STATE='mfSyncState41',CACHE='mfPopupCache4',ALARM='mfAutoSync41';
const get=async k=>(await MFPlatform.storage.local.get(k))[k];
let job=null,creating=null,serial=Promise.resolve();
const locked=fn=>{const p=serial.then(fn,fn);serial=p.catch(()=>{});return p};
const activeJob=j=>job===j&&!restoringVault&&vaultState.unlocked&&j.epoch===vaultGeneration;
async function stopSync(){
 const previous=job;job=null;if(!previous)return;clearTimeout(previous.timer);
 try{if(previous.offscreen)await chrome.runtime.sendMessage({target:'offscreen42',type:'cancel'});else if(previous.tabId!=null)await chrome.tabs.sendMessage(previous.tabId,{type:'mfCancel42',id:previous.id},{frameId:0})}catch{}
}
const status=async(phase,extra={})=>MFPlatform.storage.local.set({[STATE]:{phase,at:Date.now(),...extra}});
async function setup(){try{if(!await chrome.alarms.get(ALARM))await chrome.alarms.create(ALARM,{periodInMinutes:10})}catch{}}
chrome.runtime.onInstalled.addListener(()=>setup());chrome.runtime.onStartup.addListener(()=>{setup();start(false,false)});setup();
chrome.alarms.onAlarm.addListener(a=>{if(a.name===ALARM)start(false,false)});
async function ensureOffscreen(){const url=chrome.runtime.getURL('offscreen.html');if((await chrome.runtime.getContexts({contextTypes:['OFFSCREEN_DOCUMENT'],documentUrls:[url]})).length)return;if(!creating)creating=chrome.offscreen.createDocument({url:'offscreen.html',reasons:['DOM_PARSER'],justification:'Parse authorised Moodle read-only HTML and assignment metadata without opening a tab.'}).finally(()=>{creating=null});await creating}
const validId=x=>/^\d+$/.test(String(x||''));
function assignmentKey(href){try{const u=new URL(href);if(u.origin===ORIGIN&&u.pathname==='/mod/assign/view.php'&&validId(u.searchParams.get('id')))return ORIGIN+u.pathname+'?id='+u.searchParams.get('id')}catch{}return null}
function mergeAssignment(old,fresh){if(!old)return fresh;const known=fresh.statusKnown===true;const later=Number(old.checkedAt||0)>Number(fresh.checkedAt||0);const keepStatus=(!known&&old.statusKnown)||later;return {...old,...fresh,date:fresh.date||old.date||null,modified:fresh.modified||old.modified||null,status:keepStatus?old.status:fresh.status,statusKnown:keepStatus?old.statusKnown:fresh.statusKnown,done:keepStatus?old.done:fresh.done,statusText:keepStatus?old.statusText:fresh.statusText,checkedAt:keepStatus?old.checkedAt:fresh.checkedAt,stale:!known&&!!old.statusKnown&&!later}};
async function dispatch(j,existing=false){if(!activeJob(j))return false;j.id=crypto.randomUUID();j.tabId=null;j.offscreen=!existing;const previous=await get(CACHE);if(!activeJob(j))return false;
 if(existing){const tabs=await chrome.tabs.query({url:['https://moodle.colman.ac.il/my/*','https://moodle.colman.ac.il/my','https://moodle.colman.ac.il/course/view.php*','https://moodle.colman.ac.il/mod/assign/view.php*']});for(const tab of tabs){try{if(!activeJob(j))return false;const p=await chrome.tabs.sendMessage(tab.id,{type:'mfPing42'},{frameId:0});if(!p?.ok||!activeJob(j))continue;j.tabId=tab.id;const a=await chrome.tabs.sendMessage(tab.id,{type:'mfCollect42',id:j.id,previous,epoch:vaultState.epoch},{frameId:0});if(a?.accepted&&activeJob(j))return true}catch{}}return false}
 await ensureOffscreen();if(!activeJob(j))return false;const a=await chrome.runtime.sendMessage({target:'offscreen42',type:'collect',id:j.id,previous});if(!activeJob(j)){try{await chrome.runtime.sendMessage({target:'offscreen42',type:'cancel'})}catch{}return false}return !!a?.accepted;
}
async function start(force=false,interactive=false,expectedEpoch){if(restoringVault)return;const generation=vaultGeneration;try{const state=await currentVaultStatus();if(!state.unlocked||restoringVault||expectedEpoch!==undefined&&(state.epoch!==expectedEpoch||generation!==vaultGeneration))return}catch{return}if(job){if(force)job.force=true;if(interactive)job.interactive=true;return}const j={id:null,force,interactive,started:Date.now(),offscreen:true,tabId:null,timer:null,epoch:vaultGeneration};job=j;
 try{const s=await get(STATE),c=await get(CACHE);if(!j.force&&s?.phase==='ready'&&c?.at&&Date.now()-c.at<90000){job=null;return}if(!j.force&&s?.phase==='auth'&&Date.now()-s.at<30000){job=null;return}
  if(!activeJob(j))return;await status('loading',{message:'בודק חיבור ומעדכן נתונים ברקע, ללא פתיחת לשונית…'});if(!activeJob(j))return;
  let accepted=false;try{accepted=await dispatch(j)}catch{}if(!accepted){try{accepted=await dispatch(j,true)}catch{}}if(!accepted)throw Error('reader');
  if(activeJob(j))j.timer=setTimeout(()=>{if(activeJob(j))void finish(j,'error',{message:'זמן הסנכרון חלף. הנתונים השמורים נשארו.'})},240000);
 }catch{if(job===j)await finish(j,'error',{message:'לא ניתן להתחיל קריאה ברקע. פתח את Moodle הרשמי פעם אחת ונסה שוב.'})}}
async function finish(j,phase,extra={}){if(!activeJob(j))return;clearTimeout(j.timer);await status(phase,extra);if(!activeJob(j))return;job=null;try{if(j.offscreen)await chrome.runtime.sendMessage({target:'offscreen42',type:'cancel'})}catch{}if(phase==='auth'&&j.interactive&&vaultState.unlocked&&j.epoch===vaultGeneration){try{const tabs=await chrome.tabs.query({url:['https://moodle.colman.ac.il/login/*','https://moodle.colman.ac.il/my/*']});if(!vaultState.unlocked||j.epoch!==vaultGeneration)return;const t=tabs[0];if(t?.id!=null){await chrome.tabs.update(t.id,{active:true});if(t.windowId!=null)await chrome.windows.update(t.windowId,{focused:true})}else await chrome.tabs.create({url:HOME})}catch{}}}
function sourceOK(j,sender){return j.offscreen?sender.url===chrome.runtime.getURL('offscreen.html'):sender.tab?.id===j.tabId}
async function commit(msg,j){return locked(async()=>{if(!activeJob(j))throw vaultError('VAULT_LOCKED');const prev=await get(CACHE),same=!!msg.account&&prev?.account===msg.account;
 if(!msg.account&&prev?.account)throw Error('account');
 const courses=msg.courses.map(c=>{const old=same?prev.courses?.find(x=>String(x.id)===String(c.id)):null;if(!old)return c;if(!c.info||c.info.error)return {...c,official:c.official??old.official,info:old.info,stale:true};const map=new Map((old.info?.assignments||[]).map(a=>[assignmentKey(a.href),a]));const current=new Map();for(const a of c.info.assignments||[]){const k=assignmentKey(a.href);if(k)current.set(k,mergeAssignment(map.get(k),{...a,href:k}));}if(c.info.assignmentFailed){for(const [k,a] of map)if(k&&!current.has(k))current.set(k,{...a,stale:true})}else{for(const [k,a] of map)if(k&&!current.has(k)&&Number(a.checkedAt||0)>Number(msg.startedAt||0))current.set(k,{...a,stale:true})}return {...c,info:{...c.info,assignments:[...current.values()]},stale:!!c.info.assignmentFailed}});
 const events=(msg.events?.length?msg.events:(same?prev?.events||[]:[]));const snapshot={account:msg.account,courses,events,at:msg.at,partial:!!msg.failed,fullAt:msg.failed?(same?(prev.fullAt||(!prev.partial?prev.at:null)):null):msg.at};if(!activeJob(j))throw vaultError('VAULT_LOCKED');await MFPlatform.storage.local.set({[CACHE]:snapshot});return snapshot;
 })}
async function observe(msg,sender){if(restoringVault||!vaultState.unlocked||!sender.tab||!sender.url?.startsWith(ORIGIN+'/mod/assign/view.php')||!validId(msg.account)||msg.epoch!==vaultState.epoch)return;const generation=vaultGeneration,href=assignmentKey(msg.assignment?.href);if(!href||href!==assignmentKey(sender.url))return;await locked(async()=>{if(restoringVault||generation!==vaultGeneration||!vaultState.unlocked)return;const old=await get(CACHE);if(restoringVault||generation!==vaultGeneration||!old||old.account!==msg.account)return;const c=old.courses.find(x=>String(x.id)===String(msg.cid))||old.courses.find(x=>x.info?.assignments?.some(a=>assignmentKey(a.href)===href));if(!c)return;const a=msg.assignment;const info=c.info||{assignments:[],exams:[]};const list=info.assignments||[];const ix=list.findIndex(x=>assignmentKey(x.href)===href);if(ix>=0)list[ix]=mergeAssignment(list[ix],a);else list.push(a);c.info={...info,assignments:list};old.lastActivityAt=Date.now();if(!restoringVault&&generation===vaultGeneration&&vaultState.unlocked)await MFPlatform.storage.local.set({[CACHE]:old})});}
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{if(sender.id!==chrome.runtime.id)return;
 if(msg?.type==='mfStart41'){if(!['admin','moodle'].includes(vaultRole(sender))||!vaultState.unlocked){reply({started:false,code:'VAULT_LOCKED'});return}if(msg.epoch!==vaultState.epoch){reply({started:false,code:'VAULT_SESSION_CHANGED'});return}void start(msg.force===true,msg.interactive===true,msg.epoch);reply({started:true});return}
 if(msg?.type==='mfClear41'){if(vaultRole(sender)!=='admin'||!vaultState.unlocked){reply({ok:false,code:'VAULT_LOCKED'});return}const epoch=msg.epoch;if(epoch!==vaultState.epoch){reply({ok:false,code:'VAULT_SESSION_CHANGED'});return}(async()=>{await stopSync();await locked(()=>withVault(state=>vault.remove([CACHE,'mfLiveSnapshot4',STATE],{epoch:state.epoch}),epoch));reply({ok:true})})().catch(error=>reply({ok:false,code:error?.code||'VAULT_ERROR'}));return true}
 if(msg?.type==='mfAssignmentObserved42'){if(vaultRole(sender)!=='moodle'||!vaultState.unlocked){reply({ok:false});return}observe(msg,sender).then(()=>reply({ok:true}),()=>reply({ok:false}));return true}
 const j=job;if(!j||!activeJob(j)||msg?.id!==j.id||!sourceOK(j,sender))return;
 if(msg.type==='mfProgress42'){status('scanning',{finished:msg.finished,total:msg.total,message:msg.detailTotal!=null?`מחובר · בודק מטלות ${msg.detailDone}/${msg.detailTotal}`:`מחובר · סורק קורסים ${msg.finished}/${msg.total}`}).then(()=>reply({ok:true}),()=>reply({ok:false}));return true}
 if(msg.type==='mfResult42'){(async()=>{if(j.offscreen&&msg.phase!=='ready'){// Some institutions restrict cross-origin session cookies. Reuse an existing tab if one is open, never create it for sync.
   try{const prior=msg.phase;const ok=await dispatch(j,true);if(ok){await status('loading',{message:'משתמש בחיבור הקיים ל־Moodle…'});reply({ok:true});return}await finish(j,prior==='auth'?'auth':'error',{message:prior==='auth'?'נדרשת התחברות. הנתונים השמורים נשארו.':msg.message||'קריאה ברקע לא הצליחה. פתח את Moodle הרשמי ונסה שוב.'})}catch{await finish(j,'error',{message:'הסנכרון לא הצליח. הנתונים השמורים נשארו.'})}
  }else if(msg.phase==='ready'){const snapshot=await commit({...msg,startedAt:j.started},j);await finish(j,'ready',{at:msg.at,failed:msg.failed,finished:msg.finished,total:msg.total,message:snapshot.partial?'סנכרון חלקי':'סנכרון הושלם'})}else await finish(j,msg.phase==='auth'?'auth':'error',{message:msg.message||'הסנכרון לא הצליח. הנתונים השמורים נשארו.'});reply({ok:true})})().catch(async()=>{if(activeJob(j)){try{await finish(j,'error',{message:'שגיאה בסנכרון. הנתונים השמורים נשארו.'})}catch{}}reply({ok:false})});return true}
});
chrome.tabs.onUpdated.addListener((id,change,tab)=>{if(change.status==='complete'&&!job&&tab.url?.startsWith(ORIGIN+'/my/'))get(STATE).then(s=>start(s?.phase==='auth',false)).catch(()=>{})});
