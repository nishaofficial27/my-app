import Papa from 'papaparse';
import * as XLSX from 'xlsx';

export const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

export interface ParsedWorkbook {
  fileName: string;
  fileSizeBytes: number;
  fileFormat: 'csv' | 'xlsx' | 'xls';
  sheetNames: string[];
  selectedSheet: string | null;
  headers: string[];
  rows: Record<string, unknown>[];
  workbookRef?: XLSX.WorkBook;
}

function sanitizeHeaders(rawHeaders: unknown[]): string[] {
  const seen = new Map<string, number>();
  return rawHeaders.map((h, idx) => {
    const base = String(h ?? '').trim() || `Column_${idx + 1}`;
    const count = seen.get(base) || 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}_${count + 1}`;
  });
}

function normalizeRow(
  rawRow: Record<string, unknown>,
  headerMap: Map<string, string>
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [origKey, cleanKey] of headerMap.entries()) {
    const val = rawRow[origKey];
    out[cleanKey] = val === undefined ? null : val;
  }
  return out;
}

export function extractExcelSheet(
  workbook: XLSX.WorkBook,
  sheetName: string,
  fileName: string,
  fileSizeBytes: number,
  fileFormat: 'xlsx' | 'xls'
): ParsedWorkbook {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) {
    throw new Error(`Worksheet "${sheetName}" could not be found in the workbook.`);
  }

  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: null,
    blankrows: false,
    raw: true,
  });

  if (!matrix || matrix.length === 0) {
    throw new Error(`Worksheet "${sheetName}" is empty.`);
  }

  const rawHeaderRow = matrix[0] || [];
  const nonEmptyHeaderCount = rawHeaderRow.filter(
    (cell) => cell !== null && String(cell).trim() !== ''
  ).length;

  if (nonEmptyHeaderCount === 0) {
    throw new Error(`Worksheet "${sheetName}" does not contain valid column headers in the first row.`);
  }

  const headers = sanitizeHeaders(rawHeaderRow);
  const rows: Record<string, unknown>[] = [];

  for (let r = 1; r < matrix.length; r++) {
    const rowArr = matrix[r] || [];
    const hasAnyValue = rowArr.some(
      (cell) => cell !== null && cell !== undefined && String(cell).trim() !== ''
    );
    if (!hasAnyValue) continue;

    const record: Record<string, unknown> = {};
    for (let c = 0; c < headers.length; c++) {
      let cellVal = rowArr[c] ?? null;
      if (cellVal instanceof Date && !Number.isNaN(cellVal.getTime())) {
        cellVal = cellVal.toISOString().split('T')[0];
      }
      record[headers[c]] = cellVal;
    }
    rows.push(record);
  }

  if (rows.length === 0) {
    throw new Error(`Worksheet "${sheetName}" contains headers but no data rows.`);
  }

  return {
    fileName,
    fileSizeBytes,
    fileFormat,
    sheetNames: workbook.SheetNames,
    selectedSheet: sheetName,
    headers,
    rows,
    workbookRef: workbook,
  };
}

export async function parseDatasetFile(file: File): Promise<ParsedWorkbook> {
  if (!file) {
    throw new Error('No file was provided.');
  }
  if (file.size === 0) {
    throw new Error('The selected file is empty (0 bytes).');
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error(
      `File exceeds the ${(MAX_FILE_SIZE_BYTES / (1024 * 1024)).toFixed(0)} MB upload limit.`
    );
  }

  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.csv')) {
    return parseCsvFile(file);
  }
  if (lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls')) {
    const format: 'xlsx' | 'xls' = lowerName.endsWith('.xlsx') ? 'xlsx' : 'xls';
    return parseExcelFile(file, format);
  }

  throw new Error('Unsupported file format. Please upload a .csv, .xlsx, or .xls dataset.');
}

async function parseCsvFile(file: File): Promise<ParsedWorkbook> {
  const text = await file.text();
  if (!text.trim()) {
    throw new Error('The CSV file contains no readable data.');
  }

  return new Promise<ParsedWorkbook>((resolve, reject) => {
    Papa.parse<Record<string, unknown>>(text, {
      header: true,
      skipEmptyLines: 'greedy',
      dynamicTyping: false,
      complete: (results) => {
        if (results.errors && results.errors.length > 0) {
          const fatal = results.errors.find(
            (e) => e.type === 'Quotes' || e.type === 'Delimiter'
          );
          if (fatal && results.data.length === 0) {
            reject(new Error(`CSV parsing failed: ${fatal.message}`));
            return;
          }
        }

        const rawFields = results.meta.fields || [];
        if (rawFields.length === 0) {
          reject(new Error('Could not detect any column headers in the CSV file.'));
          return;
        }

        const cleanHeaders = sanitizeHeaders(rawFields);
        const headerMap = new Map<string, string>();
        rawFields.forEach((orig, idx) => headerMap.set(orig, cleanHeaders[idx]));

        const rows = (results.data || [])
          .map((row) => normalizeRow(row, headerMap))
          .filter((row) =>
            Object.values(row).some(
              (v) => v !== null && v !== undefined && String(v).trim() !== ''
            )
          );

        if (rows.length === 0) {
          reject(new Error('The CSV file contains headers but zero data rows.'));
          return;
        }

        resolve({
          fileName: file.name,
          fileSizeBytes: file.size,
          fileFormat: 'csv',
          sheetNames: [],
          selectedSheet: null,
          headers: cleanHeaders,
          rows,
        });
      },
      error: (err: Error) => {
        reject(new Error(`Unable to parse CSV file: ${err.message}`));
      },
    });
  });
}

async function parseExcelFile(file: File, format: 'xlsx' | 'xls'): Promise<ParsedWorkbook> {
  let buffer: ArrayBuffer;
  try {
    buffer = await file.arrayBuffer();
  } catch {
    throw new Error('Failed to read the Excel file bytes.');
  }

  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  } catch {
    throw new Error('The Excel file appears corrupt or unreadable.');
  }

  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error('The Excel workbook contains no worksheets.');
  }

  // Pick the first non-empty worksheet if available, else the first sheet
  for (const sheetName of workbook.SheetNames) {
    try {
      return extractExcelSheet(workbook, sheetName, file.name, file.size, format);
    } catch {
      // try next sheet
    }
  }

  throw new Error('All worksheets in this Excel workbook appear empty or unreadable.');
}
