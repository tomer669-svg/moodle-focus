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
// Moodle exposes the signed-in user as M.cfg.userId. Keep this reader shared
// by fetched HTML and live pages; unrelated user links are not account proof.
function accountId(value){
 if(typeof value==='number'&&!Number.isSafeInteger(value))return null;
 if(!['string','number'].includes(typeof value))return null;
 const text=String(value).trim();
 if(!/^\d{1,15}$/.test(text))return null;
 return text.replace(/^0+/,'')||null;
}
function configAccountValues(source){
 if(typeof source!=='string'||!source.includes('M'))return [];
 // Tokenize without executing page code. Quoted strings/comments remain
 // opaque, and only explicit M.cfg assignments contribute current-user IDs.
 const tokens=(source.match(/"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|`(?:\\[\s\S]|[^`\\])*`|\/\*[\s\S]*?\*\/|\/\/[^\r\n]*|[A-Za-z_$][\w$]*|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|[^\s]/g)||[])
  .filter(token=>!token.startsWith('//')&&!token.startsWith('/*'));
 const key=token=>/^(?:userId|userid|"userId"|"userid"|'userId'|'userid')$/.test(token||'');
 const literal=part=>part.length===1&&/^(?:\d+|"\d+"|'\d+')$/.test(part[0])?accountId(part[0].replace(/^['"]|['"]$/g,'')):null;
 const values=[],closing={'{':'}','[':']','(':')'};
 for(let i=0;i<tokens.length;i++){
  if(tokens[i]!=='M'||tokens[i+1]!=='.'||tokens[i+2]!=='cfg'||i>0&&![';','{','}'].includes(tokens[i-1]))continue;
  if(tokens[i+3]==='='&&tokens[i+4]==='{'){
   const stack=[];let from=i+5,end=-1;
   for(let j=from;j<tokens.length;j++){
    const token=tokens[j];
    if(!stack.length&&(token===','||token==='}')){
     const part=tokens.slice(from,j);
     if(key(part[0]))values.push(part[1]===':'?literal(part.slice(2)):null);
     from=j+1;if(token==='}'){end=j;break}
    }else if(closing[token])stack.push(closing[token]);
    else if(['}',']',')'].includes(token)&&stack.pop()!==token){values.push(null);break}
   }
   if(end<0)values.push(null);else i=end;
   continue;
  }
  let at=i+3;
  if(tokens[at]==='.'&&key(tokens[at+1]))at+=2;
  else if(tokens[at]==='['&&/^(?:"userId"|"userid"|'userId'|'userid')$/.test(tokens[at+1]||'')&&tokens[at+2]===']')at+=3;
  else continue;
  if(tokens[at]!=='=')continue;
  let end=at+1;while(end<tokens.length&&![';','}'].includes(tokens[end]))end++;
  values.push(literal(tokens.slice(at+1,end)));i=end-1;
 }
 return values;
}
function accountKey(doc){
 if(!doc?.querySelectorAll)return null;
 const candidates=new Set();let invalid=false;
 const add=value=>{const id=accountId(value);if(id)candidates.add(id);else invalid=true};
 const attributes=node=>{for(const name of ['data-userid','data-user-id']){const value=node?.getAttribute?.(name);if(value!=null&&value!=='')add(value)}};
 attributes(doc.body);
 for(const script of doc.querySelectorAll('script'))for(const value of configAccountValues(script.textContent||''))add(value);
 for(const root of doc.querySelectorAll('#user-menu-toggle,.usermenu,.user-menu,#user-action-menu')){
  attributes(root);
  for(const node of root.querySelectorAll('[data-userid],[data-user-id]'))attributes(node);
  for(const node of [root,...root.querySelectorAll('a[href]')]){
   const href=node.getAttribute?.('href');if(!href)continue;
   try{
    const url=new URL(href,'https://moodle.colman.ac.il/my/');
    if(url.origin!=='https://moodle.colman.ac.il'||url.username||url.password||url.pathname!=='/user/profile.php')continue;
    const ids=url.searchParams.getAll('id');if(!ids.length)continue;
    if(ids.length!==1){invalid=true;continue}add(ids[0]);
   }catch{}
  }
 }
 return !invalid&&candidates.size===1?[...candidates][0]:null;
}
globalThis.MFFocus47={MODE,LEGACY,decode,clean,courseTitle,shortTitle,enabled,setEnabled,homePath,accountId,accountKey};
})();
