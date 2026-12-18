// Security helpers shared by the public form and the admin portal.
// This is a static demonstration: none of this replaces server-side validation, malware scanning or access control.

/** Only absolute http(s) URLs are accepted for candidate-supplied links. Returns '' when unsafe. */
export function safeUrl(value) {
  const v = String(value ?? '').trim();
  if (!v) return '';
  try {
    const u = new URL(v);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
    if (u.username || u.password) return '';
    return u.href;
  } catch { return ''; }
}

/** Host name for display ("instagram.com"), or ''. */
export const hostOf = (value) => { try { return new URL(value).hostname.replace(/^www\./, ''); } catch { return ''; } };

/** Plain text, control characters removed, length capped. */
export const cleanText = (value, max = 2000) => String(value ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max);

/**
 * Spreadsheet formula-injection protection (CSV / Excel exports): any cell starting with
 * = + - @, a tab or a carriage return is prefixed with an apostrophe so it is treated as text.
 */
export function sheetCell(value) {
  let s = Array.isArray(value) ? value.join('; ') : String(value ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return s;
}

export function csvCell(value) {
  const s = sheetCell(value);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const toCsv = (rows) => '\ufeff' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n');

const xmlEsc = (s) => String(s).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
/** SpreadsheetML 2003 workbook (opens in Excel / LibreOffice) — every cell is written as a String. */
export function toExcelXml(rows, sheetName = 'Candidates') {
  const body = rows.map((r) => `<Row>${r.map((c) => `<Cell><Data ss:Type="String">${xmlEsc(sheetCell(c))}</Data></Cell>`).join('')}</Row>`).join('');
  return `<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="${xmlEsc(sheetName.slice(0, 31))}"><Table>${body}</Table></Worksheet></Workbook>`;
}

export function downloadText(text, filename, type = 'text/plain') {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename; a.rel = 'noopener';
  document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}

// ---------- file checks (client-side only; production must re-validate and scan on the server)
const EXT = (name) => (String(name).toLowerCase().match(/\.([a-z0-9]+)$/) || [])[1] || '';
export const fileExt = EXT;

/**
 * Validates a File against a rule from data/settings.json → fileRules[kind]
 * ({ maxMB, accept[] }) and the global blocked list. Returns '' when acceptable, otherwise a message.
 */
export function checkFile(file, rule, blocked = []) {
  if (!file) return 'No file selected.';
  const ext = EXT(file.name);
  if (!ext) return 'The file has no extension.';
  if (blocked.includes(ext) || /\.(exe|bat|cmd|js|html?|svg)\./i.test(file.name)) return `.${ext} files are not accepted for security reasons.`;
  if (!(rule.accept || []).includes(ext)) return `Please choose a ${(rule.accept || []).map((e) => e.toUpperCase()).join(', ')} file.`;
  if (rule.mime?.length && file.type && !rule.mime.includes(file.type)) return 'The file type does not match its extension.';
  if (file.size > rule.maxMB * 1024 * 1024) return `The file is larger than ${rule.maxMB} MB.`;
  if (file.size === 0) return 'The file is empty.';
  return '';
}

export const fmtSize = (bytes) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
