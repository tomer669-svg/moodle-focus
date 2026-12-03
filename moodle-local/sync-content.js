// An existing official tab may serve as the same-origin reader while unlocked.
(() => {
'use strict';
const vault=globalThis.MFVaultClient;
let active=null,unlocked=false,epoch=null,generation=0,last='',timer=null;
const loadedAt=Date.now();
function trustedWorker(sender){return sender?.id===chrome.runtime.id&&!sender.tab&&(!sender.url||sender.url===chrome.runtime.getURL('background.js'))}
function cancel(){const old=active;active=null;old?.controller.abort();clearTimeout(timer);last=''}
const live=j=>active===j&&unlocked&&j.generation===generation&&!j.controller.signal.aborted;
vault?.subscribeStatus(value=>{if(unlocked===value.unlocked&&epoch===value.epoch)return;unlocked=value.unlocked===true;epoch=value.epoch;generation++;cancel();if(unlocked)readAssignment()});
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
 if(!trustedWorker(sender))return;
 if(message?.type==='mfCancel42'){if(!message.id||active?.id===message.id)cancel();reply({ok:true});return}
 if(message?.type==='mfPing42'){reply({ok:unlocked,loadedAt});return}
 if(message?.type!=='mfCollect42')return;
 if(!unlocked||active||message.epoch!==epoch){reply({accepted:false});return}
 const j={id:message.id,controller:new AbortController(),generation};active=j;
 const notify=data=>live(j)?chrome.runtime.sendMessage({type:'mfProgress42',id:j.id,...data}).catch(()=>{}):Promise.resolve();
 (async()=>{
  let doc=null;
  if(/^\/my\/?$/.test(location.pathname)){
   for(let i=0;i<12&&live(j)&&!dashboard42(document).length;i++)await new Promise(resolve=>setTimeout(resolve,250));
   doc=document;
  }
  if(!live(j))return null;
  return collect42({doc,previous:message.previous,notify,signal:j.controller.signal});
 })().then(result=>{if(result&&live(j))return chrome.runtime.sendMessage({type:'mfResult42',id:j.id,...result}).catch(()=>{})})
 .catch(()=>{}).finally(()=>{if(active===j)active=null});
 reply({accepted:true});
});
function readAssignment(){
 if(!unlocked||location.pathname!=='/mod/assign/view.php')return;
 const assignment=assignmentDetail(document,location.href,txt(document.querySelector('#page-header h1,.page-header-headings h1,h1')));
 const account=accountKey(document),cid=courseIdFromPage(document);
 if(!assignment||!account||(!assignment.statusKnown&&!assignment.date))return;
 const signature=JSON.stringify([assignment.href,assignment.status,assignment.date,assignment.modified]);
 if(signature===last)return;last=signature;
 void chrome.runtime.sendMessage({type:'mfAssignmentObserved42',epoch,account,cid,assignment:plain42(assignment)}).catch(()=>{});
}
if(location.pathname==='/mod/assign/view.php'){
 const debounce=()=>{clearTimeout(timer);if(unlocked)timer=setTimeout(readAssignment,450)};
 new MutationObserver(debounce).observe(document.body,{childList:true,subtree:true,characterData:true});
 setTimeout(readAssignment,1500);
}
})();
