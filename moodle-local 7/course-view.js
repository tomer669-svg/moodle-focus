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
function controls({courses,prefs,editing,onEdit,onChange,title,color}){
 const p=normalize(prefs),wrap=el('div','mfv-controls'),bar=el('div','mfv-bar');
 const sizeLabel=el('label','mfv-size-label','גודל כרטיסים'),size=el('select','mfv-size');size.setAttribute('aria-label','גודל כרטיסים');for(const [v,t] of [['small','קטן'],['medium','בינוני'],['large','גדול']]){const o=el('option','',t);o.value=v;size.append(o)}size.value=p.size;size.onchange=()=>onChange({...p,size:size.value});sizeLabel.append(size);
 const detail=el('label','mfv-check-label'),check=el('input');check.type='checkbox';check.checked=!p.details;check.onchange=()=>onChange({...p,details:!check.checked});detail.append(check,el('span','','שמות בלבד'));
 const edit=btn(editing?'סיום עריכה':'עריכת סדר והסתרה',()=>onEdit(!editing));edit.setAttribute('aria-expanded',String(editing));edit.classList.add('mfv-edit');const hidden=ordered(courses,p,true).filter(c=>p.hidden.includes(String(c.id))).length;
 bar.append(sizeLabel,detail,edit,el('span','mfv-count',hidden?hidden+' קורסים מוסתרים':''));wrap.append(bar);
 if(!editing)return wrap;
 const editor=el('section','mfv-editor');editor.setAttribute('aria-label','סידור והסתרת קורסים');editor.append(el('p','mfv-help','גרור את הסמן או השתמש בחצים לסידור. בטל את הסימון כדי להסתיר קורס. מטלות ומועדים נשארים זמינים.'));
 const list=el('div','mfv-list'),all=ordered(courses,p,true);let dragged=null;
 all.forEach((c,i)=>{const id=String(c.id),row=el('div','mfv-row');row.dataset.courseId=id;if(p.hidden.includes(id))row.classList.add('mfv-hidden');const handle=el('span','mfv-handle','⠿');handle.draggable=true;handle.title='גרור לסידור';handle.setAttribute('aria-hidden','true');handle.addEventListener('dragstart',e=>{dragged=id;e.dataTransfer.setData('text/plain',id);e.dataTransfer.effectAllowed='move';row.classList.add('mfv-dragging')});handle.addEventListener('dragend',()=>{dragged=null;for(const n of list.children)n.classList.remove('mfv-dragging','mfv-drop')});row.addEventListener('dragover',e=>{if(!dragged||dragged===id)return;e.preventDefault();e.dataTransfer.dropEffect='move';row.classList.add('mfv-drop')});row.addEventListener('dragleave',()=>row.classList.remove('mfv-drop'));row.addEventListener('drop',e=>{e.preventDefault();row.classList.remove('mfv-drop');if(dragged&&dragged!==id)onChange(move(courses,p,dragged,id));dragged=null});
 const label=el('label','mfv-row-label'),cb=el('input');cb.type='checkbox';cb.checked=!p.hidden.includes(id);cb.setAttribute('aria-label','הצגת '+title(c.title));cb.onchange=()=>onChange(hide(p,id,!cb.checked));const dot=el('span','mfv-dot');dot.style.background=color(c)||'#6938d3';label.append(cb,dot,el('span','mfv-name',title(c.title)));const arrows=el('div','mfv-arrows'),up=btn('↑',()=>onChange(move(courses,p,id,all[i-1].id)),'העלה '+title(c.title)),down=btn('↓',()=>onChange(move(courses,p,id,all[i+1].id)),'הורד '+title(c.title));up.disabled=i===0;down.disabled=i===all.length-1;arrows.append(up,down);row.append(handle,label,arrows);list.append(row)});
 if(!all.length)list.append(el('p','mfv-help','אין קורסים זמינים לעריכה. סנכרן תחילה.'));editor.append(list);const reset=el('div','mfv-reset');reset.append(btn('הצג את כל הקורסים',()=>onChange({...p,hidden:[]})),btn('איפוס סדר ותצוגה',()=>onChange(defaults())));editor.append(reset);wrap.append(editor);return wrap;
}
globalThis.MFCourseView={KEY,defaults,normalize,ordered,move,hide,apply,controls};
})();
