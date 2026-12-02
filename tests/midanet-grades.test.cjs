'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const context = vm.createContext({TextEncoder});
vm.runInContext(fs.readFileSync(path.join(__dirname, '../moodle-local/midanet-grades.js'), 'utf8'), context);
const api = context.MFMidanetGrades;
const clone = value => JSON.parse(JSON.stringify(value));
const parse = text => clone(api.parse(text));
const parseRows = rows => clone(api.parseRows(rows));
const header = ['שם הקורס','קוד קורס','סמסטר','שנת לימודים','ציון','נקודות זכות','סטטוס','מועד'];
const row = ['קורס הדגמה','001234','א','תשפ״ז','87.5','2.5','פורסם','א'];
const table = rows => [header, ...rows].map(cells => cells.join('\t')).join('\n');

test('documented generic headers preserve source grade fields and external code', () => {
  const result = parse(table([row]));
  assert.equal(result.sourceRows, 1);
  assert.deepEqual(result.issues, []);
  assert.deepEqual(Object.keys(result.records[0]).sort(), ['id','title','courseCode','semester','year','grade','credits','status','attempt','cid'].sort());
  assert.equal(result.records[0].grade, '87.5');
  assert.equal(result.records[0].credits, '2.5');
  assert.equal(result.records[0].courseCode, '001234');
  assert.equal(result.records[0].year, 'תשפ״ז');
  assert.equal(result.records[0].cid, null);
  assert.match(result.records[0].id, /^mg_[a-zA-Z0-9_-]+$/);
});

test('zero, fractional and label grades are display strings without inferred status', () => {
  const labels = ['0','0.5','100','עבר','פטור','נכשל','A+'];
  const result = parse('שם נושא\tקוד נושא\tציון סופי\n' + labels.map((grade, i) => 'קורס לדוגמה\t00' + i + '\t' + grade).join('\n'));
  assert.deepEqual(result.records.map(record => record.grade), labels);
  assert.ok(result.records.every(record => record.status === '' && record.attempt === '' && record.credits === null));
  assert.ok(!Object.hasOwn(result, 'average'));
});

test('blank source grades remain blank and source pending status remains literal', () => {
  const source = [...row]; source[4] = ''; source[6] = 'טרם פורסם';
  const result = parse(table([source]));
  assert.equal(result.records[0].grade, '');
  assert.equal(result.records[0].status, 'טרם פורסם');
});

test('credits normalize unambiguous numbers and warn on ambiguous source values', () => {
  const values = ['0','02.50','2,5','2+2','1,000',''];
  const source = values.map((credit, i) => {const record = [...row]; record[1] = String(i); record[5] = credit; return record;});
  const result = parse(table(source));
  assert.deepEqual(result.records.map(record => record.credits), ['0','2.5','2.5',null,null,null]);
  assert.deepEqual(result.issues.map(issue => [issue.row,issue.level]), [[5,'warning'],[6,'warning']]);
});

test('distinct attempts and years are never collapsed or selected automatically', () => {
  const secondAttempt = [...row]; secondAttempt[7] = 'ב'; secondAttempt[4] = '91';
  const nextYear = [...row]; nextYear[3] = 'תשפ״ח';
  const result = parse(table([row, row, secondAttempt, nextYear]));
  assert.equal(result.records.length, 3);
  assert.equal(result.duplicateCount, 1);
  assert.deepEqual(result.records.map(record => record.grade), ['87.5','91','87.5']);
});

test('CSV quoting, BOM, bidi, multiline cells and semicolon separators work', () => {
  const result = parse('\ufeff\u200fCourse name;Course code;Grade;Credits\r\n"Example; ""course""\nsecond line";000007;0;3.0');
  assert.equal(result.records[0].title, 'Example; "course" second line');
  assert.equal(result.records[0].grade, '0');
  assert.equal(result.records[0].credits, '3');
  assert.equal(result.records[0].courseCode, '000007');
});

