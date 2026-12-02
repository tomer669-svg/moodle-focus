(() => {
'use strict';
if (globalThis.MFMidanetXlsx) return;

// A bounded, local reader for explicitly selected OOXML schedule/grade tables. No workbook
// values, formulas, relationships, or resources are executed or fetched.
const MAX_INPUT = 2 * 1024 * 1024, MAX_PART = 4 * 1024 * 1024, MAX_TOTAL = 8 * 1024 * 1024;
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL = 'http://schemas.openxmlformats.org/package/2006/relationships';
const OFFICE_REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
const badZip = () => Error('קובץ האקסל אינו קובץ XLSX תקין או משתמש במבנה שאינו נתמך.');
const badXml = () => Error('מבנה הנתונים בקובץ האקסל אינו תקין או אינו נתמך.');
const tooLarge = () => Error('קובץ האקסל מכיל יותר מדי נתונים. יש לייצא רק את הטבלה המיועדת לייבוא.');
const decoder = new TextDecoder('utf-8', {fatal: true});
const crcTable = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let value = i;
  for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  crcTable[i] = value >>> 0;
}
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
  return (crc ^ 0xffffffff) >>> 0;
}
function decode(bytes) {
  try {return decoder.decode(bytes);} catch {throw badXml();}
}
function safeName(name) {
  if (!name || name.length > 512 || /[\\\u0000-\u001f:#?]/.test(name) || name.startsWith('/') ||
      name.split('/').some((part, i, all) => part === '.' || part === '..' || (!part && i < all.length - 1))) throw badZip();
  return name;
}
function readZip(buffer) {
  const bytes = new Uint8Array(buffer), view = new DataView(buffer);
  const bound = (offset, length, limit = bytes.length) => {
    if (!Number.isSafeInteger(offset) || !Number.isSafeInteger(length) || offset < 0 || length < 0 || offset > limit - length) throw badZip();
  };
  const u16 = offset => view.getUint16(offset, true), u32 = offset => view.getUint32(offset, true);
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--)
    if (u32(i) === 0x06054b50 && i + 22 + u16(i + 20) === bytes.length) {end = i; break;}
  if (end < 0) throw badZip();
  const count = u16(end + 10), directorySize = u32(end + 12), directory = u32(end + 16);
  if (u16(end + 4) || u16(end + 6) || u16(end + 8) !== count || !count || count > 128 ||
      directory === 0xffffffff || directorySize === 0xffffffff || directory + directorySize !== end) throw badZip();
  bound(directory, directorySize, end);
  const entries = new Map(), intervals = [];
  let cursor = directory;
  for (let i = 0; i < count; i++) {
    bound(cursor, 46, end);
    if (u32(cursor) !== 0x02014b50) throw badZip();
    const flags = u16(cursor + 8), method = u16(cursor + 10), crc = u32(cursor + 16);
    const compressed = u32(cursor + 20), size = u32(cursor + 24), nameLength = u16(cursor + 28);
    const extraLength = u16(cursor + 30), commentLength = u16(cursor + 32), local = u32(cursor + 42);
    if (flags & ~0x080e || ![0, 8].includes(method) || u16(cursor + 34) ||
        size === 0xffffffff || compressed === 0xffffffff || local === 0xffffffff) throw badZip();
    if (size > MAX_PART) throw tooLarge();
    bound(cursor + 46, nameLength + extraLength + commentLength, end);
    const nameBytes = bytes.subarray(cursor + 46, cursor + 46 + nameLength);
    if (!(flags & 0x0800) && nameBytes.some(byte => byte > 127)) throw badZip();
    const name = safeName(decode(nameBytes));
    if (entries.has(name)) throw badZip();
    bound(local, 30, directory);
    if (u32(local) !== 0x04034b50 || u16(local + 6) !== flags || u16(local + 8) !== method) throw badZip();
    const localNameLength = u16(local + 26), localExtraLength = u16(local + 28);
    bound(local + 30, localNameLength + localExtraLength, directory);
    if (decode(bytes.subarray(local + 30, local + 30 + localNameLength)) !== name) throw badZip();
    if (!(flags & 8) && (u32(local + 14) !== crc || u32(local + 18) !== compressed || u32(local + 22) !== size)) throw badZip();
    const start = local + 30 + localNameLength + localExtraLength;
    bound(start, compressed, directory);
    intervals.push([local, start + compressed]);
    entries.set(name, {start, compressed, size, crc, method});
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  if (cursor !== end) throw badZip();
  intervals.sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < intervals.length; i++) if (intervals[i][0] < intervals[i - 1][1]) throw badZip();
  let total = 0;
  const cache = new Map();
  async function text(name) {
    if (cache.has(name)) return cache.get(name);
    const entry = entries.get(name);
    if (!entry || name.endsWith('/')) throw badZip();
    if (total + entry.size > MAX_TOTAL) throw tooLarge();
    const compressed = bytes.subarray(entry.start, entry.start + entry.compressed);
    let output;
    if (entry.method === 0) output = compressed;
    else {
      let stream;
      try {stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));}
      catch {throw Error('קריאת XLSX אינה זמינה בדפדפן הזה. יש לעדכן את Chrome או להעתיק את הטבלה מאקסל.');}
      const reader = stream.getReader(), chunks = [];
      let length = 0;
      try {
        while (true) {
          const item = await reader.read();
          if (item.done) break;
          length += item.value.byteLength;
          if (length > entry.size || length > MAX_PART || total + length > MAX_TOTAL) throw tooLarge();
          chunks.push(item.value);
        }
      } catch (error) {
        await reader.cancel().catch(() => {});
        if (error.message === tooLarge().message) throw error;
        throw badZip();
      } finally {reader.releaseLock();}
      output = new Uint8Array(length);
      let offset = 0;
      for (const chunk of chunks) {output.set(chunk, offset); offset += chunk.byteLength;}
    }
    if (output.length !== entry.size || crc32(output) !== entry.crc) throw badZip();
    total += output.length;
    const result = decode(output);
    cache.set(name, result);
    return result;
  }
  return {text};
}

