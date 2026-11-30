(() => {
'use strict';
if(globalThis.MFFocus47)return;
const MODE='mfFocusEnabled47', LEGACY='mfPreferencesV3';
const named={amp:'&',quot:'"',apos:"'",nbsp:' ',lt:'<',gt:'>',ndash:'–',mdash:'—',lsquo:'‘',rsquo:'’',ldquo:'“',rdquo:'”',hellip:'…',laquo:'«',raquo:'»',lrm:'\u200e',rlm:'\u200f'};
function decode(input){
 if(typeof input!=='string')return '';
 let value=input;
 for(let i=0;i<3;i++){
  const next=value.replace(/&(#(?:[0-9]{1,8}|x[0-9a-f]{1,6})|[a-z][a-z0-9]{1,15});/gi,(match,token)=>{
   const t=token.toLowerCase();
   if(t[0]!=='#')return Object.prototype.hasOwnProperty.call(named,t)?named[t]:match;
   const n=t[1]==='x'?parseInt(t.slice(2),16):Number(t.slice(1));
   if(!Number.isInteger(n)||n<32||n>0x10ffff||n>=0xd800&&n<=0xdfff||n>=0x7f&&n<=0x9f)return match;
   return String.fromCodePoint(n);
  });
  if(next===value)break;value=next;
 }
 return value;
}
const clean=input=>decode(input).replace(/\s+/g,' ').trim();
function courseTitle(input){
 const title=clean(input), compare=s=>s.normalize('NFKC').replace(/[\u200e\u200f]/g,'').replace(/[‘’׳]/g,"'").replace(/[“”״]/g,'"').replace(/\s+/g,' ').trim().toLocaleLowerCase();
 for(const m of title.matchAll(/\s+20\d{2}\s+(?:(?:שנתי|סמסטר\s*[אבג]|[אבג])(?:['׳])?\s+)?/g)){
  const left=title.slice(0,m.index).trim(),right=title.slice(m.index+m[0].length).trim();
  if(left.length>=4&&compare(left)===compare(right))return left;
 }
 return title;
}
const shortTitle=input=>{const title=courseTitle(input);return title.replace(/^שם הקורס\s*[:–-]?\s*/,'').replace(/^20\d{2}\s*(?:שנתי|[אב](?=\s))?\s*/,'').trim()||title};
function enabled(values){return typeof values?.[MODE]==='boolean'?values[MODE]:values?.[LEGACY]?.enabled===true}
const setEnabled=value=>(globalThis.MFPlatform||chrome).storage.local.set({[MODE]:value===true});
function homePath(path){return /^\/my\/?$/.test(path)||path==='/my/courses.php'}
globalThis.MFFocus47={MODE,LEGACY,decode,clean,courseTitle,shortTitle,enabled,setEnabled,homePath};
})();