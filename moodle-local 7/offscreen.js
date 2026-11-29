'use strict';
let active42=null;
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
 if(sender.id!==chrome.runtime.id||msg?.target!=='offscreen42')return;
 if(msg.type==='cancel'){active42?.controller.abort();reply({ok:true});return}
 if(msg.type!=='collect'||active42){reply({accepted:false});return}
 const j={id:msg.id,controller:new AbortController()};active42=j;
 const notify=data=>chrome.runtime.sendMessage({type:'mfProgress42',id:j.id,...data}).catch(()=>{});
 collect42({previous:msg.previous,signal:j.controller.signal,notify}).then(result=>chrome.runtime.sendMessage({type:'mfResult42',id:j.id,...result}).catch(()=>{})).finally(()=>{if(active42===j)active42=null});reply({accepted:true});
});
