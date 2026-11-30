'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const context = vm.createContext({TextEncoder});
vm.runInContext(fs.readFileSync(path.join(__dirname, '../moodle-local/midanet-import.js'), 'utf8'), context);
const parse = text => JSON.parse(JSON.stringify(context.MFMidanetImport.parse(text)));
const basicHeader = 'שם הקורס\tקוד קורס\tיום ושעות';
const basicRow = 'למידה לדוגמה\t0012345\tיום ראשון 14:00 - 15:30';
const table = rows => basicHeader + '\n' + rows.join('\n');

test('observed Hebrew headings, fictional fixture, external codes and allowlisted fields', () => {
  const result = parse(fs.readFileSync(path.join(__dirname, 'fixtures/midanet-schedule.tsv'), 'utf8'));
  assert.equal(result.lessons.length, 2);
  assert.equal(result.sourceRows, 2);
  assert.equal(result.lessons[0].courseCode, '0012345');
  assert.equal(result.lessons[0].cid, null);
  assert.equal(result.lessons[0].weekday, 0);
  assert.equal(result.lessons[0].time, '14:00');
  assert.equal(result.lessons[0].room, 'א101');
  assert.deepEqual(result.issues, []);
  assert.deepEqual(Object.keys(result.lessons[0]).sort(), ['id','title','courseCode','semester','weekday','time','end','room','lecturer','campus','cid'].sort());
});

test('BOM, RTL control characters, CRLF, reordered headings and leading-zero codes', () => {
  const result = parse('\ufeff\u200fקוד קורס\tיום ושעות\tשם הקורס\r\n000007\t\u202bיום ג׳ 8:05–9:35\u202c\tשיעור א\r\n');
  assert.equal(result.lessons[0].courseCode, '000007');
  assert.equal(result.lessons[0].weekday, 2);
  assert.equal(result.lessons[0].time, '08:05');
});

test('CSV with comma, escaped quotes and multiple meeting lines in a quoted cell', () => {
  const result = parse('שם הקורס,קוד קורס,יום ושעות,שם המרצה\n"שיעור, ""לדוגמה""",X-001,"יום שני 10:00 - 11:00\nיום חמישי 12:30 - 14:00","ד""ר דוגמה"');
  assert.equal(result.lessons.length, 2);
  assert.equal(result.lessons[0].title, 'שיעור, "לדוגמה"');
  assert.equal(result.lessons[0].lecturer, 'ד"ר דוגמה');
  assert.deepEqual(result.lessons.map(x => x.weekday), [1,4]);
  assert.equal(result.sourceRows, 1);
});

test('semicolon CSV and separate day/start/end fields', () => {
  const result = parse('Course code;Course name;Day;Start time;End time;Room\nAB-02;Example;Friday;9:00;10:30;B1');
  assert.equal(result.lessons[0].weekday, 5);
  assert.equal(result.lessons[0].time, '09:00');
  assert.deepEqual(result.issues, []);
});

test('preamble and repeated headings are ignored, unknown personal columns are discarded', () => {
  const header = basicHeader + '\tתעודת זהות\tכתובת דואר';
  const result = parse('דוח לדוגמה\n' + header + '\n' + basicRow + '\tPRIVATE-ID\tprivate@example.invalid\n' + header);
  assert.equal(result.sourceRows, 1);
  assert.equal(result.lessons.length, 1);
  assert.ok(!JSON.stringify(result).includes('PRIVATE'));
  assert.ok(!JSON.stringify(result).includes('example.invalid'));
});

test('identical rows deduplicate and ids remain stable after row reordering', () => {
  const second = 'למידה נוספת\tX02\tיום רביעי 10:00 - 11:00';
  const a = parse(table([basicRow, second, basicRow]));
  const b = parse(table([second, basicRow]));
  assert.equal(a.lessons.length, 2);
  assert.equal(a.duplicateCount, 1);
  assert.equal(a.lessons[0].id, b.lessons[1].id);
  assert.match(a.lessons[0].id, /^[a-zA-Z0-9_-]+$/);
});

test('reversed combined RTL range has an explicit review warning', () => {
  const result = parse(table(['בדיקה\tX03\tיום ראשון 15:30 - 14:00']));
  assert.equal(result.lessons[0].time, '14:00');
  assert.equal(result.lessons[0].end, '15:30');
  assert.equal(result.issues[0].level, 'warning');
  assert.equal(result.issues[0].row, 2);
});

