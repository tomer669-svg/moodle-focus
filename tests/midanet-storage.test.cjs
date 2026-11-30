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
    async get(keys) {
      const selected = typeof keys === 'string' ? [keys] : keys || Object.keys(stored);
      return Object.fromEntries(selected.map(key => [key, clone(stored[key])]));
    },
    async set(values) { stored = {...stored, ...clone(values)}; },
  };
  const context = vm.createContext({URL, Date, console, MFPlatform: {storage: {local}}});
  vm.runInContext(source, context, {filename: 'study-core.js'});
  const S = context.MFStudy46;
  return {S, snapshot: () => clone(stored), profile: account => clone(S.forAccount(stored[S.KEY], account))};
}

function lesson(overrides = {}) {
  return {id: 'midanet-fictional-1', title: 'קורס בדיקה פיקטיבי', courseCode: '001234-1',
    semester: 'א', weekday: 1, time: '09:00', end: '10:30', room: 'חדר הדגמה',
    lecturer: 'מרצה לדוגמה', campus: 'קמפוס הדגמה', cid: null, ...overrides};
}
function batch(overrides = {}) {
  return {lessons: [lesson()], startDate: '2026-11-30', endDate: '2027-02-01', label: 'סמסטר לדוגמה', ...overrides};
}
const date = value => new Date(value + 'T12:00:00');
const empty = {lessons: [], startDate: '', endDate: '', importedAt: 0, label: ''};

test('import requires a numeric Moodle account and never writes to local', async () => {
  const {S, snapshot} = harness();
  for (const account of [null, undefined, '', 'local', '1e3', '-1', '1234567890123456']) {
    await assert.rejects(S.importMidanet(account, batch()));
    await assert.rejects(S.clearMidanet(account));
  }
  assert.deepEqual(snapshot(), {});
  await S.importMidanet(123, batch());
  assert.equal(snapshot()[S.KEY].profiles['123'].midanet.lessons.length, 1);
});

test('imports are isolated by account and survive unrelated profile and theme saves', async () => {
  const {S, profile} = harness();
  await S.importMidanet('101', batch());
  await S.importMidanet('202', batch({label: 'חשבון שני', lessons: [lesson({id: 'second', title: 'קורס חשבון אחר'})]}));
  const imported = profile('101').midanet;
  await S.note('101', '77', 'פתק שנשמר לאחר הייבוא');
  await S.lesson('101', {id: 'personal-1', title: 'שיעור אישי', repeat: 'once', date: '2026-11-30', time: '11:00'});
  await S.setDone('101', 'https://moodle.colman.ac.il/mod/resource/view.php?id=42', true);
  await S.change(value => { value.mode = 'dark'; });
  assert.deepEqual(profile('101').midanet, imported);
  assert.equal(profile('101').notes['77'], 'פתק שנשמר לאחר הייבוא');
  assert.equal(profile('101').lessons.length, 1);
  assert.equal(profile('202').midanet.lessons[0].title, 'קורס חשבון אחר');
  assert.deepEqual(profile(null).midanet, empty);
});

test('reimport replaces only imported schedule and exact duplicate meetings collapse', async () => {
  const {S, profile} = harness();
  await S.lesson('101', {id: 'personal-1', title: 'אישי', repeat: 'weekly', weekday: 2, time: '12:00'});
  const duplicate = lesson({id: 'duplicate-id'});
  await S.importMidanet('101', batch({lessons: [lesson(), duplicate]}));
  assert.equal(profile('101').midanet.lessons.length, 1);
  await S.importMidanet('101', batch({lessons: [lesson(), duplicate]}));
  assert.equal(profile('101').midanet.lessons.length, 1);
  await S.importMidanet('101', batch({lessons: [lesson({id: 'new-id', weekday: 3, time: '13:00', end: '14:30'})]}));
  assert.equal(profile('101').midanet.lessons.length, 1);
  assert.equal(profile('101').midanet.lessons[0].weekday, 3);
  assert.equal(profile('101').lessons.length, 1);
});

