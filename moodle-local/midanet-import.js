(() => {
'use strict';
if (globalThis.MFMidanetImport) return;

// A local, allowlisted table reader. It neither evaluates cell contents nor
// contacts the portal. CSV and locally decoded XLSX rows use the same schema.
const MAX_BYTES = 1024 * 1024, MAX_ROWS = 1000, MAX_LESSONS = 500;
const BIDI = /[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;
const plain = value => String(value ?? '').replace(BIDI, '').replace(/\u00a0/g, ' ');
const clean = value => plain(value).replace(/\s+/g, ' ').trim();
const headerKey = value => clean(value).toLocaleLowerCase().replace(/["'״׳:()[\]{}._\-/\\]/g, '').replace(/\s+/g, '');
const aliases = {
  title: ['שם הקורס', 'שם קורס', 'שם נושא', 'course name', 'course title'],
  courseCode: ['קוד קורס', 'מספר קורס', 'קוד נושא', 'course code'],
  semester: ['סמסטר', 'semester', 'term'],
  dayTimes: ['יום ושעות', 'יום ושעה', 'day and time'],
  weekday: ['יום', 'יום בשבוע', 'day', 'weekday'],
  time: ['שעת התחלה', 'התחלה', 'מ-שעה', 'start', 'start time'],
  end: ['שעת סיום', 'סיום', 'עד-שעה', 'end', 'end time'],
  room: ['חדר', 'כיתה', 'room'],
  lecturer: ['שם המרצה', 'מרצה', 'lecturer'],
  campus: ['אתר', 'קמפוס', 'campus']
};
const headers = new Map(Object.entries(aliases).flatMap(([key, labels]) => labels.map(label => [headerKey(label), key])));
// The homepage export lists dated meetings rather than a recurring semester.
// Keep its three observed headings separate from the weekly-table aliases.
const datedHeaders = new Map([['תאריך ושעה','dateTime'],['כותרת','title'],['כיתה','room']].map(([label,key]) => [headerKey(label),key]));

function readRows(text, separator) {
  const rows = [];
  let cells = [], field = '', quoted = false, closed = false, line = 1, startLine = 1;
  function finishCell() {
    if (field.length > 4000) throw Error('תא בטבלה ארוך מדי. יש להעתיק רק את טבלת מערכת השעות.');
    cells.push(field); field = ''; closed = false;
    if (cells.length > 64) throw Error('הטבלה מכילה יותר מדי עמודות. יש להעתיק רק את טבלת מערכת השעות.');
  }
  function finishRow() {
    finishCell(); rows.push({cells, row: startLine}); cells = [];
    if (rows.length > MAX_ROWS) throw Error('אפשר לייבא עד 1,000 שורות בכל פעם.');
  }
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {field += '"'; i++;}
        else {quoted = false; closed = true;}
      } else {field += ch; if (ch === '\n') line++;}
    } else if (ch === separator) finishCell();
    else if (ch === '\n') {finishRow(); line++; startLine = line;}
    else if (closed) {
      if (!/\s/.test(ch)) throw Error('מבנה המרכאות בטבלה אינו תקין. נסה להעתיק שוב את הטבלה מאקסל.');
    } else if (ch === '"' && !field) quoted = true;
    else field += ch;
    if (field.length > 4000) throw Error('תא בטבלה ארוך מדי. יש להעתיק רק את טבלת מערכת השעות.');
  }
  if (quoted) throw Error('מרכאות לא נסגרו בקובץ. נסה להעתיק את הטבלה מאקסל או לייצא CSV מחדש.');
  if (field || cells.length || closed) finishRow();
  return rows;
}

function columnMap(cells) {
  if (!Array.isArray(cells) || cells.length > 64 || cells.some(cell => typeof cell !== 'string' || cell.length > 4000)) return null;
  if (cells.some(cell => ['dateTime','title'].includes(datedHeaders.get(headerKey(cell))))) {
    if (cells.length !== 3) return null;
    const columns = Object.create(null);
    for (let i = 0; i < cells.length; i++) {
      const key = datedHeaders.get(headerKey(cells[i]));
      if (!key || columns[key] !== undefined) return null;
      columns[key] = i;
    }
    return Object.keys(columns).length === 3 ? columns : null;
  }
  const columns = Object.create(null);
  for (let i = 0; i < cells.length; i++) {
    const key = headers.get(headerKey(cells[i]));
    if (!key) continue;
    if (columns[key] !== undefined) return null;
    columns[key] = i;
  }
  return columns.title !== undefined && columns.courseCode !== undefined &&
    (columns.dayTimes !== undefined || ['weekday', 'time', 'end'].every(key => columns[key] !== undefined)) ? columns : null;
}

function identifyTable(rows) {
  for (let i = 0; i < rows.length; i++) {
    const columns = columnMap(rows[i].cells);
    if (columns) return {rows, index: i, columns, score: Object.keys(columns).length};
  }
  return null;
}
const missingHeader = () => Error('לא זוהתה טבלת מערכת שעות. למפגשים מתוארכים יש לכלול תאריך ושעה, כותרת וכיתה. למערכת שבועית יש לכלול שם וקוד קורס (או שם וקוד נושא), ויום ושעות (או יום, שעת התחלה ושעת סיום).');

function selectTable(text) {
  const candidates = [], errors = [];
  for (const separator of ['\t', ',', ';']) {
    try {
      const candidate = identifyTable(readRows(text, separator));
      if (candidate) candidates.push(candidate);
    } catch (error) {errors.push(error);}
  }
  candidates.sort((a, b) => b.score - a.score || a.index - b.index);
  if (candidates.length) return candidates[0];
  // A failed parse must not be confused with a table whose schema is unknown.
  if (errors.length === 3) throw errors[0];
  throw missingHeader();
}

const dayNames = new Map([
  ['ראשון', 0], ['א', 0], ['sunday', 0], ['sun', 0],
  ['שני', 1], ['ב', 1], ['monday', 1], ['mon', 1],
  ['שלישי', 2], ['ג', 2], ['tuesday', 2], ['tue', 2],
  ['רביעי', 3], ['ד', 3], ['wednesday', 3], ['wed', 3],
  ['חמישי', 4], ['ה', 4], ['thursday', 4], ['thu', 4],
  ['שישי', 5], ['ו', 5], ['friday', 5], ['fri', 5],
  ['שבת', 6], ['ש', 6], ['saturday', 6], ['sat', 6]
]);
function weekday(value) {
  const text = clean(value).toLowerCase().replace(/^יום\s*/, '').replace(/["'״׳.]/g, '').trim();
  if (!dayNames.has(text)) throw Error('יום בשבוע לא זוהה; השורה לא נכללה.');
  return dayNames.get(text);
}
function time(value) {
  const text = clean(value), match = /^(\d{1,2}):([0-5]\d)$/.exec(text);
  if (!match || Number(match[1]) > 23) throw Error('שעת התחלה או סיום אינה תקינה; השורה לא נכללה.');
  return match[1].padStart(2, '0') + ':' + match[2];
}
function hours(start, end, reversible) {
  start = time(start); end = time(end);
  let reversed = false;
  if (start > end && reversible) {[start, end] = [end, start]; reversed = true;}
  const minutes = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  if (end <= start || minutes(end) - minutes(start) > 12 * 60)
    throw Error('טווח השעות לא תקין או חוצה חצות; השורה לא נכללה.');
  return {time: start, end, reversed};
}
function occurrences(cells, columns) {
  if (columns.dateTime !== undefined) {
    const match = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}:\d{2}) - (\d{2}:\d{2})$/.exec(clean(cells[columns.dateTime]));
    if (!match) throw Error('תאריך ושעה אינם בפורמט DD/MM/YYYY HH:mm - HH:mm; השורה לא נכללה.');
    const date = match[3] + '-' + match[2] + '-' + match[1], parsed = new Date(date + 'T12:00:00Z');
    if (!Number.isFinite(+parsed) || String(parsed.getUTCFullYear()) !== match[3] || parsed.toISOString().slice(0,10) !== date)
      throw Error('תאריך המפגש אינו תקין; השורה לא נכללה.');
    return [{date, weekday: parsed.getUTCDay(), ...hours(match[4], match[5], false)}];
  }
  if (columns.dayTimes === undefined) {
    return [{weekday: weekday(cells[columns.weekday]), ...hours(cells[columns.time], cells[columns.end], false)}];
  }
  const value = plain(cells[columns.dayTimes]).replace(/[–—−־]/g, '-').trim();
  const groups = value.split(/\n+|;/).map(x => x.trim()).filter(Boolean);
  if (!groups.length || groups.length > 14) throw Error('לא זוהו יום ושעות ברורים; השורה לא נכללה.');
  return groups.map(group => {
    const match = /^(.*?)\s+(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})$/.exec(group);
    if (!match) throw Error('יום ושעות אינם בפורמט מזוהה; השורה לא נכללה.');
    return {weekday: weekday(match[1]), ...hours(match[2], match[3], true)};
  });
}
function value(cells, columns, key, max, required = false) {
  const result = columns[key] === undefined ? '' : clean(cells[columns[key]]);
  if (required && !result) throw Error('חסרים שם או קוד קורס; השורה לא נכללה.');
  if (result.length > max) throw Error('אחד משדות השורה ארוך מדי; השורה לא נכללה.');
  return result;
}
function fingerprint(text) {
  let a = 2166136261, b = 3335557771;
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 16777619);
    b = Math.imul(b ^ (text.charCodeAt(i) + i), 2246822519);
  }
  return (a >>> 0).toString(36) + '_' + (b >>> 0).toString(36);
}

