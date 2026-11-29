'use strict';
// Check only a fixed public manifest. No remote code, Moodle data, or credentials.
(() => {
  const KEY='mfGitHubUpdate44';
  const REMOTE='https://raw.githubusercontent.com/tomer669-svg/moodle-focus/beta-4.6/moodle-local/manifest.json';
  const PROJECT='https://github.com/tomer669-svg/moodle-focus/tree/beta-4.6';
  const ALARM='mfGitHubUpdate44';
  const INTERVAL=6*60*60*1000;
  const parts=v=>typeof v==='string'&&/^\d{1,5}(\.\d{1,5}){0,3}$/.test(v)?v.split('.').map(Number):null;
  const compare=(a,b)=>{a=parts(a);b=parts(b);if(!a||!b)return null;for(let i=0;i<4;i++){const d=(a[i]||0)-(b[i]||0);if(d)return Math.sign(d)}return 0};
  const label=v=>v.startsWith('0.')?v.slice(2):v;
  let inFlight;
  async function check(force=false){
    if(inFlight)return inFlight;
    inFlight=(async()=>{
      const old=(await chrome.storage.local.get(KEY))[KEY]||{};
      if(!force&&Date.now()-(old.checkedAt||0)<INTERVAL)return old;
      const installed=chrome.runtime.getManifest().version;
      try{
        const response=await fetch(REMOTE,{credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});
        if(!response.ok)throw Error('http');
        const m=await response.json();
        if(m.name!=='Moodle Focus – Colman'||m.manifest_version!==3||compare(m.version,installed)===null)throw Error('manifest');
        const result={checkedAt:Date.now(),successfulAt:Date.now(),version:m.version,phase:'ready'};
        await chrome.storage.local.set({[KEY]:result});return result;
      }catch{
        const result={...old,checkedAt:Date.now(),phase:'unavailable'};
        await chrome.storage.local.set({[KEY]:result});return result;
      }
    })().finally(()=>{inFlight=null});return inFlight;
  }
  function setupWorker(){
    const setup=async()=>{try{if(!await chrome.alarms.get(ALARM))await chrome.alarms.create(ALARM,{periodInMinutes:360})}catch{}};
    chrome.runtime.onInstalled.addListener(()=>{setup();check(true).catch(()=>{})});
    chrome.runtime.onStartup.addListener(()=>{setup();check().catch(()=>{})});
    chrome.alarms.onAlarm.addListener(a=>{if(a.name===ALARM)check(true).catch(()=>{})});
    chrome.runtime.onMessage.addListener((msg,sender,reply)=>{if(sender.id!==chrome.runtime.id||sender.url!==chrome.runtime.getURL('popup.html')||msg?.type!=='mfCheckGitHub44')return;check(msg.force===true).then(reply,()=>reply({phase:'unavailable'}));return true});
    setup();
  }
  function setupPopup(){
    const banner=document.getElementById('mfUpdateBanner'), trigger=document.getElementById('mfUpdateCheck');
    const installed=chrome.runtime.getManifest().version;
    const draw=(s,explicit=false)=>{
      const available=compare(s?.version,installed)===1;
      banner.hidden=!available&&!explicit;
      if(banner.hidden)return;
      banner.replaceChildren();
      const message=document.createElement('span');
      message.textContent=available?'גרסה '+label(s.version)+' זמינה!'+(s.phase==='unavailable'?' (לפי בדיקה קודמת)':''):s?.phase==='ready'?'התוסף מעודכן':'לא ניתן לבדוק עדכונים כעת';
      banner.append(message);
      if(available){const link=document.createElement('button');link.className='button primary';link.textContent='הורדה והוראות עדכון';link.onclick=()=>chrome.tabs.create({url:PROJECT+'#update'});banner.append(link)}
    };
    chrome.storage.local.get(KEY).then(x=>draw(x[KEY])).catch(()=>{});
    chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&changes[KEY])draw(changes[KEY].newValue)});
    chrome.runtime.sendMessage({type:'mfCheckGitHub44',force:false}).catch(()=>{});
    trigger.onclick=async()=>{trigger.disabled=true;try{draw(await chrome.runtime.sendMessage({type:'mfCheckGitHub44',force:true}),true)}catch{draw(null,true)}finally{trigger.disabled=false}};
  }
  globalThis.MFGitHubUpdate={compare,check,setupWorker,setupPopup};
})();