const children = (node, localName, namespace = MAIN) => Array.from(node.childNodes).filter(child =>
  child.nodeType === 1 && child.localName === localName && child.namespaceURI === namespace);
function one(node, localName, namespace = MAIN) {
  const found = children(node, localName, namespace);
  if (found.length > 1) throw badXml();
  return found[0] || null;
}
async function xml(zip, path, rootName, namespace = MAIN) {
  const text = await zip.text(path);
  if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(text)) throw badXml();
  let document;
  try {document = new DOMParser().parseFromString(text, 'application/xml');} catch {throw badXml();}
  const root = document.documentElement;
  if (!root || document.getElementsByTagNameNS('*', 'parsererror').length || root.localName !== rootName || root.namespaceURI !== namespace) throw badXml();
  return root;
}
function resolvePart(base, target) {
  if (!target || target.length > 512 || /[\\\u0000-\u0020:#?%]/.test(target) || target.startsWith('//')) throw badXml();
  const parts = target.startsWith('/') ? [] : base.split('/').slice(0, -1);
  for (const part of target.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') {if (!parts.length) throw badXml(); parts.pop();}
    else parts.push(part);
  }
  return safeName(parts.join('/'));
}
function relationships(root, base) {
  const map = new Map();
  for (const relation of children(root, 'Relationship', REL)) {
    const id = relation.getAttribute('Id'), type = relation.getAttribute('Type');
    if (!id || map.has(id)) throw badXml();
    map.set(id, {type, target: relation.getAttribute('Target'), external: relation.getAttribute('TargetMode') === 'External', base});
  }
  return map;
}
function targetOf(relation) {
  if (!relation || relation.external) throw Error('קובץ האקסל מפנה לנתונים חיצוניים שאינם נתמכים. יש לייצא שוב את הטבלה.');
  return resolvePart(relation.base, relation.target);
}
function richText(container) {
  let text = '';
  for (const child of Array.from(container.childNodes)) {
    if (child.nodeType !== 1 || child.namespaceURI !== MAIN) continue;
    if (child.localName === 't') text += child.textContent;
    if (child.localName === 'r') for (const part of children(child, 't')) text += part.textContent;
  }
  if (text.length > 4000) throw tooLarge();
  return text;
}
function worksheetRows(root, strings) {
  const data = one(root, 'sheetData');
  if (!data) return [];
  const rows = [], source = children(data, 'row');
  if (source.length > 1000) throw tooLarge();
  let previous = 0;
  for (const row of source) {
    const attribute = row.getAttribute('r'), number = attribute ? Number(attribute) : previous + 1;
    if ((attribute && !/^[1-9]\d*$/.test(attribute)) || !Number.isSafeInteger(number) || number <= previous || number > 1048576) throw badXml();
    previous = number;
    const cells = [], occupied = new Set();
    let nextColumn = 0;
    for (const cell of children(row, 'c')) {
      const reference = cell.getAttribute('r');
      let column = nextColumn;
      if (reference) {
        const match = /^([A-Z]{1,3})([1-9]\d*)$/.exec(reference);
        if (!match || Number(match[2]) !== number) throw badXml();
        column = 0;
        for (const ch of match[1]) column = column * 26 + ch.charCodeAt(0) - 64;
        column--;
      }
      if (column >= 64) throw tooLarge();
      if (occupied.has(column)) throw badXml();
      occupied.add(column); nextColumn = column + 1;
      const type = cell.getAttribute('t') || 'n', value = one(cell, 'v'), inline = one(cell, 'is');
      let text = value ? value.textContent : '', numeric = type === 'n' && text !== '', invalid = false;
      if (type === 's') {
        if (!/^\d+$/.test(text) || !Number.isSafeInteger(Number(text)) || Number(text) >= strings.length) throw badXml();
        text = strings[Number(text)]; numeric = false;
      } else if (type === 'inlineStr') {text = inline ? richText(inline) : ''; numeric = false;}
      else if (!['n', 'str'].includes(type)) invalid = true;
      if (text.length > 4000) throw tooLarge();
      cells[column] = {text, numeric, invalid, formula: !!one(cell, 'f')};
    }
    for (let i = 0; i < cells.length; i++) if (!cells[i]) cells[i] = {text: ''};
    rows.push({cells, row: number});
  }
  return rows;
}
function excelTime(text) {
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(text)) throw Error();
  const value = Number(text), minutes = Math.round(value * 1440);
  if (!Number.isFinite(value) || value < 0 || value >= 1 || minutes >= 1440 || Math.abs(value * 1440 - minutes) > 1e-6) throw Error();
  return String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
}
async function parse(buffer, mode = 'schedule') {
  if (mode !== 'schedule' && mode !== 'grades') throw Error('סוג ייבוא האקסל אינו נתמך. יש לבחור מערכת שעות או ציונים.');
  if (!(buffer instanceof ArrayBuffer) || !buffer.byteLength) throw badZip();
  if (buffer.byteLength > MAX_INPUT) throw Error('אפשר לייבא קובץ XLSX בגודל של עד 2 MB.');
  if (typeof DOMParser !== 'function' || typeof DecompressionStream !== 'function')
    throw Error('קריאת XLSX אינה זמינה בדפדפן הזה. יש לעדכן את Chrome או להעתיק את הטבלה מאקסל.');
  const tableLabel = mode === 'grades' ? 'ציונים' : 'מערכת שעות';
  const parser = mode === 'grades' ? globalThis.MFMidanetGrades : globalThis.MFMidanetImport;
  if (!parser || typeof parser.columnMap !== 'function' || typeof parser.parseRows !== 'function')
    throw Error(mode === 'grades' ? 'קורא הציונים לא נטען. יש לרענן את הדף ולנסות שוב.' : 'קורא מערכת השעות לא נטען. יש לרענן את הדף ולנסות שוב.');
  const zip = readZip(buffer);
  const packageRels = relationships(await xml(zip, '_rels/.rels', 'Relationships', REL), '');
  const offices = [...packageRels.values()].filter(relation => relation.type === OFFICE_REL + 'officeDocument');
  if (offices.length !== 1) throw badXml();
  const workbookPath = targetOf(offices[0]), workbook = await xml(zip, workbookPath, 'workbook');
  const slash = workbookPath.lastIndexOf('/');
  const relationPath = workbookPath.slice(0, slash + 1) + '_rels/' + workbookPath.slice(slash + 1) + '.rels';
  const relations = relationships(await xml(zip, relationPath, 'Relationships', REL), workbookPath);
  const stringParts = [...relations.values()].filter(relation => relation.type === OFFICE_REL + 'sharedStrings');
  if (stringParts.length > 1) throw badXml();
  let strings = [];
  if (stringParts.length) {
    const entries = children(await xml(zip, targetOf(stringParts[0]), 'sst'), 'si');
    if (entries.length > 64000) throw tooLarge();
    strings = entries.map(richText);
  }
  const sheetsRoot = one(workbook, 'sheets'), sheets = sheetsRoot ? children(sheetsRoot, 'sheet') : [];
  if (!sheets.length || sheets.length > 16) throw tooLarge();
  const candidates = [];
  for (const sheet of sheets) {
    const relation = relations.get(sheet.getAttributeNS(OFFICE_REL.slice(0, -1), 'id'));
    if (!relation) throw badXml();
    if (relation.type !== OFFICE_REL + 'worksheet') continue;
    const rows = worksheetRows(await xml(zip, targetOf(relation), 'worksheet'), strings);
    for (let i = 0; i < rows.length; i++) {
      const columns = parser.columnMap(rows[i].cells.map(cell => cell.text));
      if (columns) {
        if (Object.values(columns).some(index => rows[i].cells[index].formula || rows[i].cells[index].invalid)) throw badXml();
        candidates.push({rows, index: i, columns}); break;
      }
    }
  }
  if (!candidates.length) throw Error('לא זוהתה בקובץ האקסל טבלת ' + tableLabel + ' עם כותרות מתאימות. יש לבחור קובץ ' + tableLabel + ' ממידע־נט.');
  if (candidates.length > 1) throw Error('נמצאה טבלת ' + tableLabel + ' ביותר מגיליון אחד בקובץ האקסל. יש לשמור קובץ עם טבלת ' + tableLabel + ' אחת ולנסות שוב.');
  const table = candidates[0], width = table.rows[table.index].cells.length;
  const accepted = [], issues = [];
  let rejected = 0;
  for (const row of table.rows.slice(table.index)) {
    const cells = row.cells.map(cell => cell.text);
    const heading = parser.columnMap(cells);
    if (heading) {
      if (Object.keys(heading).length !== Object.keys(table.columns).length ||
          Object.keys(table.columns).some(key => heading[key] !== table.columns[key]))
        throw Error('סדר הכותרות משתנה בתוך גיליון האקסל. יש לייצא טבלת ' + tableLabel + ' אחת עם סדר עמודות קבוע.');
      if (Object.values(heading).some(index => row.cells[index].formula || row.cells[index].invalid)) throw badXml();
      accepted.push({cells, row: row.row}); continue;
    }
    if (cells.every(value => !value.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').trim())) continue;
    let message = '';
    const used = Object.values(table.columns).map(index => row.cells[index]).filter(Boolean);
    if (used.some(cell => cell.formula)) message = 'השורה כוללת נוסחת אקסל בשדה מיובא ולא נכללה. יש להמיר את הנוסחה לערך ולייבא שוב.';
    else if (used.some(cell => cell.invalid)) message = 'השורה כוללת ערך אקסל שאינו נתמך בשדה מיובא ולא נכללה.';
    if (!message && mode === 'schedule') {
      for (const key of ['time', 'end']) {
        const index = table.columns[key], cell = row.cells[index];
        if (cell && cell.numeric) {
          try {cells[index] = excelTime(cell.text);}
          catch {message = 'שעת אקסל אינה בטווח של יום אחד או אינה מדויקת לדקה; השורה לא נכללה.'; break;}
        }
      }
    }
    if (message) {issues.push({row: row.row, level: 'error', message}); rejected++; continue;}
    while (cells.length > width && cells[cells.length - 1] === '') cells.pop();
    while (cells.length < width) cells.push('');
    accepted.push({cells, row: row.row});
  }
  const result = parser.parseRows(accepted);
  result.issues = result.issues.concat(issues).sort((a, b) => a.row - b.row);
  result.sourceRows += rejected;
  return result;
}

globalThis.MFMidanetXlsx = Object.freeze({parse});
})();
