// A second, same-origin reader may reuse an already-open official page. Never creates a tab.
(()=>{'use strict';let active=null;const loadedAt=Date.now();
 chrome.runtime.onMessage.addListener((msg,sender,reply)=>{if(sender.id!==chrome.runtime.id)return;
  if(msg.type==='mfPing42'){reply({ok:true,loadedAt});return}
  if(msg.type!=='mfCollect42'||active){reply({accepted:false});return}
  const j={id:msg.id};active=j;
  const notify=data=>chrome.runtime.sendMessage({type:'mfProgress42',id:j.id,...data}).catch(()=>{});
  (async()=>{let doc=null;if(/^\/my\/?$/.test(location.pathname)){for(let i=0;i<12&&!dashboard42(document).length;i++)await new Promise(r=>setTimeout(r,250));doc=document}return collect42({doc,previous:msg.previous,notify})})().then(result=>chrome.runtime.sendMessage({type:'mfResult42',id:j.id,...result}).catch(()=>{})).finally(()=>{if(active===j)active=null});reply({accepted:true});
 });
 // Observe official assignment metadata when the student opens/submits it.
 if(location.pathname==='/mod/assign/view.php'){
  let last='',timer;const read=()=>{const a=assignmentDetail(document,location.href,txt(document.querySelector('#page-header h1,.page-header-headings h1,h1')));const account=accountKey(document),cid=courseIdFromPage(document);if(!a||!account||(!a.statusKnown&&!a.date))return;const sig=JSON.stringify([a.href,a.status,a.date,a.modified]);if(sig===last)return;last=sig;chrome.runtime.sendMessage({type:'mfAssignmentObserved42',account,cid,assignment:plain42(a)}).catch(()=>{})};const debounce=()=>{clearTimeout(timer);timer=setTimeout(read,450)};new MutationObserver(debounce).observe(document.body,{childList:true,subtree:true,characterData:true});read();setTimeout(read,1500);
 }
})();
