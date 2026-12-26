import { parseCsv } from './template';

/** A spreadsheet's cells as text: .xlsx through read-excel-file (loaded only when needed), anything else as CSV. */
export async function readSpreadsheet(file: File): Promise<string[][]> {
  if (/\.xlsx$/i.test(file.name)) {
    const { readSheet } = await import('read-excel-file/browser');
    const rows = await readSheet(file);
    return rows.map((r) => r.map((c) => (c === null || c === undefined ? '' : c instanceof Date ? c.toISOString().slice(0, 10) : String(c))));
  }
  if (/\.xls$/i.test(file.name)) throw new Error('Old .xls files can’t be read. Save it as .xlsx or .csv first.');
  return parseCsv(await file.text());
}

/** A Word file as HTML, through mammoth (loaded only when needed), so the converter reads it like a pasted Google Doc. */
export async function readDocx(file: File): Promise<string> {
  const mammoth = await import('mammoth');
  const { value } = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
  return value;
}

/** Saves text as a file in the browser's downloads. */
export function download(name: string, text: string, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name.replace(/[\\/:*?"<>|]+/g, ' ').trim() });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
