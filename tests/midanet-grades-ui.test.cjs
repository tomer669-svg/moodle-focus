'use strict';
// Execute real handlers against a small element tree. These are privacy/state
// and asynchronous ordering tests, not browser rendering or layout claims.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const clone = value => value === undefined ? undefined : JSON.parse(JSON.stringify(value));
const source = name => fs.readFileSync(path.join(__dirname,'../moodle-local',name),'utf8');
const ACCOUNT = '101';
class Element {
  constructor(tag,className='',text) {this.tag=tag;this.className=className;this.children=[];this.attributes={};this.style={};this.value='';this.checked=this.disabled=false;if(text!=null)this.textContent=text;}
  set textContent(value) {this._text=String(value);this.children=[];}
  get textContent() {return (this._text||'')+this.children.map(child=>child.textContent).join('');}
  setAttribute(key,value) {this.attributes[key]=String(value);}
  append(...children) {this.children.push(...children);}
  replaceChildren(...children) {this._text='';this.children=children;}
  scrollIntoView() {}
  click() {if(!this.disabled)return this.onclick?.({preventDefault(){}});}
}
function deferred() {let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};}
const flush = async()=>{await Promise.resolve();await Promise.resolve();await Promise.resolve();};
const bytes = text=>new TextEncoder().encode(text).buffer;
const table = (title='קורס פיקטיבי',grade='87')=>'שם הקורס\tקוד קורס\tסמסטר\tציון\tנקודות זכות\tמועד\n'+title+'\t00123\tא\t'+grade+'\t2\tא';
function harness({demo=false,account=ACCOUNT}={}) {
  let stored={mfPopupCache4:{account}},cacheGate=null,writeGate=null;
  const writes=[],messages=[],openedTabs=[],refreshes=[],state={account,study46:null},main=new Element('main');
  const nodes=(tag,cls='',text)=>new Element(tag,cls,text);
  const local={
    async get(keys){if(keys==='mfPopupCache4'&&cacheGate){const gate=cacheGate;cacheGate=null;return gate.promise;}return Object.fromEntries((typeof keys==='string'?[keys]:keys).map(key=>[key,clone(stored[key])]));},
    async set(values){writes.push(clone(values));if(writeGate){const gate=writeGate;writeGate=null;gate.started.resolve();await gate.promise;}stored={...stored,...clone(values)};}
  };
  let context;
  function render(){main.replaceChildren();context.MFMidanetGradesUI.render();}
  context=vm.createContext({URL,Date,TextEncoder,TextDecoder,state,main,nodes,render,MF_DEMO:demo,
    MFPlatform:{storage:{local},tabs:{async create(options){openedTabs.push(clone(options));}}},chrome:{storage:{get(){throw Error('Real Chrome must not be used');}}},
    refresh:async force=>{refreshes.push(force);},
    document:{createTextNode:text=>nodes('#text','',text)},
    b(text,fn,cls='button'){const node=nodes('button',cls,text);node.onclick=fn;return node;},
    panel(title){const node=nodes('section','panel');node.append(nodes('h2','',title));return node;},
    stamp:value=>value.toISOString(),confirm:()=>true,status:(...values)=>messages.push(values),
    MFMidanetXlsx:{async parse(){throw Error('XLSX stub not configured');}}
  });
  for(const name of ['study-core.js','midanet-grades.js','midanet-grades-ui.js'])vm.runInContext(source(name),context,{filename:name});
  state.study46=context.MFStudy46.normalize(null);render();
  const walk=(node=main)=>[node,...node.children.flatMap(child=>walk(child))];
  const all=predicate=>walk().filter(predicate);
  const find=predicate=>{const matches=all(predicate);assert.equal(matches.length,1,'one matching element expected');return matches[0];};
  const label=text=>find(node=>node.attributes['aria-label']===text);
  const button=text=>find(node=>node.tag==='button'&&node.textContent===text);
  const byClass=name=>all(node=>node.className.split(' ').includes(name));
  function paste(text,preview=true){const input=label('טבלת הציונים');input.value=text;input.oninput();if(preview)button('תצוגה מקדימה של הציונים').click();}
  function upload(name,read,size=100){const input=label('בחירת קובץ ציונים');input.files=[{name,size,arrayBuffer:read}];return input.onchange();}
  function form(){const matches=byClass('midanet-grades-import-form');assert.equal(matches.length,1);return matches[0];}
  async function seed(account,title,grade='90'){
    const parsed=context.MFMidanetGrades.parse(table(title,grade));
    state.study46=await context.MFStudy46.importMidanetGrades(account,{records:parsed.records,label:'רשימה פרטית לדוגמה'});
    render();writes.length=0;
  }
  return {context,state,main,render,label,button,byClass,paste,upload,form,seed,writes,messages,openedTabs,refreshes,
    submit:()=>form().onsubmit({preventDefault(){}}),
    profile:account=>clone(context.MFStudy46.forAccount(stored.mfStudy46,account)),
    saved:()=>clone(stored),
    delayAccountRead(){const gate=deferred();cacheGate=gate;return gate;},
    delayNextWrite(){const gate=deferred();gate.started=deferred();writeGate=gate;return gate;},
    switchAccount(account){state.account=account;stored.mfPopupCache4.account=account;render();}
  };
}

