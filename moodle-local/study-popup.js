(() => {
'use strict';
const S=globalThis.MFStudy46;
let sub='schedule',query='',kind='all',searchCourse='',selectedDay=S.dayKey(new Date()),noteCourse='',editingLesson=null;
const profile=()=>S.forAccount(state.study46,state.account);
const courseName=id=>shortTitle(state.courses.find(c=>c.id===String(id))?.title||'');
const all=()=>S.resources(state.courses);
const modeQuery=matchMedia('(prefers-color-scheme: dark)');
function apply(){document.documentElement.dataset.mfDark=S.dark(S.normalize(state.study46).mode,modeQuery.matches)?'true':'false'}
modeQuery.addEventListener('change',()=>apply());
async function update(p,redraw=true){try{state.study46=await p;apply();if(redraw)render()}catch{status('לא ניתן לשמור את השינוי. נסה שוב.','warn')}}
function select(label,options,value){const x=nodes('select','study-input');x.setAttribute('aria-label',label);for(const [v,t] of options){const o=nodes('option','',t);o.value=v;x.append(o)}x.value=value;return x}
function input(label,type,value=''){const n=nodes('input','study-input');n.type=type;n.setAttribute('aria-label',label);n.placeholder=label;n.value=value;return n}
function field(label,x){const n=nodes('label','study-field');n.append(nodes('span','',label),x);return n}
function courseSelect(label,value='',emptyLabel='כל הקורסים'){return select(label,[['',emptyLabel],...state.courses.map(c=>[c.id,shortTitle(c.title)])],value)}
function action(label,active,fn){const n=b(label,fn,'study-action'+(active?' active':''));n.setAttribute('aria-pressed',String(active));return n}
function canTrack(x){return !['assign','quiz','forum','workshop','course'].includes(x.type)}
function resourceRow(x){const p=profile(),row=nodes('div','study-resource'),body=nodes('div','study-resource-main');body.append(a(x.title,x.href,'event-title'),nodes('div','muted',[courseName(x.cid)||x.course,x.unit,S.kind(x),x.stale?'מידע שמור':''].filter(Boolean).join(' · ')));row.append(body);if(canTrack(x)){const chk=nodes('input','study-check');chk.type='checkbox';chk.checked=!!p.done[x.href];chk.setAttribute('aria-label','סימון אישי של '+x.title);chk.title='סימון אישי בלבד';chk.onchange=()=>update(S.setDone(state.account,x.href,chk.checked));row.append(chk)}const pinned=!!p.pins[x.href];row.append(action(pinned?'★':'☆',pinned,()=>update(S.pin(state.account,x,!pinned))));return row}
function personalProgress(c){const x=S.progress(all(),profile(),c.id);return x.total?nodes('div','study-personal-progress','למידה אישית: '+x.done+'/'+x.total+' · '+x.percent+'%'):null}
function pinButton(x){const r=S.resource(x,x.cid);if(!r)return null;const pinned=!!profile().pins[r.href],btn=action(pinned?'★':'☆',pinned,()=>update(S.pin(state.account,r,!pinned)));btn.title=pinned?'הסר ממועדפים':'הוסף למועדפים';btn.setAttribute('aria-label',btn.title);return btn}
function nextImportedDate(from=new Date()){
 const data=profile().midanet,now=new Date(from);
 if(!data.lessons.length||!Number.isFinite(now.getTime()))return '';
 const today=S.dayKey(now),start=today>data.startDate?today:data.startDate;
 if(start>data.endDate)return '';
 const base=new Date(start+'T12:00:00'),clock=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
 const candidates=[];
 for(const lesson of data.lessons){
  if(lesson.date){
   if(lesson.date>=start&&lesson.date<=data.endDate&&!(lesson.date===today&&lesson.end<=clock))candidates.push(lesson.date);
   continue;
  }
  const date=new Date(base);date.setDate(date.getDate()+(lesson.weekday-date.getDay()+7)%7);
  if(S.dayKey(date)===today&&lesson.end<=clock)date.setDate(date.getDate()+7);
  const key=S.dayKey(date);if(key<=data.endDate)candidates.push(key);
 }
 return candidates.sort()[0]||'';
}
function importStatus({compact=false,showCalendarJump=true}={}){
 const box=nodes('div','midanet-summary'),data=profile().midanet;
 if(!/^\d{1,15}$/.test(String(state.account||''))){
  box.append(nodes('strong','','מערכת שעות ממידע־נט'),nodes('p','muted','חשבון Moodle עדיין לא זוהה. אפשר לבחור קובץ ולבדוק תצוגה מקדימה; שמירה דורשת זיהוי חשבון כדי לשייך את הנתונים למשתמש הנכון.'),b('בחירת קובץ מערכת שעות',()=>MFMidanetUI.open(),'button primary'),b('פתיחת Moodle',()=>openUrl()),b('זיהוי החשבון מחדש',()=>refresh(true)));
  return box;
 }
 if(!data.lessons.length){
  box.append(nodes('strong','','טרם יובאה מערכת שעות ממידע־נט'),nodes('p','muted','סנכרון Moodle מעדכן קורסים ומטלות. כדי להציג שיעורים ממידע־נט, יש לייבא את מערכת השעות ולשמור את הבחירה.'),b('ייבוא מערכת שעות ממידע־נט',()=>MFMidanetUI.open(),'button primary'));
  return box;
 }
 const dateLabel=value=>dateFmt(new Date(value+'T12:00:00'));
 const dated=data.lessons.filter(lesson=>!!lesson.date).length,weekly=data.lessons.length-dated;
 const counts=dated?(dated+' מפגשים מתוארכים'+(weekly?' ו־'+weekly+' שיעורים שבועיים':'')):weekly+' שיעורים שבועיים';
 box.append(nodes('strong','',counts+' ממידע־נט · עותק מיובא'),nodes('p','muted','טווח שמור: '+dateLabel(data.startDate)+'–'+dateLabel(data.endDate)));
 if(!compact)box.append(nodes('p','muted','יובא ב־'+stamp(new Date(data.importedAt))+'. שינויים במידע־נט יופיעו לאחר ייבוא חדש.'));
 const today=S.dayKey(new Date());
 if(today<data.startDate)box.append(nodes('p','muted','מערכת השעות מתחילה ב־'+dateLabel(data.startDate)+'. לפני תאריך זה לא יוצגו השיעורים המיובאים.'));
 else if(today>data.endDate)box.append(nodes('p','muted','טווח מערכת השעות השמורה הסתיים. אפשר לייבא מערכת עדכנית או לבדוק את הטווח שנבחר.'));
 const controls=nodes('div','quick');
 controls.append(b('ניהול מערכת השעות',()=>MFMidanetUI.open(),'study-action'));
 const next=showCalendarJump?nextImportedDate():'';
 if(next)controls.append(b('יום הלימודים הקרוב בלוח השנה',()=>goToCalendar(next),'study-action'));
 box.append(controls);return box;
}
function emptyScheduleText(day){
 const data=profile().midanet;
 if(data.lessons.length&&(day<data.startDate||day>data.endDate))return 'התאריך הזה מחוץ לטווח מערכת השעות שיובאה. ניתן לעבור ליום לימודים מתוך הטווח או לעדכן את הייבוא.';
 return data.lessons.length?'אין שיעורים שמורים ביום הזה.':'אין מפגשי Moodle או שיעורים אישיים שמורים ביום הזה. מערכת שעות ממידע־נט תופיע אחרי ייבוא ושמירה.';
}
function home(){
 const p=panel('השיעורים שלי · היום ומחר'),date=new Date(),tomorrow=new Date(date);tomorrow.setDate(date.getDate()+1);
 p.append(importStatus({compact:true}));
 for(const [label,d] of [['היום',date],['מחר',tomorrow]]){
  p.append(nodes('h3','study-small-heading',label));const list=S.scheduleFor(profile(),state.events,d);
  if(!list.length)p.append(nodes('div','muted',emptyScheduleText(S.dayKey(d))));else for(const l of list.slice(0,4))p.append(lessonRow(l,false));
 }
 p.append(b('מערכת שעות מלאה ←',()=>open('schedule')));main.append(p);
 const pins=Object.values(profile().pins);if(pins.length){const q=panel('★ מועדפים');pins.slice(0,5).forEach(x=>q.append(resourceRow(x)));q.append(b('כל המועדפים ←',()=>open('pins')));main.append(q)}
}
function open(section,date){if(section==='midanet'){go('midanet');return}sub=section;if(date&&S.dayValid(date))selectedDay=date;go('tools')}
function renderTools(){const h=heading('מרכז הלמידה','מערכת שעות, חיפוש, מעקב ומועדפים');const nav=nodes('div','study-nav');for(const [key,label] of [['schedule','מערכת שעות'],['midanet','מידע־נט'],['search','חיפוש חומרים'],['pins','מועדפים'],['notes','פתקים']])nav.append(action(label,key===sub,()=>{if(key==='midanet'){MFMidanetUI.open();return}sub=key;render()}));main.append(nav);if(sub==='schedule')renderSchedule();else if(sub==='midanet')MFMidanetUI.render();else if(sub==='search')renderSearch();else if(sub==='pins')renderPins();else renderNotes()}
function lessonRow(l,edit=true){if(l.source==='midanet')return MFMidanetUI.lessonRow(l);const row=nodes('div','study-resource'),body=nodes('div','study-resource-main');const title=l.href?nodes('a','event-title',l.title):nodes('strong','',l.title);if(l.href){if(globalThis.MF_DEMO){title.href='#';title.onclick=e=>{e.preventDefault();status('קישור להדגמה בלבד','good')}}else{title.href=l.href;title.target='_blank';title.rel='noopener noreferrer'}}body.append(title,nodes('div','muted',[l.time?(l.time+(l.end?'–'+l.end:'')):'שעה לא זוהתה',courseName(l.cid),l.room,l.source==='moodle'?'מועד מזוהה ב־Moodle':'שיעור אישי'].filter(Boolean).join(' · ')));row.append(body);if(edit&&l.source==='personal'){row.append(b('ערוך',()=>{editingLesson=l;render()},'study-action'),b('מחק',()=>{if(confirm('למחוק את השיעור האישי?'))update(S.removeLesson(state.account,l.id))},'study-action'))}return row}
function renderSchedule(){const p=panel('מערכת השעות');p.append(nodes('p','muted','מפגשי Moodle, שיעורים אישיים ומערכת שעות שיובאה ממידע־נט.'),importStatus());const bar=nodes('div','study-nav'),d=input('בחירת תאריך','date',selectedDay);d.onchange=()=>{if(S.dayValid(d.value)){selectedDay=d.value;render()}};for(let i=0;i<2;i++){const dt=new Date();dt.setDate(dt.getDate()+i);bar.append(action(i?'מחר':'היום',selectedDay===S.dayKey(dt),()=>{selectedDay=S.dayKey(dt);render()}))}bar.append(d);p.append(bar);const list=S.scheduleFor(profile(),state.events,new Date(selectedDay+'T12:00:00'));if(!list.length)p.append(empty(emptyScheduleText(selectedDay)));else list.forEach(l=>p.append(lessonRow(l)));main.append(p);
 const v=editingLesson||{},form=nodes('form','study-form'),q=panel(editingLesson?'עריכת שיעור אישי':'הוספת שיעור אישי');
 const title=input('שם השיעור','text',v.title||'');title.required=true;title.maxLength=150;
 const cid=courseSelect('קורס',v.cid||'','ללא שיוך לקורס'),repeat=select('תדירות',[['once','חד־פעמי'],['weekly','כל שבוע']],v.repeat||'once');
 const date=input('תאריך','date',v.date||selectedDay),weekday=select('יום',[['0','ראשון'],['1','שני'],['2','שלישי'],['3','רביעי'],['4','חמישי'],['5','שישי'],['6','שבת']],String(v.weekday??new Date(selectedDay+'T12:00:00').getDay()));
 const time=input('שעת התחלה','time',v.time||'');time.required=true;const end=input('שעת סיום','time',v.end||''),room=input('כיתה / מיקום','text',v.room||''),url=input('קישור Zoom / מפגש (HTTPS)','url',v.href||'');
 const dateField=field('תאריך',date),dayField=field('יום בשבוע',weekday);function toggle(){dateField.hidden=repeat.value==='weekly';dayField.hidden=repeat.value!=='weekly';date.required=repeat.value==='once'}repeat.onchange=toggle;toggle();
 form.append(field('שם השיעור',title),field('קורס',cid),field('תדירות',repeat),dateField,dayField,field('התחלה',time),field('סיום (אופציונלי)',end),field('כיתה',room),field('קישור',url));const submit=nodes('button','button primary',editingLesson?'שמירת שינויים':'הוסף שיעור');submit.type='submit';form.append(submit);if(editingLesson)form.append(b('ביטול',()=>{editingLesson=null;render()}));const error=nodes('p','study-error');form.append(error);
 form.onsubmit=async e=>{e.preventDefault();error.textContent='';try{if(end.value&&end.value<=time.value)throw Error('שעת סיום חייבת להיות אחרי ההתחלה.');if(url.value&&!/^https:\/\//i.test(url.value))throw Error('יש להזין קישור HTTPS.');const data={id:v.id||crypto.randomUUID(),title:title.value,cid:cid.value,repeat:repeat.value,date:date.value,weekday:Number(weekday.value),time:time.value,end:end.value,room:room.value,href:url.value};if(!S.normalizeLesson(data))throw Error('בדוק את פרטי השיעור.');state.study46=await S.lesson(state.account,data);editingLesson=null;render()}catch(e){error.textContent=e.message||'לא ניתן לשמור'}};
 q.append(form);main.append(q);const recurring=profile().lessons;if(recurring.length){const x=panel('כל השיעורים האישיים');recurring.forEach(l=>{const item={...l,title:l.title+' · '+(l.repeat==='weekly'?['א','ב','ג','ד','ה','ו','ש'][l.weekday]+'׳':l.date),source:'personal'};const row=lessonRow(item,false);row.append(b('ערוך',()=>{editingLesson=l;render()},'study-action'),b('מחק',()=>{if(confirm('למחוק את השיעור?'))update(S.removeLesson(state.account,l.id))},'study-action'));x.append(row)});main.append(x)}}
function renderSearch(){const p=panel('חיפוש בכל חומרי הלימוד');const inp=input('חיפוש לפי שם חומר, קורס או נושא','search',query),c=courseSelect('סינון לפי קורס',searchCourse),type=select('סוג חומר',[['all','כל הסוגים'],...['מצגת / קובץ','מפגש / הקלטה','מטלה','בוחן','חומר לימוד','דיון','קישור'].map(v=>[v,v])],kind);const form=nodes('div','study-form');form.append(inp,c,type);p.append(form);const results=nodes('div');p.append(results);main.append(p);function draw(){query=inp.value;searchCourse=c.value;kind=type.value;const q=query.trim().toLocaleLowerCase(),items=all().filter(x=>(!searchCourse||x.cid===searchCourse)&&(kind==='all'||S.kind(x)===kind)&&(!q||[x.title,x.unit,courseName(x.cid),x.course].join(' ').toLocaleLowerCase().includes(q)));results.replaceChildren(nodes('p','muted',items.length+' תוצאות · חיפוש בשמות ובקישורים שנסרקו, לא בתוכן הקבצים.'));if(!items.length)results.append(empty('לא נמצאו חומרים. סנכרן את Moodle כדי לעדכן את האינדקס.'));items.slice(0,200).forEach(x=>results.append(resourceRow(x)));if(items.length>200)results.append(nodes('p','muted','מוצגות 200 התוצאות הראשונות. צמצם את החיפוש.'))}inp.oninput=draw;c.onchange=draw;type.onchange=draw;draw()}
function renderPins(){const p=panel('מועדפים אישיים');p.append(nodes('p','muted','הצמד קורסים, מטלות, מצגות וקישורים באמצעות הכוכב. קישורים שמורים עשויים לדרוש חיבור ל־Moodle.'));const pins=Object.values(profile().pins);pins.length?pins.forEach(x=>p.append(resourceRow(x))):p.append(empty('אין עדיין מועדפים. לחץ על כוכב ליד חומר או קורס.'));p.append(b('חיפוש חומרים ←',()=>{sub='search';render()}));main.append(p)}
function renderNotes(){const p=panel('פתקים לפי קורס');const current=state.courses.some(c=>c.id===noteCourse)?noteCourse:state.courses[0]?.id||'';noteCourse=current;const selectCourse=courseSelect('בחירת קורס',current,'בחר קורס');selectCourse.onchange=()=>{if(editor.value!==saved&&!confirm('לעבור בלי לשמור את הפתק?')){selectCourse.value=noteCourse;return}noteCourse=selectCourse.value;render()};const saved=profile().notes[current]||'',editor=nodes('textarea','study-note');editor.value=saved;editor.placeholder='שאלות למרצה, תזכורות, חומר למבחן...';editor.maxLength=12000;editor.rows=8;p.append(selectCourse,editor);const saveBtn=b('שמירת פתק',async()=>{if(!noteCourse)return;await update(S.note(state.account,noteCourse,editor.value))},'button primary');saveBtn.disabled=!noteCourse;p.append(saveBtn,nodes('p','muted','הפתקים נשמרים מקומית לפי החשבון ואינם נשלחים למרצה.'));main.append(p)}
function settings(){const p=panel('תצוגה, התראות וגיבוי');const mode=select('מצב תצוגה',[['light','בהיר'],['dark','כהה'],['system','לפי הגדרות המחשב']],S.normalize(state.study46).mode);mode.onchange=()=>update(S.change(s=>{s.mode=mode.value}),false);p.append(field('מצב תצוגה',mode));
 if(globalThis.MF_DEMO){p.append(nodes('p','muted','בהדגמה אפשר להתנסות בהגדרות ובמצב כהה. התראות מערכת וייבוא/ייצוא גיבוי כבויים כאן כדי להגן על המידע האישי.'));return p}
 const alerts=nodes('label','setting');const chk=nodes('input');chk.type='checkbox';chk.checked=S.normalize(state.study46).notify;chk.onchange=async()=>{try{if(chk.checked&&!await (globalThis.MFPlatform||chrome).permissions.request({permissions:['notifications']})){chk.checked=false;status('לא ניתנה הרשאה להתראות','warn');return}await update(S.change(s=>{s.notify=chk.checked}),false)}catch{chk.checked=!chk.checked;status('לא ניתן לעדכן הרשאת התראות','warn')}};alerts.append(nodes('span','','התראות במחשב על מטלות חדשות והגשות ב־48 השעות הקרובות'),chk);p.append(alerts,nodes('p','muted','מספר ההגשות הדחופות המזוהות מוצג על סמל התוסף. התראות מותנות בחיבור, בסנכרון ובהרשאה של Chrome.'));
 const controls=nodes('div','quick');controls.append(b('ייצוא גיבוי',async()=>{try{const data=await (globalThis.MFPlatform||chrome).storage.local.get(['mfTheme42','mfCourseView43','mfPersonal4','mfLocalMarks41',S.KEY]);const out=S.backup(data,state.account),href=URL.createObjectURL(new Blob([JSON.stringify(out,null,2)],{type:'application/json'}));const a=nodes('a');a.href=href;a.download='moodle-focus-backup-'+S.dayKey(new Date())+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),30000)}catch{status('ייצוא הגיבוי נכשל','warn')}}));const file=input('ייבוא קובץ גיבוי','file');file.accept='.json,application/json';file.hidden=true;controls.append(b('ייבוא גיבוי',()=>file.click()),file);file.onchange=async()=>{try{const f=file.files[0];if(!f)return;if(f.size>10*1024*1024)throw Error('file too large');const data=JSON.parse(await f.text()),old=await (globalThis.MFPlatform||chrome).storage.local.get([S.KEY,'mfLocalMarks41']);const values=S.restore(data,state.account,old);if(!confirm('הגיבוי יחליף את המשימות, ההעדפות, הפתקים, מערכת השעות והציונים שיובאו בחשבון זה. להמשיך?'))return;await (globalThis.MFPlatform||chrome).storage.local.set(values);state.study46=values[S.KEY];state.theme=values.mfTheme42;state.courseView=CV.normalize(values.mfCourseView43);state.personal=values.mfPersonal4;state.marks=values.mfLocalMarks41;theme42();apply();status('הגיבוי שוחזר בהצלחה','good');render()}catch{status('הגיבוי לא תקין או לא שייך לחשבון הנוכחי. התחבר וסנכרן את אותו חשבון לפני ייבוא.','warn')}finally{file.value=''}};p.append(controls,nodes('p','muted','קובץ הגיבוי כולל מידע אישי כגון פתקים, משימות, מערכת שעות וציונים שיובאו. שמור אותו במקום פרטי. לא מיוצאים עוגיות, סיסמאות, מטמון Moodle או קבצי לימוד.'));return p}
globalThis.MFStudyUI46={apply,open,renderTools,home,settings,personalProgress,pinButton,resourceRow,nextImportedDate,importStatus,emptyScheduleText};
})();