function parse(input) {
  if (typeof input !== 'string' || !input.trim()) throw Error('יש להדביק טבלה או לבחור קובץ XLSX/CSV/TSV.');
  if (input.length > MAX_BYTES || new TextEncoder().encode(input).length > MAX_BYTES)
    throw Error('אפשר לייבא קובץ בגודל של עד 1 MB.');
  const text = input.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
  if (/\u0000/.test(text) || /^PK\x03\x04|^\u00d0\u00cf\u0011\u00e0/.test(text) || /^\s*(?:<!doctype|<html|<table|<\?xml|<workbook)\b/i.test(text))
    throw Error('לקובץ XLSX יש להשתמש בכפתור בחירת קובץ. לקובצי XLS ישנים או HTML: פתח באקסל והעתק את טבלת מערכת השעות עם הכותרות, או שמור כ־CSV UTF-8.');
  return parseTable(selectTable(text));
}

// Typed spreadsheet adapters supply already decoded text, retaining source row
// numbers. Do not coerce numbers/formulas here: only the adapter knows cell type.
function parseRows(input) {
  if (!Array.isArray(input) || !input.length) throw Error('לא נמצאו שורות בטבלת מערכת השעות.');
  if (input.length > MAX_ROWS) throw Error('אפשר לייבא עד 1,000 שורות בכל פעם.');
  const rows = [], encoder = new TextEncoder();
  let bytes = 0, previousRow = 0;
  for (const source of input) {
    if (!source || typeof source !== 'object' || Array.isArray(source) || !Number.isSafeInteger(source.row) || source.row <= previousRow || !Array.isArray(source.cells))
      throw Error('מבנה שורות הטבלה אינו תקין.');
    previousRow = source.row;
    if (source.cells.length > 64) throw Error('הטבלה מכילה יותר מדי עמודות.');
    const cells = [];
    for (const cell of source.cells) {
      if (typeof cell !== 'string' || cell.includes('\u0000')) throw Error('תא בטבלה אינו טקסט תקין.');
      if (cell.length > 4000) throw Error('תא בטבלה ארוך מדי.');
      bytes += encoder.encode(cell).length + 1;
      if (bytes > MAX_BYTES) throw Error('אפשר לייבא טבלה בגודל של עד 1 MB.');
      cells.push(cell);
    }
    bytes++;
    if (bytes > MAX_BYTES) throw Error('אפשר לייבא טבלה בגודל של עד 1 MB.');
    rows.push({cells, row: source.row});
  }
  const table = identifyTable(rows);
  if (!table) throw missingHeader();
  return parseTable(table);
}

