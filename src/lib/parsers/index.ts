import * as XLSX from 'xlsx';
import type {
  ParseResult,
  ParsedTransaction,
  ParserDiagnostics,
  StatementSource,
} from '../types';
import { parseCsvMatrix } from './csv';
import { isPaytmMatrix, parsePaytmMatrix, parsePaytmPdfText } from './paytm';
import { parsePhonePeCsv, parsePhonePePdfText } from './phonepe';
import { parseGPayPdfText } from './gpay';
import { parseBankCsv, parseBankPdfText } from './bankFallback';
import { extractPdfText, PdfPasswordError } from './pdfReader';

export { PdfPasswordError, warmPdfEngine } from './pdfReader';
export { parsePaytmRows, parsePaytmMatrix, parsePaytmPdfText } from './paytm';
export { parsePhonePePdfText, parsePhonePeCsv } from './phonepe';
export { parseGPayPdfText } from './gpay';
export { parseBankCsv, parseBankPdfText, extractUpiMerchantFromNarration } from './bankFallback';
export { normalizeMerchantAndCategory, cleanMerchantString } from './normalize';

export function detectPdfStatementSource(text: string): StatementSource {
  const sample = text.slice(0, 4000);
  if (/phonepe|transaction\s+statement\s+for/i.test(sample) && /\b(DEBIT|CREDIT)\b/.test(sample)) {
    return 'phonepe';
  }
  if (/google\s*pay|gpay|upi\s+transaction\s+id/i.test(sample)) {
    return 'gpay';
  }
  if (/paytm|one97|passbook|wallet\s*&\s*upi/i.test(sample)) {
    return 'paytm';
  }
  return 'bank_fallback';
}

export function parseStatementText(
  text: string,
  hintSource?: StatementSource
): { transactions: ParsedTransaction[]; source: StatementSource } {
  const source = hintSource ?? detectPdfStatementSource(text);

  if (source === 'phonepe') {
    const txns = parsePhonePePdfText(text);
    if (txns.length > 0) return { transactions: txns, source: 'phonepe' };
  }
  if (source === 'gpay') {
    const txns = parseGPayPdfText(text);
    if (txns.length > 0) return { transactions: txns, source: 'gpay' };
  }
  if (source === 'paytm') {
    const txns = parsePaytmPdfText(text);
    if (txns.length > 0) return { transactions: txns, source: 'paytm' };
  }

  // Fallback chain if detected parser returned 0
  const fallback = parseBankPdfText(text);
  if (fallback.length > 0) return { transactions: fallback, source: 'bank_fallback' };

  const phonepeTry = parsePhonePePdfText(text);
  if (phonepeTry.length > 0) return { transactions: phonepeTry, source: 'phonepe' };

  const gpayTry = parseGPayPdfText(text);
  if (gpayTry.length > 0) return { transactions: gpayTry, source: 'gpay' };

  return { transactions: [], source };
}

export function parseCsvTextAuto(text: string): {
  transactions: ParsedTransaction[];
  source: StatementSource;
} {
  const matrix = parseCsvMatrix(text);
  if (isPaytmMatrix(matrix)) {
    const txns = parsePaytmMatrix(matrix);
    if (txns.length > 0) return { transactions: txns, source: 'paytm' };
  }

  if (/phonepe|paid\s+to|received\s+from/i.test(text.slice(0, 2000))) {
    const txns = parsePhonePeCsv(text);
    if (txns.length > 0) return { transactions: txns, source: 'phonepe' };
  }

  const bankTxns = parseBankCsv(text);
  if (bankTxns.length > 0) return { transactions: bankTxns, source: 'bank_fallback' };

  const phonepeTxns = parsePhonePeCsv(text);
  if (phonepeTxns.length > 0) return { transactions: phonepeTxns, source: 'phonepe' };

  return { transactions: [], source: 'bank_fallback' };
}

function buildDiagnostics(
  fileType: ParserDiagnostics['fileType'],
  detectedSource: StatementSource,
  lines: string[]
): ParserDiagnostics {
  const nonEmpty = lines.map((l) => l.trim()).filter(Boolean);
  return {
    fileType,
    detectedSource,
    extractedLineCount: nonEmpty.length,
    redactedSampleLines: nonEmpty
      .slice(0, 5)
      .map((l) => l.replace(/\d/g, '#').slice(0, 140)),
  };
}

export async function parseStatementFile(
  file: File,
  password?: string
): Promise<ParseResult> {
  const fileName = file.name;
  const lower = fileName.toLowerCase();
  const warnings: string[] = [];

  if (lower.endsWith('.pdf')) {
    const buffer = await file.arrayBuffer();
    const text = await extractPdfText(buffer, password);
    const { transactions, source } = parseStatementText(text);
    const lines = text.split(/\r?\n/);
    if (transactions.length === 0) {
      warnings.push(
        'Could not detect standard UPI transactions in this PDF. Try exporting CSV/XLSX or a different statement format.'
      );
    }
    const hasTimestamps = transactions.some((t) => t.hour !== undefined);
    return {
      transactions,
      source,
      fileName,
      hasTimestamps,
      warnings,
      diagnostics: buildDiagnostics('pdf', source, lines),
    };
  }

  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array', cellDates: false });
    let allTxns: ParsedTransaction[] = [];
    let detectedSource: StatementSource = 'paytm';
    const previewLines: string[] = [];

    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
        header: 1,
        raw: false,
        defval: '',
      });
      if (previewLines.length === 0) {
        matrix.forEach((r) => {
          const joined = (r || []).map((c) => String(c ?? '').trim()).filter(Boolean).join(' | ');
          if (joined) previewLines.push(joined);
        });
      }
      if (isPaytmMatrix(matrix)) {
        allTxns = allTxns.concat(parsePaytmMatrix(matrix));
        detectedSource = 'paytm';
      } else {
        const csv = XLSX.utils.sheet_to_csv(sheet);
        const res = parseCsvTextAuto(csv);
        if (res.transactions.length > 0) {
          allTxns = allTxns.concat(res.transactions);
          detectedSource = res.source;
        }
      }
    }

    if (allTxns.length === 0) {
      warnings.push('No valid UPI transactions found in this Excel workbook.');
    }
    const hasTimestamps = allTxns.some((t) => t.hour !== undefined);
    return {
      transactions: allTxns,
      source: detectedSource,
      fileName,
      hasTimestamps,
      warnings,
      diagnostics: buildDiagnostics('xlsx', detectedSource, previewLines),
    };
  }

  if (lower.endsWith('.csv') || lower.endsWith('.txt')) {
    const text = await file.text();
    const { transactions, source } = parseCsvTextAuto(text);
    const lines = text.split(/\r?\n/);
    if (transactions.length === 0) {
      warnings.push('No valid transactions found in this CSV file.');
    }
    const hasTimestamps = transactions.some((t) => t.hour !== undefined);
    return {
      transactions,
      source,
      fileName,
      hasTimestamps,
      warnings,
      diagnostics: buildDiagnostics('csv', source, lines),
    };
  }

  throw new Error(
    `Unsupported file format (${fileName}). Please upload a .pdf, .xlsx, .xls, or .csv statement.`
  );
}
