'use strict';
const $=id=>document.getElementById(id), main=$('main'), nav=$('nav'), syncButton=$('sync');
const CV=globalThis.MFCourseView, STUDY=globalThis.MFStudy46, UI=globalThis.MFStudyUI46, DEMO=globalThis.MF_DEMO===true;let demoHref='';
const state={study46:STUDY.normalize(null),courseView:CV.defaults(),editCourses:false,tab:'home',courses:[],events:[],personal:[],marks:{},phase:'loading',scan:null,last:null,query:'',month:new Date(new Date().getFullYear(),new Date().getMonth(),1),selected:new Date(),account:null,theme:{background:'#F6F6FA',colors:{}}};
let viewGeneration=0,syncReadGeneration=0;
const canUseData=()=>DEMO||globalThis.MFVaultUI?.isUnlocked()===true;
const sessionToken=()=>DEMO?'demo':globalThis.MFVaultUI?.token()??null;
const sameSession=token=>DEMO?token==='demo':globalThis.MFVaultUI?.active(token)===true;
function assertSession(token){if(!sameSession(token))throw Object.assign(new Error('Vault session changed'),{code:token===null?'VAULT_LOCKED':'VAULT_SESSION_CHANGED'})}
function actionError(error){if(!canUseData())return;if(!DEMO&&globalThis.MFVaultUI?.handleError(error))return;status('לא ניתן להשלים את הפעולה. נסה שוב.','warn')}
function guarded(fn){return event=>{if(!canUseData())return;try{const result=fn(event);return result?.catch?result.catch(actionError):result}catch(error){actionError(error)}}}
function clearAcademic(){
 viewGeneration++;syncReadGeneration++;demoHref='';
 UI.clear?.();globalThis.MFMidanetUI?.hide?.();globalThis.MFMidanetGradesUI?.hide?.();
 Object.assign(state,{study46:STUDY.normalize(null),courseView:CV.defaults(),editCourses:false,tab:'home',courses:[],events:[],personal:[],marks:{},phase:'locked',scan:null,last:null,query:'',month:new Date(new Date().getFullYear(),new Date().getMonth(),1),selected:new Date(),account:null,theme:{background:'#F6F6FA',colors:{}}});
 theme42();UI.apply();
}
const nodes=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
function b(text,fn,cls='button'){const n=nodes('button',cls,text);n.type='button';n.onclick=guarded(fn);return n}
function validUrl(url){try{const u=new URL(url,HOME);return u.origin===ORIGIN?u.href:null}catch{return null}}
function openUrl(url=HOME){const safe=validUrl(url);if(!safe)return;if(DEMO){if(safe===HOME){go('courses');return}demoHref=safe;go('demo-resource');return}globalThis.MFPlatform.tabs.create({url:safe})}
function a(text,url,cls=''){const n=nodes('a',cls,text);const safe=validUrl(url);if(safe){n.href=DEMO?'#':safe;n.onclick=e=>{e.preventDefault();openUrl(safe)}}return n}
const validColor=v=>/^#[0-9a-f]{6}$/i.test(v||'');
function theme42(){const c=state.theme?.background;document.documentElement.style.setProperty('--mf-user-bg',validColor(c)?c:'#F6F6FA')}
function chosenColors(courses){const map=courseColors(courses);for(const c of courses){const col=state.theme?.colors?.[c.id];if(validColor(col))map.set(c.id,col)}return map}
async function readData(keys){const token=sessionToken();assertSession(token);const data=await globalThis.MFPlatform.storage.local.get(keys);assertSession(token);return data}
const get=async key=>(await readData(key))[key];
async function save(key,val){const token=sessionToken();assertSession(token);await globalThis.MFPlatform.storage.local.set({[key]:val});assertSession(token)}
async function changeStored(key,transform){
 const token=sessionToken();assertSession(token);let result;
 if(!DEMO)result=await globalThis.MFVaultClient.update([key],values=>({[key]:transform(values[key])}));
 else{const values=await readData(key);result={[key]:transform(values[key])};await globalThis.MFPlatform.storage.local.set(result)}
 assertSession(token);return result[key];
}
function status(message,kind=''){if(!canUseData())return;const n=$('status');n.textContent=(DEMO?'מצב הדגמה · נתונים פיקטיביים בלבד · ':'')+message;n.className=kind}
function stamp(d){return new Intl.DateTimeFormat('he-IL',{day:'numeric',month:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(d)}
function dateFmt(v){return new Intl.DateTimeFormat('he-IL',{day:'numeric',month:'numeric',year:'numeric'}).format(v)}
function sameDay(a,b){return a.getFullYear()===b.getFullYear()&&a.getMonth()===b.getMonth()&&a.getDate()===b.getDate()}
function dates(raw){return (raw||[]).map(e=>({...e,date:e.date?new Date(e.date):null})).filter(e=>!e.date||!isNaN(e.date))}

function normalize(c){return {id:String(c.id),title:MFFocus47.courseTitle(c.title),href:validUrl(c.href),official:c.official??null,info:c.info||null,stale:c.stale===true}}
function empty(text){return nodes('div','empty',text)}
function panel(title){const p=nodes('section','panel');p.append(nodes('h2','',title));return p}
const tabList=[['home','⌂','בית'],['tasks','✓','משימות'],['courses','▦','קורסים'],['midanet','◈','מידע־נט'],['calendar','▣','לוח שנה'],['data','▥','נתונים'],['tools','✦','למידה']];
function go(tab){if(!canUseData())return;if(tab!=='midanet')globalThis.MFMidanetGradesUI?.hide?.();state.tab=tab;state.query='';render();main.scrollTop=0}
function goToCalendar(date=new Date()){
 const key=typeof date==='string'?date:date&&typeof date.getTime==='function'&&Number.isFinite(date.getTime())?STUDY.dayKey(date):'';
 if(!STUDY.dayValid(key))return false;
 const selected=new Date(key+'T12:00:00');
 state.selected=selected;state.month=new Date(selected.getFullYear(),selected.getMonth(),1);go('calendar');return true;
}
function moveCalendarMonth(delta){
 const month=new Date(state.month.getFullYear(),state.month.getMonth()+delta,1);
 state.month=month;state.selected=new Date(month.getFullYear(),month.getMonth(),1);render();
}
function navRender(){nav.replaceChildren();for(const [id,icon,label] of tabList){const n=b('',()=>go(id),state.tab===id?'active':'');n.append(nodes('span','',icon),nodes('span','',label));n.setAttribute('aria-current',state.tab===id?'page':'false');nav.append(n)}}
function heading(title,subtitle){const wrap=nodes('div','topline'), group=nodes('div');group.append(nodes('h1','',title));if(subtitle)group.append(nodes('div','muted',subtitle));wrap.append(group);main.append(wrap);return wrap}
function progress(c){const t=c.info?.tracked;return c.official!==null?c.official:t?.total?Math.round(100*t.done/t.total):null}
function allEvents(){const map=new Map();function put(e){if(!e.href||!validUrl(e.href))return;const key=assignmentKey(e.href);if(!key&&!e.date)return;const k=key||e.href+'|'+e.date.toISOString();const old=map.get(k);if(old&&e.type==='assign'){const merged=combineAssignment(old,e);map.set(k,{...merged,course:e.course||old.course,cid:e.cid||old.cid,source:e.source||old.source})}else if(!old)map.set(k,e)}for(const e of state.events){const match=state.courses.find(c=>String(e.cid)===c.id||(!e.cid&&c.title.length>5&&(e.raw||'').includes(c.title)));put({...e,course:match?shortTitle(match.title):'',cid:match?.id||e.cid,source:'timeline',statusKnown:false,status:'unknown'})}for(const c of state.courses){for(const e of dates(c.info?.assignments))put({...e,course:shortTitle(c.title),cid:c.id,source:e.source||'assignment-index',status:e.status||(e.statusKnown?(e.done?'submitted':'pending'):'unknown')});for(const e of dates(c.info?.exams))put({...e,course:shortTitle(c.title),cid:c.id,source:'course',statusKnown:false})}return [...map.values()].map(e=>({...e,localDone:!!state.marks[markKey(e)]||Object.entries(state.marks).some(([k,m])=>m.account===state.account&&assignmentKey(m.href)&&assignmentKey(m.href)===assignmentKey(e.href))})).sort((x,y)=>(x.date?.getTime()??Infinity)-(y.date?.getTime()??Infinity))}
function markKey(e){return (state.account||'local')+'|'+(assignmentKey(e.href)||e.href)+'|personal'}
function pending(){return allEvents().filter(e=>e.type==='assign'&&e.statusKnown&&!e.done&&!e.localDone)}
async function markLocal(e){const key=markKey(e),account=state.account,at=Date.now();const marks=await changeStored('mfLocalMarks41',value=>{const marks={...(value||{})};if(e.localDone){for(const [k,m] of Object.entries(marks)){if(k===key||(m.account===account&&assignmentKey(m.href)===assignmentKey(e.href)))delete marks[k]}}else marks[key]={title:e.title,href:e.href,course:e.course||'',date:e.date?.toISOString()||null,account,at};return marks});if(state.account!==account)return;state.marks=marks;render()}
async function undoMark(key){const account=state.account,marks=await changeStored('mfLocalMarks41',value=>{const marks={...(value||{})};delete marks[key];return marks});if(state.account!==account)return;state.marks=marks;render()}
function upcoming(){return pending().filter(e=>e.date&&e.date>=today())}
function personalEvents(){return state.personal.filter(t=>t.date&&!t.done).map(t=>({title:t.title,date:new Date(t.date+'T23:59:00'),personal:true}))}
function eventRow(e){const row=nodes('div','event'),body=nodes('div','event-body');const statusText=e.personal?'משימה אישית':e.type==='assign'?(e.done?'הוגשה לפי Moodle':e.status==='draft'?'טיוטה · לא הוגשה':e.statusKnown?'לא הוגשה לפי Moodle':'סטטוס הגשה לא אומת'):e.exam?'מבחן מזוהה':'';body.append(e.personal?nodes('div','event-title',e.title):a(e.title,e.href,'event-title'),nodes('div','muted',[e.course,e.date?'יעד: '+dateFmt(e.date):e.type==='assign'?'אין מועד מזוהה':'',statusText,e.stale?'נתון שמור':''].filter(Boolean).join(' · ')));if(e.done&&e.modified)body.append(nodes('div','muted','עדכון אחרון במודל: '+stamp(new Date(e.modified))));row.append(body);const now=new Date();if(e.done)row.append(nodes('span','chip submitted','הוגשה'));else if(e.type==='assign'&&!e.statusKnown)row.append(nodes('span','chip','לא אומת'));else if(e.date&&sameDay(e.date,now))row.append(nodes('span','chip today','היום'));else if(e.date&&e.date<now)row.append(nodes('span','chip late','מועד עבר'));if(e.type==='assign'&&!e.done){const check=nodes('input','local-check');check.type='checkbox';check.checked=!!e.localDone;check.title='סימון אישי בלבד – לא מעדכן את Moodle';check.setAttribute('aria-label','סימון אישי כבוצע: '+e.title);check.onchange=guarded(()=>markLocal(e));row.append(check);if(e.localDone)row.append(nodes('span','chip','סומן אצלי'))}if(!e.personal)row.append(a('↗',e.href,'open'));return row}
function stat(icon,value,label){const n=nodes('div','stat');n.append(nodes('div','dot',icon),nodes('div','num',String(value)),nodes('div','label',label));return n}
function authNotice(){const p=nodes('div','notice');p.append(nodes('strong','',state.phase==='auth'?'נדרשת התחברות למודל':'לא ניתן לאמת את החיבור למודל'),nodes('p','',state.last?'מוצגים הנתונים השמורים מהעדכון האחרון. אפשר להמשיך להשתמש במשימות ובסימונים האישיים גם בלי להתחבר.':'יש לפתוח את האתר הרשמי ולהתחבר כרגיל. התוסף לא קורא ולא שומר סיסמאות.'),b('פתיחת Moodle הרשמי',()=>openUrl(),'button primary'));main.append(p)}
function renderHome(){heading('הלימודים שלי','כל מה שצריך ללימודים במקום אחד');const quick=nodes('div','quick');quick.append(b(DEMO?'▦ תצוגת קורס לדוגמה':'↗ פתיחת Moodle',()=>openUrl()),b('▦ כל הקורסים',()=>go('courses')),b('✓ המשימות שלי',()=>go('tasks')),b('🎨 צבעים אישיים',()=>go('colors')),b('⌕ חיפוש חומרים',()=>UI.open('search')));main.append(quick);UI.home();const all=allEvents().filter(e=>e.type==='assign'),events=upcoming(),old=pending().filter(e=>e.date&&e.date<today());const stats=nodes('div','stats');stats.append(stat('✓',all.length||'—','מטלות מזוהות'),stat('◷',events.length?new Intl.DateTimeFormat('he-IL',{day:'numeric',month:'numeric'}).format(events[0].date):'—','הגשה קרובה'),stat('▤',all.filter(x=>x.done).length,'הוגשו לפי Moodle'),stat('▦',state.courses.length||'—','קורסים מזוהים'));main.append(stats);const p=panel('הגשות קרובות');if(events.length)events.slice(0,4).forEach(e=>p.append(eventRow(e)));else p.append(empty('אין מועד עתידי מאומת למטלה פתוחה בסריקה האחרונה.'));if(old.length){p.append(nodes('h2','','מועדים שעברו · טרם הוגשו'));old.slice(-4).reverse().forEach(e=>p.append(eventRow(e)))}const recent=all.filter(x=>x.done).sort((x,y)=>new Date(y.modified||y.checkedAt||0)-new Date(x.modified||x.checkedAt||0));if(recent.length){p.append(nodes('h2','','מטלות שהוגשו'));recent.slice(0,3).forEach(e=>p.append(eventRow(e)))}const unknown=all.filter(x=>!x.statusKnown&&!x.localDone);if(unknown.length)p.append(nodes('p','muted',unknown.length+' מטלות נוספות זוהו אך סטטוס ההגשה טרם אומת.'));p.append(b('כל המטלות והמשימות ←',()=>go('tasks')));main.append(p)}
function renderCourses(){
 const h=heading('הקורסים שלי','');h.append(b('פתיחת Moodle',()=>openUrl()));const inp=nodes('input','search');inp.type='search';inp.placeholder='חיפוש לפי שם הקורס';inp.value=state.query;main.append(inp);const tools=nodes('div','mfv-mount'),grid=nodes('div','course-grid');main.append(tools,grid);const colors=chosenColors(state.courses);
 function draw(){const shown=CV.ordered(state.courses,state.courseView);h.querySelector('.muted')?.remove();let sub=nodes('div','muted',shown.length+' מתוך '+state.courses.length+' קורסים מזוהים');h.firstChild.append(sub);grid.replaceChildren();CV.apply(grid,state.courseView);tools.replaceChildren(CV.controls({courses:state.courses,prefs:state.courseView,editing:state.editCourses,onEdit:v=>{state.editCourses=v;draw()},onChange:async v=>{state.courseView=CV.normalize(v);draw();try{await save(CV.KEY,state.courseView)}catch{status('לא ניתן לשמור את הגדרות התצוגה','warn')}},title:shortTitle,color:c=>colors.get(c.id),background:state.theme.background,onBackground:v=>CV.saveColor(null,v),onColor:(id,v)=>CV.saveColor(id,v)}));for(const c of shown.filter(c=>c.title.toLowerCase().includes(state.query.toLowerCase()))){const box=nodes('article','course');box.style.setProperty('--course',colors.get(c.id)||'#6938d3');box.append(a(shortTitle(c.title),c.href));if(state.courseView.details||state.editCourses){const pin=UI.pinButton({cid:c.id,href:c.href,title:shortTitle(c.title),type:'course'});if(pin)box.append(pin)}if(state.editCourses)box.append(CV.colorPicker('צבע '+shortTitle(c.title),colors.get(c.id),v=>CV.saveColor(c.id,v)));if(!state.courseView.details){grid.append(box);continue}if(c.stale)box.append(nodes('div','muted','חלק מנתוני הקורס מסנכרון קודם'));const p=progress(c);if(p!==null){box.append(nodes('div','muted',p+'% · '+(c.official!==null?'השלמה לפי Moodle':'פעילויות במעקב')));const track=nodes('div','progress'),fill=nodes('span');fill.style.width=p+'%';track.append(fill);box.append(track)}else box.append(nodes('div','muted','אין נתוני השלמה מזוהים'));const ev=allEvents().filter(e=>e.cid===c.id&&!e.done&&!e.localDone&&e.date&&e.date>=today());const next=ev.find(e=>e.type==='assign'&&e.statusKnown)||ev.find(e=>e.exam);box.append(next?a(dateFmt(next.date)+' · '+next.title,next.href,'muted'):nodes('div','muted','לא זוהה מועד קרוב'));const personal=UI.personalProgress(c);if(personal)box.append(personal);const assignments=c.info?.assignments||[];if(assignments.length)box.append(nodes('div','muted',assignments.filter(x=>x.done).length+' הוגשו · '+assignments.length+' מטלות זוהו'));grid.append(box)}if(!grid.children.length)grid.append(empty(state.courses.length&&!shown.length?'כל הקורסים מוסתרים. אפשר להציג אותם שוב בעריכת קורסים וצבעים.':'אין קורסים להצגה.'))}
 inp.oninput=()=>{state.query=inp.value;draw()};draw();}
function renderTasks(){heading('משימות והגשות','מידע ממודל לצד הרשימה האישית שלך');const p=panel('המשימות שלי · מקומי בלבד');const form=nodes('form','task-form'),input=nodes('input'),date=nodes('input');input.type='text';input.placeholder='משימה חדשה...';input.required=true;input.maxLength=200;date.type='date';date.setAttribute('aria-label','תאריך יעד אופציונלי');const add=nodes('button','button primary','הוספה');add.type='submit';form.append(input,date,add);form.onsubmit=guarded(async e=>{e.preventDefault();const title=input.value.trim();if(!title)return;const task={id:crypto.randomUUID(),title,date:date.value,done:false};state.personal=await changeStored('mfPersonal4',value=>[...(Array.isArray(value)?value:[]),task]);render()});p.append(form);for(const t of state.personal){const row=nodes('div','personal-row'+(t.done?' done':'')),label=nodes('label'),check=nodes('input');check.type='checkbox';check.checked=t.done;check.onchange=guarded(async()=>{const done=check.checked;state.personal=await changeStored('mfPersonal4',value=>(Array.isArray(value)?value:[]).map(item=>item.id===t.id?{...item,done}:item));render()});label.append(check,nodes('span','',t.title+(t.date?' · '+dateFmt(new Date(t.date+'T12:00:00')):'')));row.append(label,b('×',async()=>{state.personal=await changeStored('mfPersonal4',value=>(Array.isArray(value)?value:[]).filter(x=>x.id!==t.id));render()},'icon-button'));p.append(row)}if(!state.personal.length)p.append(empty('עדיין אין משימות אישיות.'));main.append(p);const official=allEvents().filter(e=>e.type==='assign');for(const [label,list] of [['מטלות פתוחות · לא הוגשו',official.filter(e=>e.statusKnown&&!e.done&&!e.localDone)],['מטלות שהוגשו לפי Moodle',official.filter(e=>e.done)],['מטלות שזוהו · סטטוס לא אומת',official.filter(e=>!e.statusKnown&&!e.localDone)]]){const q=panel(label+' ('+list.length+')');if(list.length)list.forEach(e=>q.append(eventRow(e)));else q.append(empty('לא זוהו פריטים בקבוצה זו. בדוק גם במודל הרשמי.'));main.append(q)}const marks=Object.entries(state.marks).filter(([k,m])=>!state.account||m.account===state.account||!m.account);if(marks.length){const done=panel('סימונים אישיים שבוצעו');for(const [key,m] of marks){const row=nodes('div','event'),body=nodes('div','event-body');body.append(nodes('div','event-title',m.title),nodes('div','muted',[m.course,m.date?dateFmt(new Date(m.date)):'','סימון אישי בלבד'].filter(Boolean).join(' · ')));row.append(body,b('ביטול סימון',()=>undoMark(key)));done.append(row)}main.append(done)}}
function renderCalendar(){
 heading('לוח שנה','מועדי Moodle, משימות אישיות ושיעורים ממידע־נט');
 main.append(UI.importStatus({showCalendarJump:false}));
 const jump=nodes('div','quick');jump.append(b('היום',()=>goToCalendar(new Date())));
 const nextImported=UI.nextImportedDate();if(nextImported)jump.append(b('יום הלימודים הקרוב · '+dateFmt(new Date(nextImported+'T12:00:00')),()=>goToCalendar(nextImported)));
 main.append(jump);
 const p=panel(''),row=nodes('div','topline');
 const previous=b('→',()=>moveCalendarMonth(-1),'button'),next=b('←',()=>moveCalendarMonth(1),'button');
 previous.setAttribute('aria-label','החודש הקודם');next.setAttribute('aria-label','החודש הבא');
 row.append(previous,nodes('h2','',new Intl.DateTimeFormat('he-IL',{month:'long',year:'numeric'}).format(state.month)),next);
 p.append(row);
 const cal=nodes('div','calendar'),list=[...allEvents().filter(e=>e.date&&!e.done&&!e.localDone),...personalEvents()];
 const profile=STUDY.forAccount(state.study46,state.account);
 const importedOn=date=>STUDY.scheduleFor(profile,[],date).filter(x=>x.source==='midanet');
 for(const d of ['א','ב','ג','ד','ה','ו','ש'])cal.append(nodes('div','dayname',d));
 for(let i=0;i<state.month.getDay();i++)cal.append(nodes('div'));
 const y=state.month.getFullYear(),m=state.month.getMonth(),days=new Date(y,m+1,0).getDate();
 for(let i=1;i<=days;i++){
  const dt=new Date(y,m,i),count=list.filter(e=>sameDay(e.date,dt)).length+importedOn(dt).length;
  const day=b('',()=>{state.selected=dt;render()},'day'+(count?' has':'')+(sameDay(dt,state.selected)?' selected':'')+(sameDay(dt,new Date())?' now':''));
  day.setAttribute('aria-label',dateFmt(dt)+' · '+count+' פריטים');
  day.append(nodes('span','',i));if(count)day.append(nodes('span','dotcount',count+' פריטים'));cal.append(day);
 }
 p.append(cal);main.append(p);
 const q=panel('מועדים · '+dateFmt(state.selected)),selected=list.filter(e=>sameDay(e.date,state.selected)),lessons=importedOn(state.selected);
 selected.forEach(e=>q.append(eventRow(e)));lessons.forEach(l=>q.append(MFMidanetUI.lessonRow(l)));
 if(!selected.length&&!lessons.length){
  const key=STUDY.dayKey(state.selected),outside=profile.midanet.lessons.length&&(key<profile.midanet.startDate||key>profile.midanet.endDate);
  q.append(empty(outside?UI.emptyScheduleText(key):'אין מועדים או שיעורים שמורים בתאריך הזה.'));
 }
 main.append(q);
}
function renderData(){heading('נתונים והתקדמות','מוצגים רק נתונים שהמערכת זיהתה');const known=state.courses.map(c=>({c,p:progress(c)})).filter(x=>x.p!==null);const stats=nodes('div','stats');stats.append(stat('▦',state.courses.length||'—','קורסים מזוהים'),stat('✓',known.length,'קורסים עם נתוני השלמה'),stat('◷',allEvents().filter(x=>x.exam).length,'מבחנים מזוהים'),stat('▤',state.personal.filter(t=>t.done).length,'משימות אישיות שבוצעו'));main.append(stats);const p=panel('השלמת פעילויות לפי קורס');for(const {c,p:percent} of known){const r=nodes('div','event');const title=nodes('div','event-body');title.append(a(shortTitle(c.title),c.href,'event-title'),nodes('div','muted',c.official!==null?'השלמה לפי Moodle':'פעילויות במעקב'));const track=nodes('div','progress');track.style.setProperty('--course',chosenColors(state.courses).get(c.id)||'#6938d3');const fill=nodes('span');fill.style.width=percent+'%';track.append(fill);title.append(track);r.append(title,nodes('strong','',percent+'%'));p.append(r)}if(!known.length)p.append(empty('אין נתוני השלמה מזוהים כרגע.'));p.append(nodes('p','muted','אחוז השלמה אינו ציון ואינו בהכרח משקף את כל דרישות הקורס.'));main.append(p)}
function buildColorsPanel(){
 const p=panel('צבעים אישיים');
 p.append(nodes('p','muted','לחץ על הצבע כדי לבחור גוון. הבחירה נשמרת אוטומטית בחלון ובאתר. צבע הרקע משולב עם לבן כדי לשמור על קריאות.'));
 function row(title,value,id){const r=nodes('div','color-setting');r.append(nodes('span','',title),CV.colorPicker('בחירת '+title,value,v=>CV.saveColor(id,v),'בחר'));return r}
 p.append(row('צבע הרקע',state.theme.background,null));
 const colors=chosenColors(state.courses);
 for(const c of CV.ordered(state.courses,state.courseView,true))p.append(row(shortTitle(c.title),colors.get(c.id),c.id));
 if(!state.courses.length)p.append(empty('סנכרן קורסים כדי לבחור צבע לכל קורס.'));
 p.append(b('איפוס צבעים',async()=>{if(!confirm('לאפס את כל צבעי הרקע והקורסים?'))return;await save('mfTheme42',{background:'#F6F6FA',colors:{}});state.theme=await get('mfTheme42');theme42();render()}));
 return p;
}
function renderColors(){const h=heading('צבעים אישיים','התאם את הרקע ואת צבעי הקורסים');h.append(b('חזרה לבית',()=>go('home')));main.append(buildColorsPanel());}
async function renderSettings(){
 const token=sessionToken(),generation=viewGeneration;
 heading('הגדרות','שליטה בנתונים ובתצוגה');
 const p=panel('תצוגה בתוך Moodle'),pref=await readData([MFFocus47.MODE,MFFocus47.LEGACY]);
 if(!sameSession(token)||generation!==viewGeneration||state.tab!=='settings')return;
 const r=nodes('div','setting'),label=nodes('label','','הפעל תצוגת Focus בתוך האתר'),check=nodes('input');
 check.type='checkbox';check.checked=MFFocus47.enabled(pref);check.onchange=guarded(async()=>{try{await MFFocus47.setEnabled(check.checked)}catch(error){if(globalThis.MFVaultUI?.handleError(error))return;check.checked=!check.checked;status('לא ניתן לשמור את מצב התצוגה','warn')}});
 label.prepend(check);r.append(label);p.append(r,nodes('p','muted','הבחירה נשמרת במעבר בין קורסים ודפים. מעבר זמני למודל המקורי בתוך האתר אינו מבטל את ההעדפה. חלון התוסף נשאר זמין גם כשהתצוגה הפנימית כבויה.'));main.append(p);
 const layoutPanel=panel('סדר ותצוגת קורסים');layoutPanel.append(nodes('p','muted','הסתרה, שינוי סדר, גודל כרטיסים ותצוגת שמות בלבד. ההגדרות משותפות לחלון ולדף הבית.'),b('עריכת תצוגת קורסים',()=>{state.editCourses=true;go('courses')}));main.append(layoutPanel,UI.settings(),buildColorsPanel());
 const q=panel('פרטיות ואחסון');
 q.append(nodes('p','muted',DEMO?'ההדגמה משתמשת בנתונים פיקטיביים בזיכרון הלשונית בלבד.':'המידע הלימודי וההעדפות נשמרים בכספת מוצפנת במחשב. לאחר פתיחתה אפשר להשתמש בנתונים השמורים גם בלי חיבור לרשת. נעילה מסתירה את המידע ומפסיקה סנכרון ותזכורות עד לפתיחה הבאה. סיסמת הכספת אינה נשמרת; התוסף אינו שומר את סיסמת המכללה.'),b('מחיקת נתוני Moodle המקומיים',async()=>{
  if(!confirm('למחוק את מטמון נתוני Moodle? המשימות האישיות יישארו.'))return;
  const key=sessionToken();await globalThis.MFPlatform.runtime.sendMessage({type:'mfClear41'});assertSession(key);
  state.courses=[];state.events=[];state.phase='idle';status('המטמון נמחק. לחץ על סנכרון לטעינה מחדש.');go('home');
 }),b('חזרה לבית',()=>go('home')));main.append(q);
}
function render(){
 if(!canUseData()){globalThis.MFVaultUI?.show();return}
 viewGeneration++;globalThis.MFVaultUI?.clearTransient();navRender();main.replaceChildren();
 if(DEMO&&state.tab==='demo-resource'){renderDemoResource();return}
 if(state.tab==='settings'){void renderSettings().catch(actionError);return}
 if(state.tab==='colors'){renderColors();return}
 if(state.phase==='auth'||state.phase==='error')authNotice();
 if(state.tab==='home')renderHome();else if(state.tab==='courses')renderCourses();else if(state.tab==='tasks')renderTasks();else if(state.tab==='calendar')renderCalendar();else if(state.tab==='data')renderData();else if(state.tab==='tools')UI.renderTools();else if(state.tab==='midanet')MFMidanetUI.render();
}
function renderDemoResource(){
 const c=state.courses.find(x=>x.href===demoHref),h=heading(c?shortTitle(c.title):'פריט לדוגמה','מצב הדגמה בלבד · אין מעבר ל-Moodle או פתיחת קבצים אמיתיים');h.append(b('חזרה לקורסים',()=>go('courses')));
 if(c){const p=panel('חומרי הקורס');for(const x of STUDY.resources([c]))p.append(UI.resourceRow(x));const pin=UI.pinButton({cid:c.id,title:c.title,type:'course',href:c.href});if(pin)p.append(pin);main.append(p);return}
 const resource=STUDY.resources(state.courses).find(x=>x.href===demoHref),event=allEvents().find(x=>x.href===demoHref);
 const p=panel(resource?.title||event?.title||'מפגש לדוגמה');if(resource)p.append(UI.resourceRow(resource));else if(event)p.append(nodes('p','muted',event.date?'מועד לדוגמה: '+dateFmt(event.date):'נתון פיקטיבי'));
 p.append(nodes('p','muted','קישור זה מייצג חומר לימוד במודל. אין קובץ אמיתי או חשבון סטודנט מאחורי ההדגמה.'),b('חזרה לחיפוש',()=>UI.open('search')));main.append(p);
}
async function loadSync({redraw=true}={}){
 const token=sessionToken(),generation=++syncReadGeneration,previousAccount=String(state.account||'');
 const result=await readData(['mfPopupCache4','mfSyncState41']);
 if(!sameSession(token)||generation!==syncReadGeneration)return;
 const c=result.mfPopupCache4,s=result.mfSyncState41;
 state.courses=(c?.courses||[]).map(normalize).filter(x=>x.href);state.events=dates(c?.events);state.account=c?.account||null;state.last=c?.at||null;
 if(previousAccount!==String(state.account||'')){UI.clear?.();globalThis.MFMidanetUI?.hide?.();globalThis.MFMidanetGradesUI?.hide()}
 state.phase=s?.phase||'idle';
 syncButton.disabled=['loading','scanning'].includes(state.phase)&&Date.now()-s.at<120000;
 if(DEMO)status('מוכן להתנסות','good');
 else if(state.phase==='ready'&&!/^\d{1,15}$/.test(String(state.account||'')))status('Moodle · הנתונים נקראו, אך חשבון המשתמש לא זוהה. פתח את Moodle ונסה זיהוי מחדש לפני שמירת ייבוא.','warn');
 else if(state.phase==='ready')status('Moodle · '+(s?.failed?'סנכרון חלקי · ':'סונכרן לאחרונה · ')+(state.last?stamp(new Date(state.last)):'')+(s?.failed?' · חלק מהנתונים עשויים להיות קודמים':''),s?.failed?'warn':'good');
 else if(state.phase==='loading'||state.phase==='scanning')status('Moodle · '+(s?.message||'מסנכרן ברקע…')+(state.last?' · נתונים שמורים מ־'+stamp(new Date(state.last)):''));
 else if(state.phase==='auth')status('Moodle · '+(state.last?'לא מחובר · נתונים שמורים מ־'+stamp(new Date(state.last)):'נדרשת התחברות · המשימות האישיות נשמרו'),'warn');
 else if(state.phase==='error')status('Moodle · '+(s?.message||'הסנכרון לא הצליח')+(state.last?' · נתונים מסנכרון קודם '+stamp(new Date(state.last)):''),'warn');
 else status(state.last?'Moodle · נתונים שמורים מ־'+stamp(new Date(state.last)):'טוען מידע מ־Moodle…');
 if(previousAccount!==String(state.account||'')||redraw&&!['settings','colors','tools','midanet'].includes(state.tab))render();
}
async function refresh(force=false){
 if(!canUseData())return;
 if(DEMO){await loadSync();render();return}
 const token=sessionToken();syncButton.disabled=true;status('מסנכרן נתוני Moodle ברקע…');
 try{await globalThis.MFPlatform.runtime.sendMessage({type:'mfStart41',force,interactive:force});assertSession(token);await loadSync()}
 catch(error){if(!sameSession(token)||globalThis.MFVaultUI?.handleError(error))return;syncButton.disabled=false;status('לא ניתן להפעיל את סנכרון Moodle. רענן את התוסף ונסה שוב.','warn')}
}
syncButton.textContent=DEMO?'רענון הדגמה':'סנכרון Moodle';
syncButton.title=DEMO?'רענון הנתונים הפיקטיביים':'עדכון הקורסים והמטלות מ־Moodle';
syncButton.onclick=guarded(()=>refresh(true));$('settings').onclick=()=>go('settings');$('demo').onclick=()=>{if(DEMO)location.reload();else globalThis.MFPlatform?.tabs.create({url:globalThis.MFPlatform.runtime.getURL('demo.html')})};
function watchStorage(){globalThis.MFPlatform.storage.onChanged.addListener((changes,area)=>{
 if(area!=='local'||!canUseData())return;
 if(changes[STUDY.KEY]){const previous=STUDY.forAccount(state.study46,state.account),before=JSON.stringify([previous.midanet,previous.midanetGrades]);state.study46=STUDY.normalize(changes[STUDY.KEY].newValue);UI.apply();const current=STUDY.forAccount(state.study46,state.account);if(before!==JSON.stringify([current.midanet,current.midanetGrades])&&['home','calendar'].includes(state.tab))render()}
 if(changes[CV.KEY]){const next=CV.normalize(changes[CV.KEY].newValue);if(JSON.stringify(next)!==JSON.stringify(state.courseView)){state.courseView=next;if(state.tab==='courses')render()}}
 if(changes.mfTheme42){state.theme=changes.mfTheme42.newValue||{background:'#F6F6FA',colors:{}};theme42();if(!['settings','colors','tools','midanet'].includes(state.tab))render()}
 if(changes.mfPersonal4)state.personal=changes.mfPersonal4.newValue||[];
 if(changes.mfLocalMarks41)state.marks=changes.mfLocalMarks41.newValue||{};
 if(changes.mfPopupCache4||changes.mfSyncState41){const editing=state.tab==='tasks'&&(main.querySelector('.task-form input:focus')||main.querySelector('.task-form input[type=text]')?.value||main.querySelector('.task-form input[type=date]')?.value);void loadSync({redraw:!editing&&!['settings','colors','tools','midanet'].includes(state.tab)}).catch(actionError)}
})}
(async()=>{
 if(!DEMO){
  if(!globalThis.MFVaultUI||!globalThis.MFVaultClient||!globalThis.MFPlatform){clearAcademic();nav.replaceChildren();main.replaceChildren(nodes('p','notice','לא ניתן לפתוח את הכספת. פתח מחדש את חלון התוסף. לא נטען מידע לימודי.'));syncButton.disabled=true;$('settings').disabled=true;return}
  if(!await globalThis.MFVaultUI.start({onLock:clearAcademic}))return;
 }
 const token=sessionToken();
 try{
  const x=await readData(['mfPersonal4','mfLocalMarks41','mfTheme42',CV.KEY,STUDY.KEY]);
  assertSession(token);state.study46=STUDY.normalize(x[STUDY.KEY]);UI.apply();state.courseView=CV.normalize(x[CV.KEY]);state.theme=x.mfTheme42||{background:'#F6F6FA',colors:{}};theme42();state.personal=Array.isArray(x.mfPersonal4)?x.mfPersonal4:[];state.marks=x.mfLocalMarks41||{};
  watchStorage();await loadSync();assertSession(token);if(document.body.dataset.mfStart==='midanet')go('midanet');
 }catch(error){if(!sameSession(token))return;if(DEMO){status('לא ניתן לטעון את נתוני ההדגמה. רענן את הלשונית.','warn')}else if(!globalThis.MFVaultUI.handleError(error))globalThis.MFVaultUI.fail(error);return}
 if(DEMO||!sameSession(token))return;
 if(state.tab==='home')await refresh();else await globalThis.MFPlatform.runtime.sendMessage({type:'mfStart41',force:false,interactive:false}).catch(actionError);
})();
