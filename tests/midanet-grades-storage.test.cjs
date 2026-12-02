'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../moodle-local/study-core.js'), 'utf8');
const clone = value => value === undefined ? undefined : JSON.parse(JSON.stringify(value));
function harness(seed = {}) {
  let stored = clone(seed);
  const local = {
    async get(keys) {return Object.fromEntries((typeof keys === 'string' ? [keys] : keys || Object.keys(stored)).map(key => [key,clone(stored[key])]));},
    async set(values) {stored = {...stored,...clone(values)};}
  };
  const context = vm.createContext({URL,Date,MFPlatform:{storage:{local}}});
  vm.runInContext(source, context);
  const S = context.MFStudy46;
  return {S,snapshot:()=>clone(stored),profile:account=>clone(S.forAccount(stored[S.KEY],account)),put:values=>local.set(values)};
}
const record = overrides => ({id:'mg_test',title:'קורס הדגמה פיקטיבי',courseCode:'000123',semester:'א',year:'תשפ״ז',grade:'0',credits:'2.5',status:'פורסם',attempt:'א',cid:null,...overrides});
const batch = overrides => ({records:[record()],label:'ציונים לדוגמה',...overrides});
const schedule = {lessons:[{id:'mn_test',title:'שיעור הדגמה',courseCode:'000123',semester:'א',weekday:1,time:'09:00',end:'10:30',room:'',lecturer:'',campus:'',cid:null}],startDate:'2026-11-30',endDate:'2027-02-01',label:'סמסטר הדגמה'};
const empty = {records:[],importedAt:0,label:''};

test('grade import/clear reject invalid accounts and never store a local grade batch', async () => {
  const h = harness();
  for (const key of [null,undefined,'','local','-1','1e3','1234567890123456']) {
    await assert.rejects(h.S.importMidanetGrades(key,batch()));
    await assert.rejects(h.S.clearMidanetGrades(key));
  }
  assert.deepEqual(h.snapshot(), {});
  await h.S.importMidanetGrades(101,batch());
  assert.equal(h.profile('101').midanetGrades.records[0].grade,'0');
  assert.deepEqual(h.profile(null).midanetGrades,empty);
});

test('grades are isolated by account and survive unrelated schedule, notes and theme saves', async () => {
  const h = harness();
  await h.S.importMidanetGrades('101',batch());
  await h.S.importMidanetGrades('202',batch({records:[record({id:'other',grade:'עבר'})]}));
  const before = h.profile('101').midanetGrades;
  await h.S.note('101','77','פתק הדגמה');
  await h.S.importMidanet('101',schedule);
  await h.S.lesson('101',{id:'personal',title:'שיעור אישי',repeat:'once',date:'2026-12-02',time:'12:00'});
  await h.S.change(s=>{s.mode='dark';});
  assert.deepEqual(h.profile('101').midanetGrades,before);
  assert.equal(h.profile('202').midanetGrades.records[0].grade,'עבר');
  assert.equal(h.profile('101').midanet.lessons.length,1);
});

test('reimport replaces only grades, preserving distinct attempts and collapsing exact duplicates', async () => {
  const h = harness();
  await h.S.importMidanet('101',schedule);
  await h.S.importMidanetGrades('101',batch({records:[record(),record({id:'duplicate'}),record({id:'attempt_b',attempt:'ב',grade:'90'})]}));
  assert.equal(h.profile('101').midanetGrades.records.length,2);
  await h.S.importMidanetGrades('101',batch({records:[record({id:'replacement',grade:'פטור',credits:null})]}));
  assert.equal(h.profile('101').midanetGrades.records.length,1);
  assert.equal(h.profile('101').midanetGrades.records[0].grade,'פטור');
  assert.equal(h.profile('101').midanet.lessons.length,1);
});

test('grade timestamp is generated internally and unrelated source/private data is dropped', async () => {
  const h = harness(), earliest = Date.now();
  await h.S.importMidanetGrades('101',batch({importedAt:1,rawWorkbook:'PRIVATE',records:[record({href:'https://example.invalid/private',cid:'999',nationalId:'PRIVATE-ID',source:'moodle',gpa:100})]}));
  const data = h.profile('101').midanetGrades;
  assert.ok(data.importedAt>=earliest && data.importedAt<=Date.now());
  assert.equal(data.records[0].cid,null);
  for (const key of ['href','nationalId','source','gpa']) assert.equal(Object.hasOwn(data.records[0],key),false);
  assert.ok(!JSON.stringify(data).includes('PRIVATE'));
});

