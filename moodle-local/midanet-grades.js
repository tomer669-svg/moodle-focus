(() => {
'use strict';
if (globalThis.MFMidanetGrades) return;

// Explicit generic grade-table headings. These are not a claim that a live
// information portal's grade export has been verified. Display source grades
// as text; do not infer pass/fail, select an attempt, or calculate an average.
const MAX_BYTES = 1024 * 1024, MAX_ROWS = 1000, MAX_RECORDS = 500;
const BIDI = /[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;
const clean = value => String(value ?? '').replace(BIDI, '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
const headerKey = value => clean(value).toLocaleLowerCase().replace(/["'״׳:()[\]{}._\-/\\]/g, '').replace(/\s+/g, '');
const aliases = {
  title: ['שם הקורס', 'שם קורס', 'שם נושא', 'course name', 'course title'],
  courseCode: ['קוד קורס', 'מספר קורס', 'קוד נושא', 'course code'],
  semester: ['סמסטר', 'semester', 'term'],
  year: ['שנה', 'שנת לימודים', 'academic year', 'year'],
  grade: ['ציון', 'ציון סופי', 'grade', 'final grade'],
  credits: ['נקודות זכות', 'נקז', 'נז', 'credits'],
  status: ['סטטוס', 'מצב', 'status'],
  attempt: ['מועד', 'מועד בחינה', 'attempt', 'exam attempt']
};
const headers = new Map(Object.entries(aliases).flatMap(([key, labels]) => labels.map(label => [headerKey(label), key])));
const missingHeader = () => Error('לא זוהתה טבלת ציונים בכותרות הנתמכות. יש לכלול שם וקוד קורס (או שם וקוד נושא), ועמודת ציון אחת ברורה. אם הכותרות שונות, נדרש קובץ ייצוא או צילום של שורת הכותרות להתאמה.');

function columnMap(cells) {
  if (!Array.isArray(cells) || cells.length > 64 || cells.some(cell => typeof cell !== 'string' || cell.length > 4000)) return null;
  const columns = Object.create(null);
  for (let i = 0; i < cells.length; i++) {
    const key = headers.get(headerKey(cells[i]));
    if (!key) continue;
    if (columns[key] !== undefined) return null;
    columns[key] = i;
  }
  return ['title', 'courseCode', 'grade'].every(key => columns[key] !== undefined) ? columns : null;
}
function identifyTable(rows) {
  for (let i = 0; i < rows.length; i++) {
    const columns = columnMap(rows[i].cells);
    if (columns) return {rows, index: i, columns, score: Object.keys(columns).length};
  }
  return null;
}
function readRows(text, separator) {
  const rows = [];
  let cells = [], field = '', quoted = false, closed = false, line = 1, startLine = 1;
  function finishCell() {
    if (field.length > 4000) throw Error('תא בטבלת הציונים ארוך מדי.');
    cells.push(field); field = ''; closed = false;
    if (cells.length > 64) throw Error('טבלת הציונים מכילה יותר מדי עמודות.');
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
      if (!/\s/.test(ch)) throw Error('מבנה המרכאות בטבלה אינו תקין. נסה להעתיק שוב את טבלת הציונים.');
    } else if (ch === '"' && !field) quoted = true;
    else field += ch;
    if (field.length > 4000) throw Error('תא בטבלת הציונים ארוך מדי.');
  }
  if (quoted) throw Error('מרכאות לא נסגרו בקובץ. יש להעתיק את הטבלה שוב או לייצא CSV מחדש.');
  if (field || cells.length || closed) finishRow();
  return rows;
}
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
  if (errors.length === 3) throw errors[0];
  throw missingHeader();
}
function value(cells, columns, key, max, required = false) {
  const result = columns[key] === undefined ? '' : clean(cells[columns[key]]);
  if (required && !result) throw Error('חסרים שם או קוד קורס; השורה לא נכללה.');
  if (result.length > max) throw Error('אחד משדות השורה ארוך מדי; השורה לא נכללה.');
  return result;
}
function readCredits(text) {
  if (!text) return {credits: null};
  if (/^\d{1,3}(?:\.\d{1,3})?$|^\d{1,3},\d{1,2}$/.test(text)) return {credits: String(Number(text.replace(',', '.')))};
  return {credits: null, warning: 'נקודות הזכות אינן מספר חד־משמעי; הן לא נשמרו. שאר פרטי השורה מופיעים בתצוגה המקדימה.'};
}
function fingerprint(text) {
  let a = 2166136261, b = 3335557771;
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 16777619);
    b = Math.imul(b ^ (text.charCodeAt(i) + i), 2246822519);
  }
  return (a >>> 0).toString(36) + '_' + (b >>> 0).toString(36);
}
function parseTable(table) {
  const records = [], issues = [], seen = new Set(), ids = new Map();
  let duplicateCount = 0, sourceRows = 0;
  const width = table.rows[table.index].cells.length;
  for (const row of table.rows.slice(table.index + 1)) {
    if (row.cells.every(cell => !clean(cell))) continue;
    const repeated = columnMap(row.cells);
    if (repeated) {
      if (Object.keys(repeated).length !== Object.keys(table.columns).length || Object.keys(table.columns).some(key => repeated[key] !== table.columns[key]))
        throw Error('נמצאו כמה טבלאות ציונים במבנה עמודות שונה. יש לבחור טבלה אחת ולייבא מחדש.');
      continue;
    }
    sourceRows++;
    try {
      if (row.cells.length !== width) throw Error('מספר העמודות אינו תואם לכותרות; השורה לא נכללה.');
      const credit = readCredits(value(row.cells, table.columns, 'credits', 80));
      const record = {
        title: value(row.cells, table.columns, 'title', 250, true),
        courseCode: value(row.cells, table.columns, 'courseCode', 64, true),
        semester: value(row.cells, table.columns, 'semester', 60),
        year: value(row.cells, table.columns, 'year', 40),
        grade: value(row.cells, table.columns, 'grade', 80),
        credits: credit.credits,
        status: value(row.cells, table.columns, 'status', 80),
        attempt: value(row.cells, table.columns, 'attempt', 60),
        cid: null
      };
      if (credit.warning) issues.push({row: row.row, level: 'warning', message: credit.warning});
      const signature = JSON.stringify(record);
      if (seen.has(signature)) {duplicateCount++; continue;}
      seen.add(signature);
      let id = 'mg_' + fingerprint(signature), collision = 0;
      while (ids.has(id) && ids.get(id) !== signature) id = 'mg_' + fingerprint(signature) + '_' + (++collision);
      ids.set(id, signature);
      records.push({id, ...record});
    } catch (error) {issues.push({row: row.row, level: 'error', message: error.message});}
    if (records.length > MAX_RECORDS) throw Error('אפשר לייבא עד 500 רשומות ציונים בכל פעם.');
  }
  return {records, issues, duplicateCount, sourceRows};
}
function parse(input) {
  if (typeof input !== 'string' || !input.trim()) throw Error('יש להדביק טבלת ציונים או לבחור קובץ XLSX/CSV/TSV.');
  if (input.length > MAX_BYTES || new TextEncoder().encode(input).length > MAX_BYTES) throw Error('אפשר לייבא טבלה בגודל של עד 1 MB.');
  const text = input.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
  if (/\u0000/.test(text) || /^PK\x03\x04|^\u00d0\u00cf\u0011\u00e0/.test(text) || /^\s*(?:<!doctype|<html|<table|<\?xml|<workbook)\b/i.test(text))
    throw Error('לקובץ XLSX יש להשתמש בכפתור בחירת קובץ. לקובצי XLS ישנים או HTML: פתח באקסל והעתק את טבלת הציונים עם הכותרות, או שמור כ־CSV UTF-8.');
  return parseTable(selectTable(text));
}
function parseRows(input) {
  if (!Array.isArray(input) || !input.length) throw Error('לא נמצאו שורות בטבלת הציונים.');
  if (input.length > MAX_ROWS) throw Error('אפשר לייבא עד 1,000 שורות בכל פעם.');
  const rows = [], encoder = new TextEncoder();
  let bytes = 0, previousRow = 0;
  for (const source of input) {
    if (!source || typeof source !== 'object' || Array.isArray(source) || !Number.isSafeInteger(source.row) || source.row <= previousRow || !Array.isArray(source.cells))
      throw Error('מבנה שורות הטבלה אינו תקין.');
    previousRow = source.row;
    if (source.cells.length > 64) throw Error('טבלת הציונים מכילה יותר מדי עמודות.');
    const cells = [];
    for (const cell of source.cells) {
      if (typeof cell !== 'string' || cell.includes('\u0000')) throw Error('תא בטבלה אינו טקסט תקין.');
      if (cell.length > 4000) throw Error('תא בטבלת הציונים ארוך מדי.');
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

globalThis.MFMidanetGrades = Object.freeze({parse, parseRows, columnMap});
})();
