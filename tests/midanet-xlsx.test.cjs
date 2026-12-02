'use strict';
// Codec unit tests use a Python-backed DOM facade, not a browser. Native Chrome
// DOMParser integration and the visual file-picker flow are separate QA gates.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {PythonDOMParser} = require('./helpers/xml-dom.cjs');
const fixture = require('./helpers/xlsx-fixtures.cjs');
const {parts, zip, sheet, dataRow, inline, number, MAIN} = fixture;
function context(overrides = {}) {
  const ctx = vm.createContext({ArrayBuffer, Uint8Array, Uint32Array, DataView, TextEncoder, TextDecoder, Blob, DecompressionStream, DOMParser: PythonDOMParser, ...overrides});
  for (const file of ['midanet-import.js', 'midanet-grades.js', 'midanet-xlsx.js'])
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../moodle-local', file), 'utf8'), ctx);
  return ctx;
}
const normal = context();
async function parse(bytes, ctx = normal, mode) {
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  return JSON.parse(JSON.stringify(await ctx.MFMidanetXlsx.parse(buffer, mode)));
}
const parseGrades = bytes => parse(bytes, normal, 'grades');
// This is a deliberately fictional grade schema; the official grade export
// has not been inspected. Numeric cells retain their lexical display values.
const gradeHeaders = ['שם הקורס', 'קוד קורס', 'סמסטר', 'שנת לימודים', 'ציון', 'נקודות זכות', 'סטטוס', 'מועד', 'תעודת זהות'];
const gradeHeader = (r = 2) => `<row r="${r}">${gradeHeaders.map((label, i) => inline(String.fromCharCode(65 + i) + r, label)).join('')}</row>`;
const gradeRow = (r = 3, grade = '87.5', code = '000123') => `<row r="${r}">${inline('A' + r, 'קורס ציונים לדוגמה')}${inline('B' + r, code)}${inline('C' + r, 'א')}${inline('D' + r, '2026')}${number('E' + r, grade, '1')}${number('F' + r, '3.5', '1')}${inline('G' + r, '')}${inline('H' + r, 'א')}${inline('I' + r, 'PRIVATE FICTIONAL VALUE')}</row>`;
const gradeSheet = (rows = gradeRow()) => `<worksheet xmlns="${MAIN}"><sheetData><row r="1">${inline('A1', 'PRIVATE FICTIONAL PREAMBLE')}</row>${gradeHeader()}${rows}</sheetData></worksheet>`;
function directoryOffset(bytes) {return bytes.readUInt32LE(bytes.length - 6);}
function alterPart(bytes, name, edit) {
  const copy = Buffer.from(bytes);
  let cursor = directoryOffset(copy);
  while (copy.readUInt32LE(cursor) === 0x02014b50) {
    const length = copy.readUInt16LE(cursor + 28);
    if (copy.subarray(cursor + 46, cursor + 46 + length).toString() === name) {
      edit(copy, cursor, copy.readUInt32LE(cursor + 42)); return copy;
    }
    cursor += 46 + length + copy.readUInt16LE(cursor + 30) + copy.readUInt16LE(cursor + 32);
  }
  throw Error('Fictional ZIP part missing');
}

test('official ten-column schema, numeric Excel times, merged preamble, and local allowlist', async () => {
  const result = await parse(zip(parts()));
  assert.equal(result.lessons.length, 1);
  assert.equal(result.sourceRows, 1);
  assert.deepEqual(result.issues, []);
  assert.equal(result.lessons[0].courseCode, '123456');
  assert.equal(result.lessons[0].weekday, 1);
  assert.equal(result.lessons[0].time, '09:00');
  assert.equal(result.lessons[0].end, '10:30');
  assert.equal(result.lessons[0].room, 'א101');
  assert.deepEqual(Object.keys(result).sort(), ['duplicateCount', 'issues', 'lessons', 'sourceRows']);
  assert.ok(!JSON.stringify(result).includes('PRIVATE'));
  assert.ok(!JSON.stringify(result).includes('Fictional schedule'));
});

test('stored ZIP, data descriptors, and ZIP comments are supported', async () => {
  for (const options of [{method: 0}, {descriptor: true}, {comment: 'Fictional archive comment'}])
    assert.equal((await parse(zip(parts(), options))).lessons.length, 1);
});

