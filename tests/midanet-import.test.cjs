'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const context = vm.createContext({TextEncoder});
vm.runInContext(fs.readFileSync(path.join(__dirname, '../moodle-local/midanet-import.js'), 'utf8'), context);
const parse = text => JSON.parse(JSON.stringify(context.MFMidanetImport.parse(text)));
const parseRows = rows => JSON.parse(JSON.stringify(context.MFMidanetImport.parseRows(rows)));
const columnMap = cells => JSON.parse(JSON.stringify(context.MFMidanetImport.columnMap(cells)));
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

const exportHeader = ['סמסטר','קוד נושא','שם נושא','סוג מקצוע','מרצה','יום','מ-שעה','עד-שעה','חדר','אתר'];
const exportRow = ['א','000271','מעבדת רעיונות לדוגמה','סדנה לדוגמה','מרצה לדוגמה','ראשון','09:00','10:30','א101','קמפוס לדוגמה'];

test('official export header aliases and wider preamble work for pasted table', () => {
  const preamble = ['דוח מערכת שעות לדוגמה', ...Array(10).fill('')];
  const text = [preamble, exportHeader, exportRow].map(row => row.join('\t')).join('\n');
  const result = parse(text);
  assert.equal(result.lessons.length, 1);
  assert.equal(result.sourceRows, 1);
  assert.deepEqual(result.issues, []);
  assert.equal(result.lessons[0].title, 'מעבדת רעיונות לדוגמה');
  assert.equal(result.lessons[0].courseCode, '000271');
  assert.equal(result.lessons[0].weekday, 0);
  assert.equal(result.lessons[0].time, '09:00');
  assert.equal(result.lessons[0].end, '10:30');
  assert.equal(result.lessons[0].lecturer, 'מרצה לדוגמה');
  assert.ok(!JSON.stringify(result).includes('סדנה לדוגמה'));
});

test('exported column map shares exact aliases with the typed spreadsheet adapter', () => {
  assert.deepEqual(columnMap(exportHeader), {semester:0,courseCode:1,title:2,lecturer:4,weekday:5,time:6,end:7,room:8,campus:9});
  assert.equal(columnMap(['סמסטר','שם נושא','קוד נושא','ציון']), null);
  assert.equal(columnMap([...exportHeader, 'שם הקורס']), null);
  assert.equal(columnMap(null), null);
  assert.equal(columnMap([9, ...exportHeader]), null);
});

test('typed spreadsheet rows preserve physical row numbers and annual labels', () => {
  const yearly = [...exportRow]; yearly[0] = 'שנתי א'; yearly[1] = '000272'; yearly[5] = 'רביעי';
  const invalid = [...exportRow]; invalid[5] = 'מועד לא ידוע';
  const rows = [
    {cells:['דוח לדוגמה', ...Array(10).fill('')],row:1},
    {cells:exportHeader,row:2},
    {cells:exportRow,row:3},
    {cells:yearly,row:4},
    {cells:invalid,row:9}
  ];
  const result = parseRows(rows);
  assert.equal(result.lessons.length, 2);
  assert.equal(result.sourceRows, 3);
  assert.equal(result.lessons[1].semester, 'שנתי א');
  assert.equal(result.lessons[1].weekday, 3);
  assert.equal(result.issues[0].row, 9);
  assert.equal(result.issues[0].level, 'error');
  const pasted = parse([exportHeader, exportRow, yearly].map(x => x.join('\t')).join('\n'));
  assert.deepEqual(result.lessons, pasted.lessons);
});

test('a changed later header cannot silently swap titles and course codes', () => {
  const secondHeader = [...exportHeader];
  [secondHeader[1], secondHeader[2]] = [secondHeader[2], secondHeader[1]];
  const secondRow = [...exportRow];
  [secondRow[1], secondRow[2]] = [secondRow[2], secondRow[1]];
  const cells = [exportHeader, exportRow, secondHeader, secondRow];
  assert.throws(() => parseRows(cells.map((cells, i) => ({cells,row:i+1}))), /מבנה עמודות שונה/);
  assert.throws(() => parse(cells.map(row => row.join('\t')).join('\n')), /מבנה עמודות שונה/);
  const repeated = [exportHeader, exportRow, [...exportHeader], [...exportRow]];
  const valid = parseRows(repeated.map((cells, i) => ({cells,row:i+1})));
  assert.equal(valid.lessons.length, 1);
  assert.equal(valid.sourceRows, 2);
  assert.equal(valid.duplicateCount, 1);
});

test('typed rows reject coercion, unordered row labels, and oversized tables', () => {
  const header = {cells:exportHeader,row:2};
  for (const bad of [null, [], [{cells:exportHeader,row:0}], [{cells:exportHeader,row:1.5}],
    [header,{cells:exportRow,row:2}], [header,{cells:[9],row:3}], [header,{cells:[null],row:3}],
    [header,{cells:['\u0000'],row:3}], [header,{cells:Array(65).fill(''),row:3}],
    [header,{cells:['a'.repeat(4001)],row:3}]]) {
    assert.throws(() => parseRows(bad));
  }
  assert.throws(() => parseRows(Array.from({length:1001}, (_, i) => ({cells:[],row:i+1}))), /1,000/);
  assert.throws(() => parseRows([header, ...Array.from({length:300}, (_, i) => ({cells:['א'.repeat(2000)],row:i+3}))]), /1 MB/);
  const tooManyLessons = Array.from({length:501}, (_, i) => {
    const cells = [...exportRow]; cells[1] = String(i); return {cells,row:i+3};
  });
  assert.throws(() => parseRows([header,...tooManyLessons]), /500/);
});

test('binary text guidance routes XLSX to file selection', () => {
  assert.throws(() => parse('PK\x03\x04bytes'), /XLSX.*בחירת קובץ/);
});