test('an unidentified account can choose and preview local grades but cannot save them',async()=>{
  const h=harness({account:null});
  assert.equal(h.button('בחירת קובץ ציונים').disabled,false);
  assert.equal(h.label('טבלת הציונים').readOnly,false);
  let clicked=false;h.label('בחירת קובץ ציונים').onclick=()=>{clicked=true;};
  h.button('בחירת קובץ ציונים').click();assert.equal(clicked,true);
  h.paste(table('בדיקה מקומית','0'));
  assert.equal(h.byClass('midanet-grades-row').length,1);
  assert.equal(h.button('שמירת הציונים').disabled,true);
  await h.submit();
  assert.equal(h.writes.length,0);assert.match(h.main.textContent,/חשבון Moodle עדיין לא זוהה/);
  await h.upload('fictional.csv',async()=>bytes(table('תצוגת קובץ','פטור')));
  assert.match(h.byClass('midanet-grades-row')[0].textContent,/תצוגת קובץ/);
  assert.equal(h.button('שמירת הציונים').disabled,true);
  await h.submit();assert.equal(h.writes.length,0);
  assert.equal(h.profile(null).midanetGrades.records.length,0);
});

test('account recovery opens only Moodle and explicitly requests a fresh sync',async()=>{
  const h=harness({account:null});
  await h.button('פתיחת Moodle').click();
  await h.button('זיהוי החשבון מחדש').click();
  assert.deepEqual(h.openedTabs,[{url:'https://moodle.colman.ac.il/my/'}]);
  assert.deepEqual(h.refreshes,[true]);assert.equal(h.writes.length,0);
});

test('identifying an account invalidates an unbound preview instead of attaching it automatically',async()=>{
  const h=harness({account:null});h.paste(table('טיוטה ללא חשבון'));
  const oldForm=h.form();
  h.switchAccount(ACCOUNT);
  assert.equal(h.byClass('midanet-grades-row').length,0);
  assert.equal(h.label('טבלת הציונים').value,'');
  await oldForm.onsubmit({preventDefault(){}});assert.equal(h.writes.length,0);
  h.paste(table('אישור לחשבון המזוהה'));assert.equal(h.button('שמירת הציונים').disabled,false);
  await h.submit();
  assert.equal(h.profile(ACCOUNT).midanetGrades.records[0].title,'אישור לחשבון המזוהה');
  assert.equal(h.profile(null).midanetGrades.records.length,0);
});

test('saved private grades are absent from the tree until explicitly revealed and remask on return',async()=>{
  const h=harness();await h.seed(ACCOUNT,'שם קורס פרטי לדוגמה','73');
  assert.equal(h.byClass('midanet-grades-row').length,0);
  assert.ok(!h.main.textContent.includes('שם קורס פרטי לדוגמה'));
  assert.ok(!h.main.textContent.includes('רשימה פרטית לדוגמה'));
  h.button('חשיפת הציונים').click();
  assert.equal(h.byClass('midanet-grades-row').length,1);
  assert.match(h.main.textContent,/שם קורס פרטי לדוגמה/);
  h.context.MFMidanetGradesUI.hide();h.render();
  assert.equal(h.byClass('midanet-grades-row').length,0);
  assert.ok(!h.main.textContent.includes('שם קורס פרטי לדוגמה'));
});

test('visibility never transfers to another account',async()=>{
  const h=harness();await h.seed(ACCOUNT,'חשבון ראשון');await h.seed('202','חשבון שני');
  h.button('חשיפת הציונים').click();
  assert.match(h.main.textContent,/חשבון ראשון/);
  h.switchAccount('202');
  assert.equal(h.byClass('midanet-grades-row').length,0);
  assert.ok(!h.main.textContent.includes('חשבון ראשון'));
  assert.ok(!h.main.textContent.includes('חשבון שני'));
  h.button('חשיפת הציונים').click();assert.match(h.main.textContent,/חשבון שני/);
});

