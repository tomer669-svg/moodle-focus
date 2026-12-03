(() => {
'use strict';
const KEY='mfCourseView43';
const defaults=()=>({order:[],hidden:[],details:true,size:'medium'});
function ids(v){return Array.isArray(v)?[...new Set(v.map(String).filter(x=>/^\d+$/.test(x)))]:[]}
function normalize(v){return {order:ids(v?.order),hidden:ids(v?.hidden),details:v?.details!==false,size:['small','medium','large'].includes(v?.size)?v.size:'medium'}}
function ordered(courses,prefs,includeHidden=false){const p=normalize(prefs),by=new Map(courses.map(c=>[String(c.id),c])),out=[];for(const id of p.order){if(by.has(id)){out.push(by.get(id));by.delete(id)}}out.push(...by.values());return includeHidden?out:out.filter(c=>!p.hidden.includes(String(c.id)))}
function move(courses,prefs,id,target){const p=normalize(prefs),list=ordered(courses,p,true).map(c=>String(c.id)),i=list.indexOf(String(id)),j=list.indexOf(String(target));if(i<0||j<0||i===j)return p;list.splice(i,1);list.splice(j,0,String(id));return {...p,order:[...list,...p.order.filter(x=>!list.includes(x))]}}
function hide(prefs,id,hidden){const p=normalize(prefs),set=new Set(p.hidden);hidden?set.add(String(id)):set.delete(String(id));return {...p,hidden:[...set]}}
function apply(grid,prefs){const p=normalize(prefs);grid.dataset.mfvSize=p.size;grid.dataset.mfvDetails=p.details?'full':'names'}
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n}
function btn(text,fn,label){const n=el('button','mfv-button',text);n.type='button';n.onclick=fn;if(label){n.setAttribute('aria-label',label);n.title=label}return n}
const validColor=v=>/^#[0-9a-f]{6}$/i.test(v||'');
const THEME_KEY='mfTheme42';
let themeQueue=Promise.resolve();
function saveColor(id,value){
 if(!validColor(value)||(id!==null&&!/^\d+$/.test(String(id))))return Promise.reject(new Error('Invalid color'));
 const task=themeQueue.catch(()=>{}).then(async()=>{
  const transform=values=>{
   const x=values[THEME_KEY]||{};
   const next={background:validColor(x.background)?x.background:'#F6F6FA',colors:{...x.colors}};
   if(id===null)next.background=value;else next.colors[String(id)]=value;
   return {[THEME_KEY]:next};
  };
  if(globalThis.MFVaultClient&&!globalThis.MF_DEMO)return (await globalThis.MFVaultClient.update([THEME_KEY],transform))[THEME_KEY];
  const platform=globalThis.MFPlatform;if(!platform?.storage?.local)throw Error('Secure storage is unavailable');
  const next=transform(await platform.storage.local.get(THEME_KEY));await platform.storage.local.set(next);return next[THEME_KEY];
 });
 themeQueue=task;return task;
}
function colorPicker(label,value,onChange,caption='צבע'){
 const wrap=el('label','mfv-color-control'),input=el('input','mfv-color-input');
 input.type='color';input.value=validColor(value)?value:'#6938d3';
 input.setAttribute('aria-label',label);input.title=label;
 const hint=el('span','mfv-color-label',caption);wrap.append(hint,input);
 input.addEventListener('change',async()=>{
  const before=value;
  try{await onChange(input.value);value=input.value;input.removeAttribute('aria-invalid');}
  catch{input.value=validColor(before)?before:'#6938d3';input.setAttribute('aria-invalid','true');input.title='לא ניתן לשמור צבע. נסה שוב.';if(wrap.isConnected&&!wrap.querySelector('.mfv-color-error'))wrap.append(el('span','mfv-color-error','לא נשמר'))}
 });return wrap;
}
function controls({courses,prefs,editing,onEdit,onChange,title,color,onColor,background,onBackground}){
 const p=normalize(prefs),wrap=el('div','mfv-controls'),bar=el('div','mfv-bar');
 const sizeLabel=el('label','mfv-size-label','גודל כרטיסים'),size=el('select','mfv-size');size.setAttribute('aria-label','גודל כרטיסים');for(const [v,t] of [['small','קטן'],['medium','בינוני'],['large','גדול']]){const o=el('option','',t);o.value=v;size.append(o)}size.value=p.size;size.onchange=()=>onChange({...p,size:size.value});sizeLabel.append(size);
 const detail=el('label','mfv-check-label'),check=el('input');check.type='checkbox';check.checked=!p.details;check.onchange=()=>onChange({...p,details:!check.checked});detail.append(check,el('span','','שמות בלבד'));
 const edit=btn(editing?'סיום עריכה':'עריכת קורסים וצבעים',()=>onEdit(!editing));edit.setAttribute('aria-expanded',String(editing));edit.classList.add('mfv-edit');const hidden=ordered(courses,p,true).filter(c=>p.hidden.includes(String(c.id))).length;
 bar.append(sizeLabel,detail,edit);if(onBackground)bar.append(colorPicker('בחירת צבע הרקע',background,onBackground,'🎨 צבע רקע'));bar.append(el('span','mfv-count',hidden?hidden+' קורסים מוסתרים':''));wrap.append(bar);
 if(!editing)return wrap;
 const editor=el('section','mfv-editor');editor.setAttribute('aria-label','סידור והסתרת קורסים');editor.append(el('p','mfv-help','גרור או השתמש בחצים לסידור. בטל סימון להסתרת קורס. לחץ על הצבע ליד הקורס כדי לשנות אותו. מטלות ומועדים נשארים זמינים.'));
 const list=el('div','mfv-list'),all=ordered(courses,p,true);let dragged=null;
 all.forEach((c,i)=>{const id=String(c.id),row=el('div','mfv-row');row.dataset.courseId=id;if(p.hidden.includes(id))row.classList.add('mfv-hidden');const handle=el('span','mfv-handle','⠿');handle.draggable=true;handle.title='גרור לסידור';handle.setAttribute('aria-hidden','true');handle.addEventListener('dragstart',e=>{dragged=id;e.dataTransfer.setData('text/plain',id);e.dataTransfer.effectAllowed='move';row.classList.add('mfv-dragging')});handle.addEventListener('dragend',()=>{dragged=null;for(const n of list.children)n.classList.remove('mfv-dragging','mfv-drop')});row.addEventListener('dragover',e=>{if(!dragged||dragged===id)return;e.preventDefault();e.dataTransfer.dropEffect='move';row.classList.add('mfv-drop')});row.addEventListener('dragleave',()=>row.classList.remove('mfv-drop'));row.addEventListener('drop',e=>{e.preventDefault();row.classList.remove('mfv-drop');if(dragged&&dragged!==id)onChange(move(courses,p,dragged,id));dragged=null});
 const label=el('label','mfv-row-label'),cb=el('input');cb.type='checkbox';cb.checked=!p.hidden.includes(id);cb.setAttribute('aria-label','הצגת '+title(c.title));cb.onchange=()=>onChange(hide(p,id,!cb.checked));const dot=el('span','mfv-dot');dot.style.background=color(c)||'#6938d3';label.append(cb,dot,el('span','mfv-name',title(c.title)));const arrows=el('div','mfv-arrows'),up=btn('↑',()=>onChange(move(courses,p,id,all[i-1].id)),'העלה '+title(c.title)),down=btn('↓',()=>onChange(move(courses,p,id,all[i+1].id)),'הורד '+title(c.title));up.disabled=i===0;down.disabled=i===all.length-1;arrows.append(up,down);row.append(handle,label);if(onColor)row.append(colorPicker('צבע '+title(c.title),color(c),v=>onColor(id,v),'צבע'));row.append(arrows);list.append(row)});
 if(!all.length)list.append(el('p','mfv-help','אין קורסים זמינים לעריכה. סנכרן תחילה.'));editor.append(list);const reset=el('div','mfv-reset');reset.append(btn('הצג את כל הקורסים',()=>onChange({...p,hidden:[]})),btn('איפוס סדר ותצוגה',()=>onChange(defaults())));editor.append(reset);wrap.append(editor);return wrap;
}
globalThis.MFCourseView={KEY,defaults,normalize,ordered,move,hide,apply,controls,colorPicker,saveColor};
})();