test('separately labelled start/end fields never silently reverse', () => {
  const result = parse('שם הקורס\tקוד קורס\tיום\tשעת התחלה\tשעת סיום\nבדיקה\tX03\tא\t15:30\t14:00');
  assert.equal(result.lessons.length, 0);
  assert.equal(result.issues[0].level, 'error');
});

test('invalid/overnight/ambiguous date-like rows are excluded with useful row numbers', () => {
  const result = parse(table([
    'בדיקה\t1\tיום ראשון 24:00 - 25:00',
    'בדיקה\t2\tיום ראשון 23:00 - 01:00',
    'בדיקה\t3\t02/12/2026 14:00 - 15:30',
    'בדיקה\t4\tיום ראשון 14:00 - 15:30 ויום שני 10:00 - 11:30',
    'בדיקה\t5\tיום ראשון 14:99 - 15:30',
    'בדיקה\t6\tיום ראשון 14:00 - 14:00',
    basicRow
  ]));
  assert.equal(result.lessons.length, 1);
  assert.deepEqual(result.issues.map(x => x.row), [2,3,4,5,6,7]);
  assert.ok(result.issues.every(x => x.level === 'error'));
});

test('one invalid group excludes the entire multi-line source row', () => {
  const result = parse('שם הקורס,קוד קורס,יום ושעות\nבדיקה,1,"יום ראשון 14:00 - 15:30\nזמן לא ידוע"');
  assert.equal(result.lessons.length, 0);
  assert.equal(result.sourceRows, 1);
  assert.equal(result.issues.length, 1);
});

test('grades tables, missing required headers, and duplicate aliases are rejected', () => {
  assert.throws(() => parse('שם הקורס\tקוד קורס\tציון\nקורס\t1\t80'), /לא זוהתה/);
  assert.throws(() => parse('קורס\tיום\nדוגמה\tראשון'), /לא זוהתה/);
  assert.throws(() => parse(basicHeader + '\tCourse name\n' + basicRow + '\tRepeated'), /לא זוהתה/);
});

test('HTML and binary inputs get copy-from-Excel guidance', () => {
  for (const value of ['<html><table></table></html>', '<!DOCTYPE html><html></html>', '<?xml version="1.0"?><Workbook/>', 'PK\x03\x04bytes', 'a\u0000b'])
    assert.throws(() => parse(value), /אקסל/);
});

test('formula-like and HTML-looking title values stay inert strings', () => {
  const result = parse(table([
    '=HYPERLINK("https://example.invalid")\t001\tיום ראשון 14:00 - 15:30',
    '<img src=x onerror=alert(1)>\t002\tיום שני 14:00 - 15:30'
  ]));
  assert.equal(result.lessons.length, 2);
  assert.match(result.lessons[0].title, /^=HYPERLINK/);
  assert.match(result.lessons[1].title, /^<img/);
});

test('malformed rows and missing values are excluded rather than truncated', () => {
  const result = parse(table([basicRow + '\tEXTRA', '\t001\tיום ראשון 14:00 - 15:30', 'א'.repeat(251) + '\t001\tיום ראשון 14:00 - 15:30']));
  assert.equal(result.lessons.length, 0);
  assert.equal(result.issues.length, 3);
  assert.ok(!JSON.stringify(result).includes('EXTRA'));
});

test('input, row, and output limits fail the whole parse', () => {
  assert.throws(() => parse('א'.repeat(524289)), /1 MB/);
  assert.throws(() => parse(table(Array(1000).fill(basicRow))), /1,000/);
  assert.throws(() => parse(table(Array.from({length:501}, (_, i) => 'קורס ' + i + '\t' + i + '\tיום ראשון 14:00 - 15:30'))), /500/);
});

test('campus length matches the storage validator without silent truncation', () => {
  const prefix = basicHeader + '\tאתר\n' + basicRow + '\t';
  assert.equal(parse(prefix + 'א'.repeat(120)).lessons.length, 1);
  const long = parse(prefix + 'א'.repeat(121));
  assert.equal(long.lessons.length, 0);
  assert.equal(long.issues[0].level, 'error');
});

test('empty input and unmatched CSV quotes are rejected', () => {
  assert.throws(() => parse('  '), /להדביק/);
  assert.throws(() => parse('שם הקורס,קוד קורס,יום ושעות\n"broken,001,יום ראשון 14:00 - 15:30'), /לא זוהתה|מרכאות/);
});