function parseTable(table) {
  const lessons = [], issues = [], seen = new Set(), ids = new Map();
  let duplicateCount = 0, sourceRows = 0;
  const width = table.rows[table.index].cells.length;
  const dated = table.columns.dateTime !== undefined;
  const rows = table.rows.slice(table.index + 1).filter(row => row.cells.some(cell => clean(cell)));
  for (const row of rows) {
    const repeatedHeader = columnMap(row.cells);
    if (repeatedHeader) {
      if (Object.keys(repeatedHeader).length !== Object.keys(table.columns).length ||
          Object.keys(table.columns).some(key => repeatedHeader[key] !== table.columns[key]))
        throw Error('נמצאו כמה טבלאות במבנה עמודות שונה. יש לבחור טבלת מערכת שעות אחת ולייבא מחדש.');
      continue; // only an identical canonical page heading may repeat
    }
    sourceRows++;
    const filled = row.cells.filter(cell => clean(cell));
    if (dated && row === rows[rows.length - 1] && filled.length === 1 && !/\d/.test(filled[0])) {
      issues.push({row: row.row, level: 'warning', message: 'שורת טקסט מסיימת שאינה מפגש מתוארך לא נכללה.'});
      continue;
    }
    try {
      if (row.cells.length !== width) throw Error('מספר העמודות אינו תואם לכותרות; השורה לא נכללה.');
      const base = {
        title: value(row.cells, table.columns, 'title', 250, true),
        courseCode: value(row.cells, table.columns, 'courseCode', 64, !dated),
        semester: value(row.cells, table.columns, 'semester', 60),
        room: value(row.cells, table.columns, 'room', 120),
        lecturer: value(row.cells, table.columns, 'lecturer', 160),
        campus: value(row.cells, table.columns, 'campus', 120),
        cid: null
      };
      const times = occurrences(row.cells, table.columns);
      if (times.some(x => x.reversed)) issues.push({row: row.row, level: 'warning', message: 'סדר השעות הותאם לטווח מוקדם–מאוחר. יש לבדוק את שעות ההתחלה והסיום בתצוגה המקדימה.'});
      for (const item of times) {
        const normalized = {...base, weekday: item.weekday, time: item.time, end: item.end};
        if (item.date !== undefined) normalized.date = item.date;
        const signature = JSON.stringify(normalized);
        if (seen.has(signature)) {duplicateCount++; continue;}
        seen.add(signature);
        let id = 'mn_' + fingerprint(signature), collision = 0;
        while (ids.has(id) && ids.get(id) !== signature) id = 'mn_' + fingerprint(signature) + '_' + (++collision);
        ids.set(id, signature);
        lessons.push({id, ...normalized});
      }
    } catch (error) {issues.push({row: row.row, level: 'error', message: error.message});}
    if (lessons.length > MAX_LESSONS) throw Error('אפשר לייבא עד 500 שיעורים בכל פעם. יש לצמצם את הטבלה.');
  }
  return {lessons, issues, duplicateCount, sourceRows};
}

globalThis.MFMidanetImport = Object.freeze({parse, parseRows, columnMap});
})();