const datedHeader = ['תאריך ושעה','כותרת','כיתה'];
const datedRow = ['29/02/2028 09:00 - 10:30','מעבדת רעיונות — צוות פיקטיבי','כיתה לדוגמה'];
const datedTable = rows => [datedHeader, ...rows].map(cells => cells.join('\t')).join('\n');

test('the exact homepage schema preserves dated occurrences and the complete title', () => {
  const result = parse(datedTable([datedRow]));
  assert.equal(result.lessons.length,1);
  const lesson = result.lessons[0];
  assert.equal(lesson.date,'2028-02-29');
  assert.equal(lesson.weekday,2);
  assert.equal(lesson.time,'09:00');
  assert.equal(lesson.end,'10:30');
  assert.equal(lesson.title,datedRow[1]);
  assert.equal(lesson.room,datedRow[2]);
  for (const field of ['courseCode','semester','lecturer','campus']) assert.equal(lesson[field],'');
  assert.equal(lesson.cid,null);
  assert.deepEqual(result.issues,[]);
  assert.deepEqual(columnMap(datedHeader),{dateTime:0,title:1,room:2});
  assert.equal(Object.hasOwn(parse(table([basicRow])).lessons[0],'date'),false);
});

test('dated rows require exact calendar dates and two-digit forward time ranges', () => {
  const invalid = ['29/02/2027 09:00 - 10:30','29/02/2100 09:00 - 10:30',
    '31/04/2028 09:00 - 10:30','00/01/2028 09:00 - 10:30','01/00/2028 09:00 - 10:30',
    '01/13/2028 09:00 - 10:30','1/03/2028 09:00 - 10:30','01/03/2028 9:00 - 10:30',
    '2028-03-01 09:00 - 10:30','01/03/2028 09:00 - 24:00','01/03/2028 09:60 - 10:30',
    '01/03/2028 10:30 - 09:00','01/03/2028 09:00 - 09:00','01/03/2028 23:00 - 01:00'];
  const result = parse(datedTable([
    ...invalid.map(date => [date,datedRow[1],datedRow[2]]),
    ['29/02/2000 09:00 - 10:30',datedRow[1],datedRow[2]], datedRow
  ]));
  assert.equal(result.lessons.length,2);
  assert.deepEqual(result.lessons.map(lesson => lesson.date),['2000-02-29','2028-02-29']);
  assert.deepEqual(result.issues.map(issue => issue.row),invalid.map((_,i) => i+2));
  assert.ok(result.issues.every(issue => issue.level==='error'));
});

test('dated deduplication retains distinct dates even on the same weekday', () => {
  const nextWeek = ['07/03/2028 09:00 - 10:30',datedRow[1],datedRow[2]];
  const result = parse(datedTable([datedRow,nextWeek,datedRow]));
  const reordered = parse(datedTable([nextWeek,datedRow]));
  assert.equal(result.lessons.length,2);
  assert.equal(result.duplicateCount,1);
  assert.equal(result.sourceRows,3);
  assert.equal(result.lessons[0].weekday,result.lessons[1].weekday);
  assert.notEqual(result.lessons[0].id,result.lessons[1].id);
  assert.equal(result.lessons[0].id,reordered.lessons[1].id);
  assert.equal(result.lessons[1].id,reordered.lessons[0].id);
});

test('dated typed rows keep physical errors and report a single-cell footer without retaining its text', () => {
  const result = parseRows([
    {row:1,cells:['פירוט פיקטיבי','','','']}, {row:2,cells:datedHeader},
    {row:3,cells:datedRow}, {row:6,cells:datedHeader},
    {row:8,cells:[datedRow[0],'שורה חסרה לדוגמה']},
    {row:13,cells:['PRIVATE FICTIONAL FOOTER']}
  ]);
  assert.equal(result.lessons.length,1);
  assert.equal(result.sourceRows,3);
  assert.deepEqual(result.issues.map(({row,level}) => ({row,level})),[{row:8,level:'error'},{row:13,level:'warning'}]);
  assert.ok(!JSON.stringify(result).includes('PRIVATE'));
  assert.ok(!JSON.stringify(result).includes('שורה חסרה'));
});

test('dated headers support consistent reordering but reject mixed or changing table schemas', () => {
  const reorderedHeader = ['כיתה','תאריך ושעה','כותרת'];
  const reorderedRow = [datedRow[2],datedRow[0],datedRow[1]];
  const regular = parse(datedTable([datedRow]));
  const reordered = parse([reorderedHeader,reorderedRow].map(cells => cells.join(';')).join('\n'));
  assert.deepEqual(reordered.lessons,regular.lessons);
  assert.deepEqual(columnMap(reorderedHeader),{room:0,dateTime:1,title:2});
  for (const rows of [
    [datedHeader,datedRow,reorderedHeader,reorderedRow],
    [datedHeader,datedRow,exportHeader,exportRow],
    [exportHeader,exportRow,datedHeader,datedRow]
  ]) {
    assert.throws(() => parse(rows.map(cells => cells.join('\t')).join('\n')),/מבנה עמודות שונה/);
    assert.throws(() => parseRows(rows.map((cells,i) => ({cells,row:i+1}))),/מבנה עמודות שונה/);
  }
  assert.equal(columnMap([...datedHeader,...exportHeader]),null);
  assert.equal(columnMap(['תאריך ושעה','כותרת','חדר']),null);
  assert.equal(columnMap(['תאריך ושעה','כותרת','כותרת']),null);
  const repeated = parse(datedTable([datedRow,datedHeader,datedRow]));
  assert.equal(repeated.lessons.length,1);
  assert.equal(repeated.duplicateCount,1);
});