test('malformed grade imports reject atomically instead of discarding existing data', async () => {
  const h = harness();
  await h.S.importMidanetGrades('101',batch());
  const before = h.snapshot();
  const badBatches = [
    batch({records:[]}), batch({records:Array(501).fill(record())}),
    batch({records:[record(),record({grade:'90'})]}),
    batch({records:[record({id:'bad id'})]}), batch({records:[record({title:''})]}),
    batch({records:[record({courseCode:'x'.repeat(65)})]}), batch({records:[record({grade:0})]}),
    batch({records:[record({grade:'x'.repeat(81)})]}), batch({records:[record({credits:0})]}),
    batch({records:[record({credits:'2+2'})]}), batch({records:[record({credits:'-1'})]}),
    batch({records:[record({credits:'1000'})]}), batch({label:'x'.repeat(121)})
  ];
  for (const value of badBatches) {await assert.rejects(h.S.importMidanetGrades('101',value));assert.deepEqual(h.snapshot(),before);}
});

test('grade deletion is scoped and never deletes schedule, notes or other accounts', async () => {
  const h = harness();
  await h.S.importMidanetGrades('101',batch());
  await h.S.importMidanetGrades('202',batch());
  await h.S.importMidanet('101',schedule);
  await h.S.note('101','42','לשמור');
  await h.S.clearMidanetGrades('101');
  assert.deepEqual(h.profile('101').midanetGrades,empty);
  assert.equal(h.profile('101').midanet.lessons.length,1);
  assert.equal(h.profile('101').notes['42'],'לשמור');
  assert.equal(h.profile('202').midanetGrades.records.length,1);
});

test('new backups round-trip grades; older backups normalize an empty grade batch', async () => {
  const h = harness();
  await h.S.importMidanetGrades('101',batch());
  await h.S.importMidanetGrades('202',batch({records:[record({id:'other',grade:'עבר'})]}));
  await h.S.importMidanet('101',schedule);
  const expected = h.profile('101').midanetGrades;
  const backup = clone(h.S.backup(h.snapshot(),'101'));
  await h.S.clearMidanetGrades('101');
  await h.put(h.S.restore(backup,'101',h.snapshot()));
  assert.deepEqual(h.profile('101').midanetGrades,expected);
  assert.equal(h.profile('101').midanet.lessons.length,1);
  const old = clone(backup); delete old.study.profile.midanetGrades;
  await h.put(h.S.restore(old,'101',h.snapshot()));
  assert.deepEqual(h.profile('101').midanetGrades,empty);
  assert.equal(h.profile('202').midanetGrades.records[0].grade,'עבר');
  assert.throws(()=>h.S.restore(backup,'202',h.snapshot()),/Account mismatch/);
});

test('malformed persisted batches fail closed and local profiles cannot restore grades', () => {
  const h = harness();
  const valid = {...batch(),importedAt:Date.now()};
  for (const invalid of [null,{...valid,importedAt:0},{...valid,records:[record({credits:'bogus'})]}])
    assert.deepEqual(clone(h.S.normalizeMidanetGrades(invalid)),empty);
  const data = h.S.normalize({profiles:{local:{midanetGrades:valid},'101':{midanetGrades:valid}}});
  assert.deepEqual(clone(data.profiles.local.midanetGrades),empty);
  assert.equal(data.profiles['101'].midanetGrades.records.length,1);
});

test('profile count limit reports failure without silently dropping a new grade import', async () => {
  const profiles = Object.fromEntries(Array.from({length:30},(_,i)=>[String(i+1),{}]));
  const h = harness({mfStudy46:{profiles}});
  await assert.rejects(h.S.importMidanetGrades('31',batch()));
  assert.equal(Object.keys(h.snapshot().mfStudy46.profiles).length,30);
  await h.S.importMidanetGrades('1',batch());
  assert.equal(h.profile('1').midanetGrades.records.length,1);
});