test('preview alone performs no write and explicit selection/save stores only chosen grades',async()=>{
  const h=harness();
  h.paste(table('אחד','0')+'\nשני\t00234\tא\tפטור\t\tא');
  assert.equal(h.writes.length,0);assert.equal(h.byClass('midanet-grades-row').length,2);
  const checkbox=h.label('ייבוא ציון: שני · 00234 · מועד א');checkbox.checked=false;checkbox.onchange();
  await h.submit();
  assert.equal(h.profile(ACCOUNT).midanetGrades.records.length,1);
  assert.equal(h.profile(ACCOUNT).midanetGrades.records[0].grade,'0');
  assert.equal(h.byClass('midanet-grades-row').length,0);
  assert.equal(h.messages.length,1);
});

test('a slow old file cannot replace a newer pasted preview or newer file',async()=>{
  const h=harness(),old=deferred();
  const pending=h.upload('old.csv',()=>old.promise);
  h.paste(table('הדבקה חדשה'));
  old.resolve(bytes(table('קובץ קודם')));await pending;
  assert.match(h.byClass('midanet-grades-row')[0].textContent,/הדבקה חדשה/);
  const other=deferred(),read=h.upload('earlier.csv',()=>other.promise);
  await h.upload('latest.csv',async()=>bytes(table('קובץ אחרון')));
  other.resolve(bytes(table('קובץ מוקדם')));await read;
  assert.match(h.byClass('midanet-grades-row')[0].textContent,/קובץ אחרון/);
  assert.equal(h.writes.length,0);
});

test('XLSX uses explicit grades mode and late result cannot replace example data',async()=>{
  const h=harness(),parsed=deferred(),modes=[];
  h.context.MFMidanetXlsx.parse=async(_bytes,mode)=>{modes.push(mode);return parsed.promise;};
  const pending=h.upload('grades.xlsx',async()=>new ArrayBuffer(8));await flush();
  assert.deepEqual(modes,['grades']);
  h.button('טען ציונים לדוגמה').click();
  const exampleText=h.label('טבלת הציונים').value;
  parsed.resolve(h.context.MFMidanetGrades.parse(table('נתון ישן')));await pending;
  assert.equal(h.label('טבלת הציונים').value,exampleText);
  assert.equal(h.byClass('midanet-grades-row').length,3);
});

test('late XLSX errors and results are ignored after a source or account change',async()=>{
  const h=harness(),parsed=deferred();
  h.context.MFMidanetXlsx.parse=async()=>parsed.promise;
  const pending=h.upload('old.xlsx',async()=>new ArrayBuffer(8));await flush();
  h.paste(table('מקור חדש'));parsed.reject(Error('old private error'));await pending;
  assert.match(h.byClass('midanet-grades-row')[0].textContent,/מקור חדש/);
  assert.ok(!h.main.textContent.includes('old private error'));
  const read=deferred(),other=h.upload('old.csv',()=>read.promise);
  h.switchAccount('202');read.resolve(bytes(table('מידע קודם')));await other;
  assert.equal(h.byClass('midanet-grades-row').length,0);
  assert.equal(h.label('טבלת הציונים').value,'');
});

test('rejected/oversized/invalid UTF-8 files clear the previous preview before reading',async()=>{
  const h=harness();
  for(const [name,size,contents] of [['old.xls',10,new ArrayBuffer(0)],['large.xlsx',2*1024*1024+1,new ArrayBuffer(0)],['bad.csv',10,new Uint8Array([255]).buffer]]){
    h.paste(table());let read=false;
    await h.upload(name,async()=>{read=true;return contents;},size);
    assert.equal(h.byClass('midanet-grades-import-form').length,0);
    assert.equal(h.byClass('midanet-grades-row').length,0);
    assert.equal(read,name==='bad.csv');
  }
  assert.equal(h.writes.length,0);
});

