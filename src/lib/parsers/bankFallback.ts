import type { ParsedTransaction, TransactionDirection } from '../types';
import { parseCsvMatrix, matrixToObjects } from './csv';
import {
  normalizeMerchantAndCategory,
  parseFlexibleDate,
  parseINRNumber,
  parseSignedINR,
} from './normalize';

/**
 * Extracts merchant name from Indian bank UPI narration strings like:
 * - UPI/CR/604512345678/ZOMATO ONLINE/HDFC/zomato@hdfcbank
 * - UPI-ZOMATO-zomato@paytm-123456789012-Payment
 * - UPI/DR/123456/SWIGGY/YESB/...
 * - TO TRANSFER-UPI/DR/123456/RAPIDO/...
 */
export function extractUpiMerchantFromNarration(narration: string): string {
  const s = narration.trim();

  // Pattern 1: Slash-delimited (SBI / ICICI / Axis / Kotak)
  if (/upi\//i.test(s)) {
    const parts = s.split('/').map((p) => p.trim()).filter(Boolean);
    const upiIdx = parts.findIndex((p) => /upi$/i.test(p));
    if (upiIdx !== -1) {
      // Skip CR/DR and numeric ref IDs to find the merchant segment
      for (let k = upiIdx + 1; k < parts.length; k++) {
        const seg = parts[k];
        if (/^(cr|dr|p2m|p2a|pay|rev)$/i.test(seg)) continue;
        if (/^\d{6,}$/.test(seg)) continue;
        if (seg.includes('@')) continue;
        return seg;
      }
    }
  }

  // Pattern 2: Hyphen-delimited (HDFC: UPI-MERCHANT-HANDLE-REF-REMARKS)
  if (/^upi-/i.test(s) || /\bupi-[a-z0-9]/i.test(s)) {
    const cleaned = s.replace(/^.*?\bupi-/i, '');
    const parts = cleaned.split('-').map((p) => p.trim()).filter(Boolean);
    for (const seg of parts) {
      if (/^(cr|dr)$/i.test(seg)) continue;
      if (/^\d{6,}$/.test(seg)) continue;
      if (seg.includes('@')) continue;
      return seg;
    }
  }

  return s;
}

export function parseBankCsv(text: string): ParsedTransaction[] {
  const matrix = parseCsvMatrix(text);
  const rows = matrixToObjects(matrix, [
    /date/i,
    /narration|description|particulars|remarks|details/i,
    /withdrawal|debit|deposit|credit|amount/i,
  ]);

  const out: ParsedTransaction[] = [];

  rows.forEach((row, idx) => {
    const keys = Object.keys(row);
    const getVal = (rx: RegExp) => {
      const k = keys.find((key) => rx.test(key.trim()));
      return k ? String(row[k] ?? '').trim() : '';
    };

    const dateStr = getVal(/^(txn\s*date|transaction\s*date|date|value\s*date)$/i) || getVal(/date/i);
    if (!dateStr) return;

    const timeStr = getVal(/time/i);
    const parsedDate = parseFlexibleDate(dateStr, timeStr || undefined);
    if (!parsedDate) return;

    const narration = getVal(/narration|description|particulars|details|remarks/i);
    if (!narration) return;

    const debitStr = getVal(/withdrawal|debit\s*amt|debit/i);
    const creditStr = getVal(/deposit|credit\s*amt|credit/i);
    const amountStr = getVal(/^amount/i);
    const typeStr = getVal(/dr\/cr|type/i);

    let amount: number | null = null;
    let direction: TransactionDirection = 'DEBIT';

    const deb = parseINRNumber(debitStr);
    const cred = parseINRNumber(creditStr);

    if (deb && deb > 0) {
      amount = deb;
      direction = 'DEBIT';
    } else if (cred && cred > 0) {
      amount = cred;
      direction = 'CREDIT';
    } else if (amountStr) {
      const signed = parseSignedINR(amountStr);
      if (signed) {
        amount = signed.amount;
        if (typeStr) {
          direction = /cr|credit|\+/i.test(typeStr) ? 'CREDIT' : 'DEBIT';
        } else if (signed.sign === 1) {
          direction = 'CREDIT';
        } else if (signed.sign === -1) {
          direction = 'DEBIT';
        } else {
          direction = /cr|credit|\+/i.test(amountStr) ? 'CREDIT' : 'DEBIT';
        }
      }
    }

    if (!amount || amount <= 0) return;

    const extracted = extractUpiMerchantFromNarration(narration);
    const { merchant, category } = normalizeMerchantAndCategory(extracted, amount);

    out.push({
      id: `bank-csv-${idx}-${parsedDate.dateISO}`,
      date: parsedDate.date,
      dateISO: parsedDate.dateISO,
      time: parsedDate.time,
      hour: parsedDate.hour,
      rawMerchant: narration,
      merchant,
      amount,
      direction,
      category,
      source: 'bank_fallback',
    });
  });

  return out;
}

export function parseBankPdfText(text: string): ParsedTransaction[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const out: ParsedTransaction[] = [];
  const DATE_START =
    /^(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{1,2}[\s-]+[A-Za-z]{3,9}[,'\u2019\-\s]+\d{2,4})/;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const dm = line.match(DATE_START);
    if (!dm) continue;

    // Collect up to 4 continuation lines if amount isn't on the date line
    let block = line;
    let lookahead = 0;
    while (
      !/[\d,]+\.\d{2}|(?:₹|Rs\.?|INR)\s*[\d,]+/i.test(block) &&
      lookahead < 4 &&
      i + lookahead + 1 < lines.length &&
      !DATE_START.test(lines[i + lookahead + 1])
    ) {
      lookahead++;
      block += ' ' + lines[i + lookahead];
    }
    i += lookahead;

    const timeMatch = block.match(/(\d{1,2}:\d{2}(?:\s*(?:AM|PM))?)/i);
    const parsedDate = parseFlexibleDate(dm[1], timeMatch?.[1]);
    if (!parsedDate) continue;

    // Match amount with optional Dr/Cr or INR symbol
    const amtMatches = [...block.matchAll(/(?:₹|Rs\.?|INR)?\s*([\d,]+\.\d{2})\s*(CR|DR)?/gi)];
    if (amtMatches.length === 0) continue;

    // Usually first decimal number after narration is txn amount (last is balance)
    const chosen = amtMatches.length >= 2 ? amtMatches[amtMatches.length - 2] : amtMatches[0];
    const amount = parseINRNumber(chosen[1]);
    if (!amount) continue;

    const dirToken = chosen[2] || '';
    const isCredit =
      /cr/i.test(dirToken) ||
      /\bupi\/cr\b|\bcredit\b|\bdeposit\b/i.test(block);
    const direction: TransactionDirection = isCredit ? 'CREDIT' : 'DEBIT';

    const narration = block
      .replace(dm[0], '')
      .replace(timeMatch?.[0] ?? '', '')
      .replace(/([\d,]+\.\d{2})/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (!narration) continue;
    const extracted = extractUpiMerchantFromNarration(narration);
    const { merchant, category } = normalizeMerchantAndCategory(extracted, amount);

    out.push({
      id: `bank-pdf-${out.length}-${parsedDate.dateISO}`,
      date: parsedDate.date,
      dateISO: parsedDate.dateISO,
      time: parsedDate.time,
      hour: parsedDate.hour,
      rawMerchant: narration,
      merchant,
      amount,
      direction,
      category,
      source: 'bank_fallback',
    });
  }

  return out;
}