test('duplicate ids with conflicting content reject atomically', async () => {
  const {S, snapshot} = harness();
  await S.importMidanet('101', batch());
  const before = snapshot();
  await assert.rejects(S.importMidanet('101', batch({lessons: [lesson(), lesson({title: 'פרטים אחרים'})]})));
  assert.deepEqual(snapshot(), before);
});

test('import timestamp is generated internally and external links/source/associations are not stored', async () => {
  const {S, profile} = harness();
  const earliest = Date.now();
  await S.importMidanet('101', batch({importedAt: 1, lessons: [lesson({
    href: 'https://example.invalid/private?token=secret', source: 'moodle', cid: '999', secret: 'discard',
  })]}));
  const imported = profile('101').midanet;
  assert.ok(imported.importedAt >= earliest && imported.importedAt <= Date.now());
  assert.equal(imported.lessons[0].cid, null);
  for (const key of ['href', 'source', 'secret']) assert.equal(Object.hasOwn(imported.lessons[0], key), false);
  const scheduled = S.scheduleFor(profile('101'), [], date('2026-11-30'))[0];
  assert.equal(scheduled.source, 'midanet');
  assert.equal(scheduled.href, '');
  assert.equal(scheduled.importedAt, imported.importedAt);
});

test('weekly imported classes occur only on their weekday within inclusive term bounds', async () => {
  const {S, profile} = harness();
  await S.importMidanet('101', batch());
  const p = profile('101');
  for (const [day, expected] of [
    ['2026-11-23', 0], ['2026-11-30', 1], ['2026-12-01', 0],
    ['2027-01-25', 1], ['2027-02-01', 1], ['2027-02-08', 0],
  ]) {
    const items = S.scheduleFor(p, [], date(day));
    assert.equal(items.length, expected, day);
    if (expected) assert.equal(items[0].day, day);
  }
});

test('imported schedule coexists with personal and Moodle events and keeps chronological order', async () => {
  const {S, profile} = harness();
  await S.importMidanet('101', batch());
  await S.lesson('101', {id: 'personal-1', title: 'פגישה אישית', repeat: 'once', date: '2026-11-30', time: '08:00'});
  const event = {title: 'מפגש זום · 12:00', type: 'zoom', date: date('2026-11-30').toISOString(), href: 'https://moodle.colman.ac.il/mod/zoom/view.php?id=55'};
  const items = clone(S.scheduleFor(profile('101'), [event, event], date('2026-11-30')));
  assert.deepEqual(items.map(item => item.source), ['personal', 'midanet', 'moodle']);
  assert.deepEqual(items.map(item => item.time), ['08:00', '09:00', '12:00']);
});

test('malformed imports and excessive input reject without changing existing data', async () => {
  const {S, snapshot} = harness();
  await S.importMidanet('101', batch());
  const before = snapshot();
  const invalid = [
    null, [], {}, batch({lessons: []}), batch({lessons: [lesson(), null]}),
    batch({startDate: '2026-02-30'}), batch({endDate: '2026-11-01'}), batch({endDate: '2029-12-01'}),
    batch({lessons: [lesson({weekday: 7})]}), batch({lessons: [lesson({weekday: '1'})]}),
    batch({lessons: [lesson({time: '9:00'})]}), batch({lessons: [lesson({time: '24:00'})]}),
    batch({lessons: [lesson({end: '09:00'})]}), batch({lessons: [lesson({end: ''})]}),
    batch({lessons: [lesson({id: '../bad'})]}), batch({lessons: [lesson({title: ''})]}),
    batch({lessons: [lesson({title: 'x'.repeat(251)})]}), batch({lessons: [lesson({semester: {bad: true}})]}),
    batch({label: 'x'.repeat(121)}), batch({lessons: Array.from({length: 501}, (_, i) => lesson({id: 'row-' + i, title: 'קורס ' + i}))}),
  ];
  for (const value of invalid) {
    await assert.rejects(S.importMidanet('101', value));
    assert.deepEqual(snapshot(), before);
  }
});