test('source or selection changes during account validation cancel the pending write',async()=>{
  const h=harness();h.paste(table('מקור ראשון'));
  const gate=h.delayAccountRead(),save=h.submit();
  h.paste(table('מקור חדש'));gate.resolve({mfPopupCache4:{account:ACCOUNT}});await save;
  assert.equal(h.writes.length,0);assert.match(h.byClass('midanet-grades-row')[0].textContent,/מקור חדש/);
  const second=h.delayAccountRead(),saving=h.submit();
  const checkbox=h.label('ייבוא ציון: מקור חדש · 00123 · מועד א');checkbox.checked=false;checkbox.onchange();
  second.resolve({mfPopupCache4:{account:ACCOUNT}});await saving;
  assert.equal(h.writes.length,0);assert.equal(h.button('שמירת הציונים').disabled,true);
  checkbox.checked=true;checkbox.onchange();assert.equal(h.button('שמירת הציונים').disabled,false);
});

test('detached forms and account changes cannot write to either account',async()=>{
  const h=harness();h.paste(table('ראשון'));const oldForm=h.form();h.paste(table('שני'));
  await oldForm.onsubmit({preventDefault(){}});assert.equal(h.writes.length,0);
  const gate=h.delayAccountRead(),save=h.submit();h.switchAccount('202');
  gate.resolve({mfPopupCache4:{account:ACCOUNT}});await save;
  assert.equal(h.writes.length,0);assert.equal(h.profile(ACCOUNT).midanetGrades.records.length,0);
  assert.equal(h.profile('202').midanetGrades.records.length,0);
});

test('source changes after an authorized write starts keep the newer preview and suppress stale success',async()=>{
  const h=harness();h.paste(table('נשמר לפי הבקשה'));const gate=h.delayNextWrite(),save=h.submit();
  await gate.started.promise;assert.equal(h.writes.length,1);
  h.paste(table('תצוגה חדשה'));gate.resolve();await save;
  assert.equal(h.profile(ACCOUNT).midanetGrades.records[0].title,'נשמר לפי הבקשה');
  assert.match(h.byClass('midanet-grades-row')[0].textContent,/תצוגה חדשה/);
  assert.equal(h.messages.length,0);
});

test('navigation hide cancels reads and removes unsaved private drafts',async()=>{
  const h=harness(),read=deferred();
  const pending=h.upload('pending.csv',()=>read.promise);h.context.MFMidanetGradesUI.hide();h.render();
  read.resolve(bytes(table('טיוטה פרטית')));await pending;
  assert.equal(h.byClass('midanet-grades-row').length,0);assert.equal(h.label('טבלת הציונים').value,'');
});

test('delete is scoped to displayed account and rechecks after its asynchronous account read',async()=>{
  const h=harness();await h.seed(ACCOUNT,'ראשון');await h.seed('202','שני');
  const oldDelete=h.button('מחיקת הציונים המיובאים');h.switchAccount('202');await oldDelete.click();
  assert.equal(h.writes.length,0);assert.equal(h.profile(ACCOUNT).midanetGrades.records.length,1);assert.equal(h.profile('202').midanetGrades.records.length,1);
  const gate=h.delayAccountRead(),deleting=h.button('מחיקת הציונים המיובאים').click();h.switchAccount(ACCOUNT);
  gate.resolve({mfPopupCache4:{account:'202'}});await deleting;
  assert.equal(h.writes.length,0);
  await h.button('מחיקת הציונים המיובאים').click();
  assert.equal(h.profile(ACCOUNT).midanetGrades.records.length,0);assert.equal(h.profile('202').midanetGrades.records.length,1);
});

test('demo forbids real input but can save its fictional example through memory platform',async()=>{
  const h=harness({demo:true});
  assert.equal(h.button('בחירת קובץ ציונים').disabled,true);assert.equal(h.label('טבלת הציונים').readOnly,true);
  let read=false;await h.upload('private.csv',async()=>{read=true;return bytes(table('פרטי'));});assert.equal(read,false);
  h.paste(table('פרטי'),false);assert.equal(h.label('טבלת הציונים').value,'');
  h.button('טען ציונים לדוגמה').click();assert.equal(h.byClass('midanet-grades-row').length,3);
  await h.submit();
  assert.deepEqual(h.profile(ACCOUNT).midanetGrades.records.map(record=>record.grade),['87','0','פטור']);
  assert.equal(h.byClass('midanet-grades-row').length,0);
});

test('XLSX preview cannot be cleared by an empty text-preview button',async()=>{
  const h=harness();h.context.MFMidanetXlsx.parse=async()=>h.context.MFMidanetGrades.parse(table());
  await h.upload('grades.xlsx',async()=>new ArrayBuffer(8));
  assert.equal(h.button('תצוגה מקדימה של הציונים').disabled,true);
  h.button('תצוגה מקדימה של הציונים').click();assert.equal(h.byClass('midanet-grades-row').length,1);
});