test('sparse interior/trailing cells, rich/inline text, XML escapes, and leading zero codes', async () => {
  let row = dataRow().replace(/<c r="B3"[^>]*>.*?<\/c>/, inline('B3', '000123'))
    .replace(/<c r="C3"[^>]*>.*?<\/c>/, inline('C3', '<דוגמה> & "שיעור"'))
    .replace(/<c r="E3"[^>]*>.*?<\/c>/, '')
    .replace(/<c r="J3"[^>]*>.*?<\/c>/, '');
  const input = parts({rows: row});
  input['xl/sharedStrings.xml'] = input['xl/sharedStrings.xml'].replace('<si><t>א101</t></si>', '<si><r><t>א</t></r><r><t>101</t></r><rPh sb="0" eb="1"><t>IGNORE PHONETIC</t></rPh></si>');
  const result = await parse(zip(input));
  assert.equal(result.lessons[0].courseCode, '000123');
  assert.equal(result.lessons[0].title, '<דוגמה> & "שיעור"');
  assert.equal(result.lessons[0].lecturer, '');
  assert.equal(result.lessons[0].campus, '');
  assert.equal(result.lessons[0].room, 'א101');
});

test('physical worksheet row numbers survive gaps and formula rows never use cached results', async () => {
  const formula = dataRow(8).replace(/<c r="G8"[^>]*>.*?<\/c>/, '<c r="G8"><f>9/24</f><v>0.375</v></c>');
  const badDay = dataRow(12).replace(/<c r="F12"[^>]*>.*?<\/c>/, inline('F12', 'לא יום'));
  const result = await parse(zip(parts({rows: dataRow(3) + formula + badDay})));
  assert.equal(result.lessons.length, 1);
  assert.equal(result.sourceRows, 3);
  assert.deepEqual(result.issues.map(issue => issue.row), [8, 12]);
  assert.match(result.issues[0].message, /נוסחת/);
});

test('Excel numeric times reject seconds, midnight overflow, dates, non-numbers, and negative values', async () => {
  const invalid = ['0.37501', '0.999999999999', '45000.5', 'NaN', '-0.25'];
  const rows = invalid.map((value, i) => dataRow(i + 3).replace(new RegExp(`<c r="G${i + 3}"[^>]*>.*?<\\/c>`), number('G' + (i + 3), value))).join('');
  const result = await parse(zip(parts({rows})));
  assert.equal(result.lessons.length, 0);
  assert.equal(result.sourceRows, invalid.length);
  assert.deepEqual(result.issues.map(issue => issue.row), [3, 4, 5, 6, 7]);
});

test('text times stay text, repeated headings are skipped, identical lessons deduplicate', async () => {
  const text = dataRow(3).replace(/<c r="G3"[^>]*>.*?<\/c>/, inline('G3', '9:00'))
    .replace(/<c r="H3"[^>]*>.*?<\/c>/, inline('H3', '10:30'));
  const heading = fixture.headerRow.replace(/r="([A-Z]*)2"/g, 'r="$14"');
  const result = await parse(zip(parts({rows: text + heading + dataRow(5)})));
  assert.equal(result.lessons.length, 1);
  assert.equal(result.duplicateCount, 1);
  assert.equal(result.sourceRows, 2);
});

test('changed column order or cached formulas in repeated headers never relabel data', async () => {
  const repeated = fixture.headerRow.replace(/r="([A-Z]*)2"/g, 'r="$14"');
  const reordered = repeated.replace('<c r="B4" t="s"><v>2</v>', '<c r="B4" t="s"><v>3</v>')
    .replace('<c r="C4" t="s"><v>3</v>', '<c r="C4" t="s"><v>2</v>');
  await assert.rejects(parse(zip(parts({rows: dataRow(3) + reordered + dataRow(5)}))), /סדר הכותרות/);
  const formula = repeated.replace('<c r="C4" t="s">', '<c r="C4" t="s"><f>FictionalHeader()</f>');
  await assert.rejects(parse(zip(parts({rows: dataRow(3) + formula + dataRow(5)}))), /אקסל/);
});

