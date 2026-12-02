(() => {
'use strict';
// Entirely fictional data and an in-memory store. This script is loaded only in demo.html.
const origin='https://moodle.colman.ac.il', account='999999999999999';
const clone=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));
const date=(offset,h=23,m=59)=>{const d=new Date();d.setDate(d.getDate()+offset);d.setHours(h,m,0,0);return d};
const day=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const makeHref=(type,id)=>origin+(type==='course'?'/course/view.php':'/mod/'+type+'/view.php')+'?id='+id;
function fixture(){
 const titles=['קורס לדוגמה 01','קורס לדוגמה 02','קורס לדוגמה 03','קורס לדוגמה 04','קורס לדוגמה 05','קורס לדוגמה 06'];
 const courses=titles.map((title,i)=>{
  const id=String(990001+i),aId=990100+i*10;
  const assignment=(n,offset,done=false)=>({title:'מטלה לדוגמה '+(i+1)+'.'+n,href:makeHref('assign',aId+n),type:'assign',date:date(offset).toISOString(),done,statusKnown:true,status:done?'submitted':'pending',modified:done?date(-1,10,30).toISOString():null,checkedAt:Date.now(),source:'demo'});
  const resources=['מצגת מבוא','סיכום שיעור','הקלטה לדוגמה','תרגול וחזרה'].map((t,n)=>({title:t+' · '+(i+1),href:makeHref(n===2?'zoom':'resource',990500+i*10+n),type:n===2?'zoom':'resource',cid:id,unit:n<2?'יחידה 1':'יחידה 2'}));
  return {id,title,href:makeHref('course',id),official:[70,45,85,30,100,55][i],info:{tracked:{total:10,done:[7,4,8,3,10,5][i]},assignments:[assignment(1,i+1),assignment(2,-2,true)],exams:[{title:'בחינה לדוגמה '+(i+1),href:makeHref('quiz',990800+i),type:'quiz',exam:true,date:date(10+i,9).toISOString()}],resources}};
 });
 const events=[{title:'מפגש זום לדוגמה · 10:00',href:makeHref('zoom',990901),type:'zoom',cid:courses[0].id,date:date(0,10).toISOString(),raw:'10:00',done:false},{title:'מפגש זום לדוגמה · 12:30',href:makeHref('zoom',990902),type:'zoom',cid:courses[1].id,date:date(1,12,30).toISOString(),raw:'12:30',done:false}];
 const first=courses[0].info.resources[0],second=courses[1].info.resources[1];
 return {
  mfPopupCache4:{courses,events,account,at:Date.now(),partial:false},mfSyncState41:{phase:'ready',at:Date.now()},
  mfTheme42:{background:'#F6F6FA',colors:{'990001':'#6938D3','990002':'#087B78','990003':'#2563EB','990004':'#B45309','990005':'#15803D','990006':'#BE185D'}},
  mfCourseView43:{order:[],hidden:[],size:'medium',details:true},
  mfPersonal4:[{id:'demo-task-1',title:'לחזור על חומר לדוגמה',date:day(date(0)),done:false},{id:'demo-task-2',title:'להכין סיכום לדוגמה',date:day(date(2)),done:false},{id:'demo-task-3',title:'לקרוא את ההנחיות',date:day(date(-1)),done:true}],
  mfLocalMarks41:{},mfFocusEnabled47:true,mfPreferencesV3:{enabled:true,catalog:[]},
  mfStudy46:{mode:'light',notify:false,profiles:{[account]:{notes:{[courses[0].id]:'פתק לדוגמה: לחזור על המצגת ולתרגל לפני המפגש.'},done:{[first.href]:true},pins:{[second.href]:second},lessons:[{id:'demo-lesson',title:'שיעור אישי לדוגמה',cid:courses[2].id,repeat:'once',date:day(date(0)),weekday:null,time:'15:00',end:'16:30',room:'כיתה לדוגמה',href:''}],midanetGrades:{label:'ציונים פיקטיביים לדוגמה',importedAt:Date.now(),records:[{id:'demo-grade-1',title:'חשיבה יצירתית לדוגמה',courseCode:'009101',semester:'א',year:'שנת הדגמה',grade:'87',credits:'2',status:'',attempt:'א',cid:null},{id:'demo-grade-2',title:'מבוא לנתונים לדוגמה',courseCode:'009102',semester:'א',year:'שנת הדגמה',grade:'0',credits:'3',status:'',attempt:'א',cid:null},{id:'demo-grade-3',title:'סדנת למידה לדוגמה',courseCode:'009103',semester:'א',year:'שנת הדגמה',grade:'פטור',credits:null,status:'פטור לדוגמה',attempt:'',cid:null}]},midanet:{label:'מערכת שעות לדוגמה',startDate:day(date(-7)),endDate:day(date(90)),importedAt:Date.now(),lessons:[{id:'demo-midanet-1',title:'חשיבה יצירתית לדוגמה',courseCode:'009101',semester:'א',weekday:date(0).getDay(),time:'09:00',end:'10:30',room:'א101',lecturer:'מרצה לדוגמה',campus:'קמפוס לדוגמה',cid:null},{id:'demo-midanet-2',title:'מבוא לנתונים לדוגמה',courseCode:'009102',semester:'א',weekday:date(1).getDay(),time:'11:00',end:'12:30',room:'ב202',lecturer:'מרצה לדוגמה',campus:'קמפוס לדוגמה',cid:null}]}}}}
 };
}
function memory(seed){
 const data=clone(seed),listeners=new Set();
 return {local:{async get(keys){const ks=keys==null?Object.keys(data):typeof keys==='string'?[keys]:Array.isArray(keys)?keys:Object.keys(keys);const out={};for(const key of ks)if(Object.prototype.hasOwnProperty.call(data,key))out[key]=clone(data[key]);else if(keys&&typeof keys==='object'&&!Array.isArray(keys))out[key]=clone(keys[key]);return out},
 async set(values){const changes={};for(const [k,v] of Object.entries(values)){const before=clone(data[k]);data[k]=clone(v);if(JSON.stringify(before)!==JSON.stringify(v))changes[k]={oldValue:before,newValue:clone(v)}}if(Object.keys(changes).length)Promise.resolve().then(()=>{for(const fn of [...listeners])try{fn(clone(changes),'local')}catch(e){console.warn('Demo listener',e)}})}},
 onChanged:{addListener:fn=>listeners.add(fn),removeListener:fn=>listeners.delete(fn)}};
}
const storage=memory(fixture());
globalThis.MF_DEMO=true;
globalThis.MFPlatform=Object.freeze({storage,runtime:{async sendMessage(){return {ok:true,simulated:true}}},permissions:{async request(){return false}},tabs:{async create(){throw Error('External navigation is disabled in demo')}}});
globalThis.MFDemo47=Object.freeze({fixture,memory,account});
})();