(() => {
'use strict';
if(globalThis.MFStudy46)return;
const KEY='mfStudy46', ORIGIN='https://moodle.colman.ac.il', modes=['light','dark','system'];
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
const str=(x,n=250)=>typeof x==='string'?x.trim().slice(0,n):'';
const id=x=>/^\d{1,15}$/.test(String(x??''))?String(x):null;
const ak=x=>id(x)||'local', arr=x=>Array.isArray(x)?x:[], hex=x=>/^#[0-9a-f]{6}$/i.test(x||'');
function link(href){try{const u=new URL(href,ORIGIN);if(u.origin!==ORIGIN||u.username||u.password)return null;if(/^\/(?:mod\/[a-z0-9_]+\/(?:view|launch)\.php|course\/view\.php)$/i.test(u.pathname)&&id(u.searchParams.get('id')))return ORIGIN+u.pathname+'?id='+u.searchParams.get('id');if(u.pathname.startsWith('/pluginfile.php/')&&!u.search&&!u.hash&&u.pathname.length<1000)return ORIGIN+u.pathname}catch{}return null}
function external(href){try{const u=new URL(href);return u.protocol==='https:'&&!u.username&&!u.password&&u.href.length<=1500?u.href:null}catch{return null}}
const dayKey=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
function dayValid(x){if(!/^\d{4}-\d{2}-\d{2}$/.test(x||''))return false;const d=new Date(x+'T12:00:00');return Number.isFinite(+d)&&dayKey(d)===x}
const timeValid=x=>/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(x||'');
function resource(x,cid){const href=link(x?.href),title=str(globalThis.MFFocus47?.decode(x?.title)??x?.title),course=id(cid??x?.cid);return href&&title&&course?{href,title,cid:course,type:str(x.type,40)||'resource',unit:str(x.unit,150)}:null}
function indexSections(sections,cid){const map=new Map();for(const sec of arr(sections)){for(const a of arr(sec.links)){const r=resource({...a,unit:sec.name},cid);if(r&&!map.has(r.href))map.set(r.href,r);if(map.size>=1500)return [...map.values()]}}return [...map.values()]}
function kind(x){if(x.type==='course')return 'קורס';if(['assign','workshop'].includes(x.type))return 'מטלה';if(x.type==='quiz')return 'בוחן';if(/zoom|bigbluebutton|panopto|teams|recording/i.test(x.type)||/הקלטות?|מפגש זום|\bzoom\b/i.test(x.title))return 'מפגש / הקלטה';if(/^(resource|folder)$/.test(x.type))return 'מצגת / קובץ';if(x.type==='forum')return 'דיון';if(/^(page|book|lesson|h5pactivity)$/.test(x.type))return 'חומר לימוד';return 'קישור'}
function resources(courses){const out=new Map();for(const c of arr(courses)){for(const r of arr(c.info?.resources)){const v=resource(r,c.id);if(v)out.set(v.href,{...v,course:c.title,stale:!!c.stale||!!c.info?.resourceStale})}for(const a of arr(c.info?.assignments)){const v=resource({...a,type:'assign'},c.id);if(v&&!out.has(v.href))out.set(v.href,{...v,course:c.title,stale:!!c.stale||!!a.stale})}}return [...out.values()]}
function normalizeLesson(x){const title=str(x?.title),key=str(x?.id,100);if(!title||!key||!/^[a-zA-Z0-9_-]+$/.test(key)||!timeValid(x.time))return null;const weekly=x.repeat==='weekly',weekday=Number(x.weekday);if(weekly?(!Number.isInteger(weekday)||weekday<0||weekday>6):!dayValid(x.date))return null;return {id:key,title,cid:id(x.cid),repeat:weekly?'weekly':'once',weekday:weekly?weekday:null,date:weekly?'':x.date,time:x.time,end:timeValid(x.end)&&x.end>x.time?x.end:'',room:str(x.room,120),href:external(x.href)||''}}
const emptyMidanet=()=>({lessons:[],startDate:'',endDate:'',importedAt:0,label:''});
function midanetText(value,max,required=false){
 if(value==null)value='';
 if(typeof value!=='string'||value.length>max)throw Error('פרטי הייבוא ארוכים מדי או אינם תקינים.');
 const text=value.trim().replace(/\s+/g,' ');
 if(required&&!text)throw Error('חסר פרט נדרש בשיעור המיובא.');
 return text;
}
function validateMidanet(x){
 if(!x||typeof x!=='object'||Array.isArray(x)||!Array.isArray(x.lessons)||!x.lessons.length||x.lessons.length>500)throw Error('יש לייבא בין שיעור אחד ל־500 שיעורים.');
 if(typeof x.startDate!=='string'||typeof x.endDate!=='string'||!dayValid(x.startDate)||!dayValid(x.endDate)||x.startDate>x.endDate)throw Error('יש לבחור תאריכי התחלה וסיום תקינים לסמסטר.');
 if(Date.parse(x.endDate+'T00:00:00Z')-Date.parse(x.startDate+'T00:00:00Z')>732*86400000)throw Error('טווח מערכת השעות יכול להיות עד שנתיים.');
 if(!Number.isSafeInteger(x.importedAt)||x.importedAt<=0||x.importedAt>8640000000000000)throw Error('זמן הייבוא אינו תקין.');
 const lessons=[],seen=new Set(),ids=new Map();
 for(const raw of x.lessons){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('שיעור מיובא אינו תקין.');
  const key=midanetText(raw.id,100,true),title=midanetText(raw.title,250,true);
  if(!/^[a-zA-Z0-9_-]+$/.test(key)||!Number.isInteger(raw.weekday)||raw.weekday<0||raw.weekday>6||typeof raw.time!=='string'||typeof raw.end!=='string'||!timeValid(raw.time)||!timeValid(raw.end)||raw.end<=raw.time)throw Error('יום או שעות השיעור אינם תקינים.');
  const l={id:key,title,courseCode:midanetText(raw.courseCode,80),semester:midanetText(raw.semester,80),weekday:raw.weekday,time:raw.time,end:raw.end,room:midanetText(raw.room,120),lecturer:midanetText(raw.lecturer,160),campus:midanetText(raw.campus,120),cid:null};
  const fields=[l.title,l.courseCode,l.semester,l.weekday,l.time,l.end,l.room,l.lecturer,l.campus];
  if(Object.prototype.hasOwnProperty.call(raw,'date')){
   if(typeof raw.date!=='string'||!dayValid(raw.date)||new Date(raw.date+'T12:00:00').getDay()!==raw.weekday)throw Error('תאריך השיעור אינו תקין או אינו תואם ליום בשבוע.');
   l.date=raw.date;fields.push(l.date);
  }
  const identity=JSON.stringify(fields);
  if(ids.has(key)&&ids.get(key)!==identity)throw Error('מזהה שיעור כפול עם פרטים שונים.');
  ids.set(key,identity);
  if(!seen.has(identity)){seen.add(identity);lessons.push(l)}
 }
 return {lessons,startDate:x.startDate,endDate:x.endDate,importedAt:x.importedAt,label:midanetText(x.label,120)};
}
// Persisted and restored imports fail closed as a whole; the import action below reports validation errors.
function normalizeMidanet(x){try{return validateMidanet(x)}catch{return emptyMidanet()}}
const emptyMidanetGrades=()=>({records:[],importedAt:0,label:''});
function validateMidanetGrades(x){
 if(!x||typeof x!=='object'||Array.isArray(x)||!Array.isArray(x.records)||!x.records.length||x.records.length>500)throw Error('יש לייבא בין רשומה אחת ל־500 רשומות ציונים.');
 if(!Number.isSafeInteger(x.importedAt)||x.importedAt<=0||x.importedAt>8640000000000000)throw Error('זמן ייבוא הציונים אינו תקין.');
 const records=[],seen=new Set(),ids=new Map();
 for(const raw of x.records){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('רשומת ציון אינה תקינה.');
  const key=midanetText(raw.id,100,true);
  if(!/^[a-zA-Z0-9_-]+$/.test(key))throw Error('מזהה רשומת הציון אינו תקין.');
  let credits=null;
  if(raw.credits!=null&&raw.credits!==''){
   if(typeof raw.credits!=='string'||!/^(?:0|[1-9]\d{0,2})(?:\.\d{1,3})?$/.test(raw.credits))throw Error('נקודות הזכות אינן מספר תקין.');
   credits=String(Number(raw.credits));
  }
  const r={id:key,title:midanetText(raw.title,250,true),courseCode:midanetText(raw.courseCode,64,true),semester:midanetText(raw.semester,60),year:midanetText(raw.year,40),grade:midanetText(raw.grade,80),credits,status:midanetText(raw.status,80),attempt:midanetText(raw.attempt,60),cid:null};
  const identity=JSON.stringify([r.title,r.courseCode,r.semester,r.year,r.grade,r.credits,r.status,r.attempt]);
  if(ids.has(key)&&ids.get(key)!==identity)throw Error('מזהה רשומת ציון כפול עם פרטים שונים.');
  ids.set(key,identity);
  if(!seen.has(identity)){seen.add(identity);records.push(r)}
 }
 return {records,importedAt:x.importedAt,label:midanetText(x.label,120)};
}
function normalizeMidanetGrades(x){try{return validateMidanetGrades(x)}catch{return emptyMidanetGrades()}}
function profile(x){x=obj(x);const notes={},done={},pins={};for(const [k,v] of Object.entries(obj(x.notes)).slice(0,1000))if(id(k)&&typeof v==='string')notes[k]=v.slice(0,12000);for(const [k,v] of Object.entries(obj(x.done)).slice(0,15000)){const href=link(k);if(href&&v===true)done[href]=true}for(const v of Object.values(obj(x.pins)).slice(0,3000)){const r=resource(v,v?.cid);if(r)pins[r.href]=r}const lessons=arr(x.lessons).slice(0,1000).map(normalizeLesson).filter(Boolean);return {notes,done,pins,lessons:[...new Map(lessons.map(l=>[l.id,l])).values()],midanet:normalizeMidanet(x.midanet),midanetGrades:normalizeMidanetGrades(x.midanetGrades)}}
function normalize(x){x=obj(x);const profiles={};for(const [k,v] of Object.entries(obj(x.profiles)).slice(0,30))if(k==='local'||id(k)){profiles[k]=profile(v);if(k==='local'){profiles[k].midanet=emptyMidanet();profiles[k].midanetGrades=emptyMidanetGrades()}}return {mode:modes.includes(x.mode)?x.mode:'light',notify:x.notify===true,profiles}}
const forAccount=(x,a)=>profile(normalize(x).profiles[ak(a)]);
let queue=Promise.resolve();
function change(fn){
 const t=queue.catch(()=>{}).then(async()=>{
  const transform=values=>{const s=normalize(values[KEY]);fn(s);return {[KEY]:normalize(s)}};
  if(globalThis.MFVaultClient&&!globalThis.MF_DEMO){const result=await globalThis.MFVaultClient.update([KEY],transform);return result[KEY]}
  const platform=globalThis.MFPlatform;
  if(!platform?.storage?.local)throw Error('Secure storage is unavailable');
  const result=transform(await platform.storage.local.get(KEY));
  await platform.storage.local.set(result);return result[KEY];
 });queue=t;return t;
}
const changeProfile=(account,fn)=>change(s=>{const k=ak(account),p=profile(s.profiles[k]);fn(p);s.profiles[k]=p});
function setDone(account,href,value){href=link(href);if(!href)return Promise.reject(Error('Invalid link'));return changeProfile(account,p=>{if(value)p.done[href]=true;else delete p.done[href]})}
function pin(account,x,value){const r=resource(x,x.cid);if(!r)return Promise.reject(Error('Invalid link'));return changeProfile(account,p=>{if(value)p.pins[r.href]=r;else delete p.pins[r.href]})}
function note(account,cid,value){cid=id(cid);if(!cid)return Promise.reject(Error('Invalid course'));return changeProfile(account,p=>{const s=str(value,12000);if(s)p.notes[cid]=s;else delete p.notes[cid]})}
function lesson(account,x){const l=normalizeLesson(x);if(!l)return Promise.reject(Error('Invalid lesson'));return changeProfile(account,p=>{p.lessons=p.lessons.filter(y=>y.id!==l.id);p.lessons.push(l)})}
const removeLesson=(account,id)=>changeProfile(account,p=>{p.lessons=p.lessons.filter(y=>y.id!==id)});
async function importMidanet(account,data){
 account=id(account);if(!account)throw Error('יש לסנכרן חשבון Moodle לפני הייבוא.');
 const batch=validateMidanet({...obj(data),importedAt:Date.now()});
 return change(s=>{if(!s.profiles[account]&&Object.keys(s.profiles).length>=30)throw Error('לא ניתן להוסיף חשבון נוסף לאחסון המקומי.');const p=profile(s.profiles[account]);p.midanet=batch;s.profiles[account]=p});
}
async function clearMidanet(account){account=id(account);if(!account)throw Error('יש לבחור חשבון Moodle תקין.');return changeProfile(account,p=>{p.midanet=emptyMidanet()})}
async function importMidanetGrades(account,data){
 account=id(account);if(!account)throw Error('יש לסנכרן חשבון Moodle לפני ייבוא ציונים.');
 const batch=validateMidanetGrades({...obj(data),importedAt:Date.now()});
 return change(s=>{if(!s.profiles[account]&&Object.keys(s.profiles).length>=30)throw Error('לא ניתן להוסיף חשבון נוסף לאחסון המקומי.');const p=profile(s.profiles[account]);p.midanetGrades=batch;s.profiles[account]=p});
}
async function clearMidanetGrades(account){account=id(account);if(!account)throw Error('יש לבחור חשבון Moodle תקין.');return changeProfile(account,p=>{p.midanetGrades=emptyMidanetGrades()})}
const dark=(mode,system=false)=>mode==='dark'||mode==='system'&&system;
function progress(items,p,cid){const eligible=items.filter(r=>r.cid===String(cid)&&!['assign','quiz','forum','workshop','course'].includes(r.type));const total=eligible.length,done=eligible.filter(r=>p.done[r.href]).length;return {done,total,percent:total?Math.round(100*done/total):null}}
const meeting=e=>/zoom|bigbluebutton|teams|meeting|webex/i.test(e.type||'')||/מפגש זום|מפגש מקוון|\bzoom\b/i.test(e.title||'');
function scheduleFor(p,events,date){const key=dayKey(date),out=[];for(const l of p.lessons)if(l.repeat==='weekly'?l.weekday===date.getDay():l.date===key)out.push({...l,source:'personal',day:key});const imported=normalizeMidanet(p.midanet);if(key>=imported.startDate&&key<=imported.endDate)for(const l of imported.lessons)if(l.date?l.date===key:l.weekday===date.getDay())out.push({...l,source:'midanet',day:key,repeat:l.date?'once':'weekly',href:'',importedAt:imported.importedAt});const seen=new Set();for(const e of arr(events)){if(!e.date||!meeting(e))continue;const dt=new Date(e.date);if(!Number.isFinite(+dt)||dayKey(dt)!==key)continue;const href=link(e.href),title=str(e.title);if(!href||!title)continue;const k=href+'|'+dt.toISOString();if(seen.has(k))continue;seen.add(k);const m=(str(e.title,500)+' '+str(e.raw,700)).match(/\b((?:[01]?\d|2[0-3]):[0-5]\d)\b/);out.push({id:k,title,cid:id(e.cid),href,source:'moodle',time:m?m[1].padStart(5,'0'):'',end:'',room:'',day:key})}return out.sort((a,b)=>(a.time||'99:99').localeCompare(b.time||'99:99'))}
function assignmentEvents(cache,marks){const map=new Map();for(const c of arr(cache?.courses))for(const a of arr(c.info?.assignments)){const href=link(a.href);if(!href||!href.includes('/mod/assign/view.php?'))continue;const local=Object.values(obj(marks)).some(m=>m&&String(m.account||'')===String(cache?.account||'')&&link(m.href)===href);map.set(href,{href,date:a.date?Date.parse(a.date):NaN,done:!!a.done||local,known:a.statusKnown===true,stale:!!a.stale||!!c.stale})}return [...map.values()]}
const urgent=(items,now=Date.now())=>items.filter(a=>a.known&&!a.done&&Number.isFinite(a.date)&&a.date>=now&&a.date<=now+48*3600000);
function notices(items,prev,now=Date.now()){const seen=new Set(arr(prev?.seen)),alerted=new Set(arr(prev?.alerted)),fresh=items.filter(x=>!x.stale&&!x.done&&!seen.has(x.href)),due=urgent(items,now).filter(x=>!x.stale&&!alerted.has(x.href+'|'+x.date));return {newCount:prev?fresh.length:0,dueCount:due.length,ledger:{seen:[...new Set([...seen,...items.filter(x=>!x.stale).map(x=>x.href)])].slice(-15000),alerted:[...new Set([...alerted,...due.map(x=>x.href+'|'+x.date)])].slice(-15000)}}}
const FORMAT='Moodle Focus personal backup';
function backup(s,account){return {format:FORMAT,version:1,created:new Date().toISOString(),account:ak(account),theme:s.mfTheme42||{},courseView:s.mfCourseView43||{},tasks:arr(s.mfPersonal4),marks:Object.values(obj(s.mfLocalMarks41)).filter(m=>ak(m?.account)===ak(account)),study:{mode:normalize(s[KEY]).mode,profile:forAccount(s[KEY],account)}}}
function restore(d,account,existing){if(!d||d.format!==FORMAT||d.version!==1||d.account!==ak(account))throw Error('Account mismatch');if(!Array.isArray(d.tasks)||!Array.isArray(d.marks)||!d.study||!d.theme||!d.courseView)throw Error('Invalid backup');const theme={background:hex(d.theme.background)?d.theme.background:'#F6F6FA',colors:{}};for(const [k,v] of Object.entries(obj(d.theme.colors)).slice(0,1000))if(id(k)&&hex(v))theme.colors[k]=v;const cv=obj(d.courseView),unique=a=>[...new Set(arr(a).map(id).filter(Boolean))].slice(0,1000);const courseView={order:unique(cv.order),hidden:unique(cv.hidden),details:cv.details!==false,size:['small','medium','large'].includes(cv.size)?cv.size:'medium'};const tasks=d.tasks.slice(0,5000).filter(t=>str(t?.id,100)&&str(t?.title,200)).map(t=>({id:str(t.id,100),title:str(t.title,200),date:dayValid(t.date)?t.date:'',done:t.done===true}));const marks={...obj(existing.mfLocalMarks41)};for(const k of Object.keys(marks))if(ak(marks[k]?.account)===ak(account))delete marks[k];for(const m of d.marks.slice(0,10000)){const href=link(m?.href);if(!href||!href.includes('/mod/assign/view.php?'))continue;const accountValue=id(account),key=(accountValue||'local')+'|'+href+'|personal';marks[key]={href,title:str(m.title),course:str(m.course),date:typeof m.date==='string'&&Number.isFinite(Date.parse(m.date))?new Date(m.date).toISOString():null,account:accountValue,at:Number.isFinite(m.at)?m.at:Date.now()}}const study=normalize(existing[KEY]);study.mode=modes.includes(d.study.mode)?d.study.mode:study.mode;study.profiles[ak(account)]=profile(d.study.profile);return {mfTheme42:theme,mfCourseView43:courseView,mfPersonal4:tasks,mfLocalMarks41:marks,[KEY]:normalize(study)}}
globalThis.MFStudy46={KEY,link,resource,indexSections,kind,resources,normalize,forAccount,change,changeProfile,setDone,pin,note,lesson,removeLesson,importMidanet,clearMidanet,normalizeMidanet,importMidanetGrades,clearMidanetGrades,normalizeMidanetGrades,dark,progress,dayKey,dayValid,timeValid,scheduleFor,assignmentEvents,urgent,notices,backup,restore,normalizeLesson};
})();