test('multiple matching worksheets are ambiguous; an unrelated sheet is ignored', async () => {
  await assert.rejects(parse(zip(parts({secondSheet: true}))), /יותר מגיליון/);
  const unrelated = `<worksheet xmlns="${MAIN}"><sheetData><row r="1">${inline('A1', 'דוח אחר פיקטיבי')}</row></sheetData></worksheet>`;
  assert.equal((await parse(zip(parts({secondSheet: unrelated})))).lessons.length, 1);
});

test('external relationships, traversal, duplicate relationship IDs, and unknown schema are rejected', async () => {
  const base = parts();
  const key = 'xl/_rels/workbook.xml.rels';
  for (const target of ['Target="https://example.invalid/sheet.xml" TargetMode="External"', 'Target="../../outside.xml"']) {
    const input = {...base, [key]: base[key].replace('Target="worksheets/sheet1.xml"', target)};
    await assert.rejects(parse(zip(input)), /אקסל|XLSX/);
  }
  await assert.rejects(parse(zip({...base, [key]: base[key].replace('Id="rId2"', 'Id="rId1"')})), /אקסל/);
  await assert.rejects(parse(zip(parts({sheet: `<worksheet xmlns="${MAIN}"><sheetData/></worksheet>`}))), /לא זוהתה/);
});

test('XML parse errors, DTD declarations, bad shared-string references, duplicate coordinates, and wide rows fail clearly', async () => {
  const invalid = [
    '<worksheet',
    `<!DOCTYPE worksheet [<!ENTITY value "x">]>${sheet()}`,
    sheet(dataRow().replace('<v>12</v>', '<v>9999</v>')),
    sheet(dataRow().replace('</row>', '<c r="B3"><v>9</v></c></row>')),
    sheet(dataRow().replace('r="J3"', 'r="BM3"'))
  ];
  for (const worksheet of invalid) await assert.rejects(parse(zip(parts({sheet: worksheet}))), /אקסל/);
});

test('CRC mismatch, truncated archive, invalid directory bounds, and duplicate paths are rejected', async () => {
  const good = zip(parts());
  const badCrc = alterPart(good, 'xl/worksheets/sheet1.xml', (bytes, central, local) => {
    bytes.writeUInt32LE(0, central + 16); bytes.writeUInt32LE(0, local + 14);
  });
  await assert.rejects(parse(badCrc), /אקסל/);
  await assert.rejects(parse(good.subarray(0, good.length - 1)), /אקסל/);
  const badBounds = Buffer.from(good); badBounds.writeUInt32LE(0xfffffffe, badBounds.length - 6);
  await assert.rejects(parse(badBounds), /אקסל/);
  await assert.rejects(parse(zip([...Object.entries(parts()), ['xl/workbook.xml', 'duplicate']])), /אקסל/);
});

test('encryption, unsupported compression, ZIP64, traversal names, and conflicting local headers are rejected', async () => {
  await assert.rejects(parse(zip(parts(), {flags: 0x0807})), /אקסל/);
  await assert.rejects(parse(zip(parts(), {method: 99})), /אקסל/);
  const good = zip(parts());
  await assert.rejects(parse(alterPart(good, 'xl/workbook.xml', (bytes, central) => bytes.writeUInt32LE(0xffffffff, central + 24))), /אקסל/);
  await assert.rejects(parse(zip({...parts(), '../outside.xml': 'no'})), /אקסל/);
  await assert.rejects(parse(alterPart(good, 'xl/workbook.xml', (bytes, central, local) => bytes.writeUInt16LE(0, local + 8))), /אקסל/);
});

test('inflation and input limits hold even when declared uncompressed sizes lie', async () => {
  const good = zip(parts());
  const undersized = alterPart(good, 'xl/worksheets/sheet1.xml', (bytes, central, local) => {
    bytes.writeUInt32LE(1, central + 24); bytes.writeUInt32LE(1, local + 22);
  });
  await assert.rejects(parse(undersized), /יותר מדי/);
  await assert.rejects(parse(zip({...parts(), 'xl/unused.xml': 'x'.repeat(4 * 1024 * 1024 + 1)})), /יותר מדי/);
  await assert.rejects(parse(Buffer.alloc(2 * 1024 * 1024 + 1)), /2 MB/);
});