test('the 500-meeting limit accepts its boundary without truncation', async () => {
  const {S, profile} = harness();
  const lessons = Array.from({length: 500}, (_, i) => lesson({id: 'row-' + i, title: 'קורס בדיקה ' + i}));
  await S.importMidanet('101', batch({lessons}));
  assert.equal(profile('101').midanet.lessons.length, 500);
});

test('defensive normalization discards an invalid batch in full and strips local-account imports', () => {
  const {S} = harness();
  const good = batch({importedAt: Date.now()});
  const bad = {...good, lessons: [lesson(), lesson({id: 'bad-time', end: '00:00'})]};
  assert.deepEqual(clone(S.normalizeMidanet(undefined)), empty);
  assert.deepEqual(clone(S.normalizeMidanet(bad)), empty);
  assert.deepEqual(clone(S.normalizeMidanet({...good, importedAt: NaN})), empty);
  assert.deepEqual(clone(S.normalize({profiles: {local: {midanet: good}, '101': {midanet: bad}}}).profiles.local.midanet), empty);
  assert.deepEqual(clone(S.normalize({profiles: {'101': {midanet: bad}}}).profiles['101'].midanet), empty);
});

test('backup round-trip retains imported schedule; old backups restore to an empty import', async () => {
  const {S, snapshot, profile} = harness();
  await S.importMidanet('101', batch());
  await S.importMidanet('202', batch({label: 'חשבון שני'}));
  const saved = snapshot();
  const backup = clone(S.backup(saved, '101'));
  const restored = clone(S.restore(backup, '101', saved));
  assert.deepEqual(clone(S.forAccount(restored[S.KEY], '101').midanet.lessons.map(item => item.id)), ['midanet-fictional-1']);
  assert.deepEqual(clone(S.forAccount(restored[S.KEY], '101').midanet), profile('101').midanet);
  assert.deepEqual(clone(S.forAccount(restored[S.KEY], '202').midanet), profile('202').midanet);
  delete backup.study.profile.midanet;
  const oldRestored = S.restore(backup, '101', saved);
  assert.deepEqual(clone(S.forAccount(oldRestored[S.KEY], '101').midanet), empty);
  assert.throws(() => S.restore(backup, '202', saved), /Account mismatch/);
});

test('restoring a local backup cannot introduce imported academic data', () => {
  const {S} = harness();
  const backup = clone(S.backup({}, null));
  backup.study.profile.midanet = batch({importedAt: Date.now()});
  const restored = S.restore(backup, null, {});
  assert.deepEqual(clone(restored[S.KEY].profiles.local.midanet), empty);
});

test('clear removes only this account import and preserves its personal work and other accounts', async () => {
  const {S, profile} = harness();
  await S.importMidanet('101', batch());
  await S.importMidanet('202', batch({label: 'חשבון שני'}));
  await S.note('101', '77', 'פתק אישי');
  await S.lesson('101', {id: 'personal-1', title: 'אישי', repeat: 'weekly', weekday: 2, time: '12:00'});
  const other = profile('202');
  await S.clearMidanet('101');
  assert.deepEqual(profile('101').midanet, empty);
  assert.equal(profile('101').notes['77'], 'פתק אישי');
  assert.equal(profile('101').lessons.length, 1);
  assert.deepEqual(profile('202'), other);
});

test('a full account store reports an error instead of silently discarding a new import', async () => {
  const profiles = Object.fromEntries(Array.from({length: 30}, (_, i) => [String(i + 1), {}]));
  const {S, snapshot} = harness({mfStudy46: {profiles}});
  const before = snapshot();
  await assert.rejects(S.importMidanet('31', batch()));
  assert.deepEqual(snapshot(), before);
  await S.importMidanet('1', batch());
  assert.equal(snapshot()[S.KEY].profiles['1'].midanet.lessons.length, 1);
});