test('preamble and unrelated personal columns are discarded', () => {
  const result = parse('דוח ציונים לדוגמה\n' + header.concat(['תעודת זהות','דואר']).join('\t') + '\n' + row.concat(['PRIVATE-ID','private@example.invalid']).join('\t'));
  assert.equal(result.records.length, 1);
  assert.ok(!JSON.stringify(result).includes('PRIVATE-ID'));
  assert.ok(!JSON.stringify(result).includes('example.invalid'));
});

test('formula-looking and HTML-looking text stays inert source text', () => {
  const result = parse('שם הקורס\tקוד קורס\tציון\n<img src=x onerror=alert(1)>\t001\t=1+1');
  assert.equal(result.records[0].title, '<img src=x onerror=alert(1)>');
  assert.equal(result.records[0].grade, '=1+1');
});

test('unknown headings and ambiguous multiple grade columns require source schema', () => {
  assert.throws(() => parse('שם הקורס\tקוד קורס\tתוצאה לא ידועה\nדוגמה\t1\t90'), /צילום.*כותרות/);
  assert.throws(() => parse('שם הקורס\tקוד קורס\tציון\tציון סופי\nדוגמה\t1\t80\t90'), /עמודת ציון אחת/);
  assert.throws(() => parse('שם הקורס\tקוד קורס\tיום ושעות\nדוגמה\t1\tראשון 09:00 - 10:00'), /טבלת ציונים/);
  assert.deepEqual(clone(api.columnMap(header)), {title:0,courseCode:1,semester:2,year:3,grade:4,credits:5,status:6,attempt:7});
  assert.equal(api.columnMap([1,...header]), null);
});

test('typed rows preserve original row numbers and malformed records stay out', () => {
  const invalid = [...row]; invalid[0] = '';
  const oversized = [...row]; oversized[4] = 'א'.repeat(81);
  const result = parseRows([{cells:['דוח לדוגמה'],row:1},{cells:header,row:3},{cells:row,row:4},{cells:invalid,row:8},{cells:oversized,row:12}]);
  assert.equal(result.records.length, 1);
  assert.equal(result.sourceRows, 3);
  assert.deepEqual(result.issues.map(issue => issue.row), [8,12]);
  assert.ok(result.issues.every(issue => issue.level === 'error'));
});

test('repeated identical headers work while changed mappings reject the whole import', () => {
  const repeated = parseRows([header,row,header,row].map((cells, i) => ({cells,row:i+1})));
  assert.equal(repeated.records.length, 1);
  assert.equal(repeated.duplicateCount, 1);
  const swapped = [...header]; [swapped[0],swapped[1]] = [swapped[1],swapped[0]];
  assert.throws(() => parseRows([header,row,swapped,row].map((cells, i) => ({cells,row:i+1}))), /מבנה עמודות שונה/);
});

test('input, record, field and typed-row limits fail safely', () => {
  assert.throws(() => parse('א'.repeat(524289)), /1 MB/);
  assert.throws(() => parse(table(Array.from({length:501}, (_, i) => {const data=[...row];data[1]=String(i);return data;}))), /500/);
  assert.throws(() => parse(table(Array(1000).fill(row))), /1,000/);
  for (const rows of [[],[{cells:header,row:0}],[{cells:header,row:2},{cells:row,row:1}],
    [{cells:header,row:1},{cells:[0],row:2}],[{cells:Array(65).fill(''),row:1}],
    [{cells:['a'.repeat(4001)],row:1}],[{cells:['\u0000'],row:1}]]) assert.throws(() => parseRows(rows));
  assert.throws(() => parseRows([{cells:header,row:1}, ...Array.from({length:300}, (_, i) => ({cells:['א'.repeat(2000)],row:i+2}))]), /1 MB/);
});

test('binary XLSX text is redirected to file selection', () => {
  assert.throws(() => parse('PK\x03\x04bytes'), /XLSX.*בחירת קובץ/);
  assert.throws(() => parse('<html><table></table></html>'), /אקסל/);
});