test('missing native browser APIs provide a useful import error', async () => {
  await assert.rejects(parse(zip(parts()), context({DOMParser: undefined})), /לעדכן את Chrome|מאקסל/);
  await assert.rejects(parse(zip(parts()), context({DecompressionStream: undefined})), /לעדכן את Chrome|מאקסל/);
});

test('explicit schedule mode remains identical to the backward-compatible default', async () => {
  const input = zip(parts());
  assert.deepEqual(await parse(input, normal, 'schedule'), await parse(input));
});

test('grades mode retains numeric grades, fractional values, credits, and course codes without time formatting', async () => {
  const numericCode = gradeRow(3).replace(/<c r="B3"[^>]*>.*?<\/c>/, number('B3', '123456', '1'));
  const result = await parseGrades(zip(parts({sheet: gradeSheet(numericCode + gradeRow(4, '0', '000124') + gradeRow(5, '0.5', '000125'))})));
  assert.equal(result.records.length, 3);
  assert.equal(result.sourceRows, 3);
  assert.deepEqual(result.issues, []);
  assert.deepEqual(result.records.map(record => record.grade), ['87.5', '0', '0.5']);
  assert.deepEqual(result.records.map(record => record.credits), ['3.5', '3.5', '3.5']);
  assert.deepEqual(result.records.map(record => record.courseCode), ['123456', '000124', '000125']);
  assert.deepEqual(Object.keys(result).sort(), ['duplicateCount', 'issues', 'records', 'sourceRows']);
  assert.ok(!JSON.stringify(result).includes('PRIVATE'));
  assert.ok(!JSON.stringify(result).includes('Fictional schedule'));
});

test('modes never autodetect or fall back to the other parser', async () => {
  await assert.rejects(parse(zip(parts({sheet: gradeSheet()}))), /טבלת מערכת שעות/);
  await assert.rejects(parseGrades(zip(parts())), /טבלת ציונים/);
  await assert.rejects(parse(zip(parts()), normal, 'auto'), /סוג ייבוא/);
  const missing = context();
  vm.runInContext('globalThis.MFMidanetGrades = undefined;', missing);
  await assert.rejects(parse(zip(parts({sheet: gradeSheet()})), missing, 'grades'), /קורא הציונים לא נטען/);
  assert.equal((await parse(zip(parts()), missing)).lessons.length, 1);
});

test('grade formula rows are excluded with physical source rows and unsupported values stay errors', async () => {
  const formula = gradeRow(8).replace(/<c r="E8"[^>]*>.*?<\/c>/, '<c r="E8"><f>90+5</f><v>95</v></c>');
  const error = gradeRow(12).replace(/<c r="E12"[^>]*>.*?<\/c>/, '<c r="E12" t="e"><v>#VALUE!</v></c>');
  const result = await parseGrades(zip(parts({sheet: gradeSheet(gradeRow(3) + formula + error)})));
  assert.equal(result.records.length, 1);
  assert.equal(result.sourceRows, 3);
  assert.deepEqual(result.issues.map(issue => issue.row), [8, 12]);
  assert.match(result.issues[0].message, /נוסחת אקסל/);
  assert.match(result.issues[1].message, /אינו נתמך/);
});

test('grades mode keeps the single-table and stable-header guarantees', async () => {
  await assert.rejects(parseGrades(zip(parts({sheet: gradeSheet(), secondSheet: gradeSheet()}))), /ציונים ביותר מגיליון/);
  const changed = gradeHeader(4).replace('שם הקורס', 'TEMP').replace('קוד קורס', 'שם הקורס').replace('TEMP', 'קוד קורס');
  await assert.rejects(parseGrades(zip(parts({sheet: gradeSheet(gradeRow(3) + changed + gradeRow(5))}))), /סדר הכותרות/);
  const repeated = await parseGrades(zip(parts({sheet: gradeSheet(gradeRow(3) + gradeHeader(4) + gradeRow(5))})));
  assert.equal(repeated.records.length, 1);
  assert.equal(repeated.duplicateCount, 1);
  assert.equal(repeated.sourceRows, 2);
});
