'use strict';
// Entirely fictional workbooks generated in memory. CRC comes from Node zlib,
// independently of the production ZIP reader's implementation.
const {deflateRawSync, crc32} = require('node:zlib');
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL = 'http://schemas.openxmlformats.org/package/2006/relationships';
const OFFICE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
const escape = value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const shared = (ref, index) => `<c r="${ref}" t="s"><v>${index}</v></c>`;
const inline = (ref, text) => `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escape(text)}</t></is></c>`;
const number = (ref, value, style = '') => `<c r="${ref}"${style ? ` s="${style}"` : ''}><v>${value}</v></c>`;
const headers = ['סמסטר', 'קוד נושא', 'שם נושא', 'סוג מקצוע', 'מרצה', 'יום', 'מ-שעה', 'עד-שעה', 'חדר', 'אתר'];
const strings = ['FICTIONAL PRIVATE PREAMBLE', ...headers, 'סמסטר א', 'שיעור לדוגמה', 'תרגיל', 'ד״ר דוגמה', 'יום שני', 'א101', 'קמפוס לדוגמה'];
const headerRow = `<row r="2">${headers.map((_, i) => shared(String.fromCharCode(65 + i) + '2', i + 1)).join('')}</row>`;
const dataRow = (r = 3) => `<row r="${r}">${shared('A' + r, 11)}${number('B' + r, '123456')}${shared('C' + r, 12)}${shared('D' + r, 13)}${shared('E' + r, 14)}${shared('F' + r, 15)}${number('G' + r, '0.375', '1')}${number('H' + r, '0.4375', '1')}${shared('I' + r, 16)}${shared('J' + r, 17)}</row>`;
function sheet(rows = dataRow()) {
  return `<?xml version="1.0" encoding="utf-8"?><worksheet xmlns="${MAIN}"><dimension ref="A1:K14"/><sheetData><row r="1">${shared('A1', 0)}<c r="K1"/></row>${headerRow}${rows}</sheetData><mergeCells count="1"><mergeCell ref="A1:F1"/></mergeCells></worksheet>`;
}
function parts(options = {}) {
  const sheets = options.secondSheet ? '<sheet name="Fictional second" sheetId="2" r:id="rId4"/>' : '';
  const additionalRelation = options.secondSheet ? `<Relationship Id="rId4" Type="${OFFICE}worksheet" Target="worksheets/sheet2.xml"/>` : '';
  const result = {
    '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>',
    '_rels/.rels': `<Relationships xmlns="${REL}"><Relationship Id="rId1" Type="${OFFICE}officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${MAIN}" xmlns:r="${OFFICE.slice(0, -1)}"><sheets><sheet name="Fictional schedule" sheetId="1" r:id="rId1"/>${sheets}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${REL}"><Relationship Id="rId1" Type="${OFFICE}worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${OFFICE}sharedStrings" Target="sharedStrings.xml"/><Relationship Id="rId3" Type="${OFFICE}styles" Target="styles.xml"/>${additionalRelation}</Relationships>`,
    'xl/sharedStrings.xml': `<sst xmlns="${MAIN}" count="${strings.length}" uniqueCount="${strings.length}">${strings.map(value => `<si><t>${escape(value)}</t></si>`).join('')}</sst>`,
    'xl/styles.xml': `<styleSheet xmlns="${MAIN}"><numFmts count="1"><numFmt numFmtId="164" formatCode="hh:mm"/></numFmts><cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="164"/></cellXfs></styleSheet>`,
    'xl/worksheets/sheet1.xml': options.sheet || sheet(options.rows)
  };
  if (options.secondSheet) result['xl/worksheets/sheet2.xml'] = options.secondSheet === true ? sheet() : options.secondSheet;
  return {...result, ...options.overrides};
}
function zip(input, options = {}) {
  const local = [], central = [];
  let offset = 0;
  const entries = Array.isArray(input) ? input : Object.entries(input);
  for (const [name, value] of entries) {
    const data = Buffer.from(value), filename = Buffer.from(name);
    const method = options.method ?? 8, descriptor = !!options.descriptor;
    const flags = (options.flags ?? (method === 8 ? 0x0806 : 0x0800)) | (descriptor ? 8 : 0);
    const compressed = method === 8 ? deflateRawSync(data) : data, crc = crc32(data);
    const head = Buffer.alloc(30), directory = Buffer.alloc(46);
    head.writeUInt32LE(0x04034b50); head.writeUInt16LE(20, 4); head.writeUInt16LE(flags, 6); head.writeUInt16LE(method, 8);
    if (!descriptor) {head.writeUInt32LE(crc, 14); head.writeUInt32LE(compressed.length, 18); head.writeUInt32LE(data.length, 22);}
    head.writeUInt16LE(filename.length, 26);
    const tail = descriptor ? Buffer.alloc(16) : Buffer.alloc(0);
    if (descriptor) {tail.writeUInt32LE(0x08074b50); tail.writeUInt32LE(crc, 4); tail.writeUInt32LE(compressed.length, 8); tail.writeUInt32LE(data.length, 12);}
    directory.writeUInt32LE(0x02014b50); directory.writeUInt16LE(20, 4); directory.writeUInt16LE(20, 6);
    directory.writeUInt16LE(flags, 8); directory.writeUInt16LE(method, 10); directory.writeUInt32LE(crc, 16);
    directory.writeUInt32LE(compressed.length, 20); directory.writeUInt32LE(data.length, 24); directory.writeUInt16LE(filename.length, 28); directory.writeUInt32LE(offset, 42);
    local.push(head, filename, compressed, tail); central.push(directory, filename);
    offset += head.length + filename.length + compressed.length + tail.length;
  }
  const directory = Buffer.concat(central), end = Buffer.alloc(22), comment = Buffer.from(options.comment || '');
  end.writeUInt32LE(0x06054b50); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offset, 16); end.writeUInt16LE(comment.length, 20);
  return Buffer.concat([...local, directory, end, comment]);
}
module.exports = {MAIN, REL, OFFICE, escape, shared, inline, number, headerRow, dataRow, sheet, parts, zip};
