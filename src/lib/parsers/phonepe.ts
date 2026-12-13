import type { ParsedTransaction, TransactionDirection } from '../types';
import { parseCsvMatrix, matrixToObjects } from './csv';
import {
  normalizeMerchantAndCategory,
  parseFlexibleDate,
  parseINRNumber,
} from './normalize';

const PHONEPE_DATE_LINE =
  /^([A-Za-z]{3,9}\s+\d{1,2},\s*\d{4}|\d{1,2}\s+[A-Za-z]{3,9},?\s+\d{4}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})/;

export function parsePhonePePdfText(text: string): ParsedTransaction[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const out: ParsedTransaction[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const dateMatch = line.match(PHONEPE_DATE_LINE);
    if (!dateMatch) continue;

    // Collect lines belonging to this transaction block until next date line
    const blockLines = [line];
    let j = i + 1;
    while (j < lines.length && j <= i + 7) {
      if (PHONEPE_DATE_LINE.test(lines[j])) break;
      blockLines.push(lines[j]);
      j++;
    }
    const block = blockLines.join(' ');

    // PhonePe amount + direction: "DEBIT ₹489.00" or "CREDIT ₹1,200" or "₹489.00 DEBIT"
    const amtMatch =
      block.match(/\b(DEBIT|CREDIT)\s*(?:₹|Rs\.?|INR)\s*([\d,]+(?:\.\d{1,2})?)/i) ||
      block.match(/(?:₹|Rs\.?|INR)\s*([\d,]+(?:\.\d{1,2})?)\s*(DEBIT|CREDIT)?/i);

    if (!amtMatch) continue;

    let direction: TransactionDirection = 'DEBIT';
    let rawAmt: string;

    if (/^(DEBIT|CREDIT)$/i.test(amtMatch[1])) {
      direction = amtMatch[1].toUpperCase() === 'CREDIT' ? 'CREDIT' : 'DEBIT';
      rawAmt = amtMatch[2];
    } else {
      rawAmt = amtMatch[1];
      const dirHint = amtMatch[2] || '';
      if (/credit/i.test(dirHint) || /\breceived\s+from\b/i.test(block)) {
        direction = 'CREDIT';
      }
    }

    const amount = parseINRNumber(rawAmt);
    if (!amount) continue;

    const timeMatch = block.match(/(\d{1,2}:\d{2}\s*(?:AM|PM)?)/i);
    const parsedDate = parseFlexibleDate(dateMatch[1], timeMatch?.[1]);
    if (!parsedDate) continue;

    // Extract merchant from "Paid to X" or "Received from X" or "Payment to X"
    let rawMerchant = '';
    const paidLine = blockLines.find((l) =>
      /^(paid\s+to|received\s+from|payment\s+to|transfer\s+to|mobile\s+recharged|bill\s+paid)/i.test(
        l
      )
    );
    if (paidLine) {
      rawMerchant = paidLine;
    } else {
      const inlineMerchant = block.match(
        /(?:paid\s+to|received\s+from|payment\s+to)\s+(.+?)(?=\s+(?:transaction\s+id|utr|debit|credit|₹|rs\.?))/i
      );
      rawMerchant = inlineMerchant
        ? inlineMerchant[1]
        : block
            .replace(dateMatch[0], '')
            .replace(timeMatch?.[0] ?? '', '')
            .replace(amtMatch[0], '')
            .replace(/transaction\s+id\s*\S+/gi, '')
            .replace(/utr\s*(?:no\.?)?\s*\S+/gi, '')
            .trim();
    }

    if (!rawMerchant) continue;
    const { merchant, category } = normalizeMerchantAndCategory(rawMerchant, amount);

    out.push({
      id: `phonepe-pdf-${out.length}-${parsedDate.dateISO}`,
      date: parsedDate.date,
      dateISO: parsedDate.dateISO,
      time: parsedDate.time,
      hour: parsedDate.hour,
      rawMerchant,
      merchant,
      amount,
      direction,
      category,
      source: 'phonepe',
    });

    i = j - 1;
  }

  return out;
}

export function parsePhonePeCsv(text: string): ParsedTransaction[] {
  const matrix = parseCsvMatrix(text);
  const rows = matrixToObjects(matrix, [
    /date/i,
    /transaction\s*details|merchant|recipient|description/i,
    /amount|type|debit|credit/i,
  ]);

  const out: ParsedTransaction[] = [];

  rows.forEach((row, idx) => {
    const keys = Object.keys(row);
    const getVal = (rx: RegExp) => {
      const k = keys.find((key) => rx.test(key.trim()));
      return k ? String(row[k] ?? '').trim() : '';
    };

    const dateStr = getVal(/date/i);
    if (!dateStr) return;

    const timeStr = getVal(/time/i);
    const parsedDate = parseFlexibleDate(dateStr, timeStr || undefined);
    if (!parsedDate) return;

    const details = getVal(/transaction\s*details|merchant|recipient|description|to\/from/i);
    if (!details) return;

    const typeStr = getVal(/type|debit\/credit|dr\/cr/i);
    const amountStr = getVal(/amount|value/i);
    const amount = parseINRNumber(amountStr);
    if (!amount) return;

    const isCredit =
      /credit|\bcr\b|received/i.test(typeStr) ||
      (/\breceived\s+from\b/i.test(details) && !/debit/i.test(typeStr));
    const direction: TransactionDirection = isCredit ? 'CREDIT' : 'DEBIT';

    const { merchant, category } = normalizeMerchantAndCategory(details, amount);

    out.push({
      id: `phonepe-csv-${idx}-${parsedDate.dateISO}`,
      date: parsedDate.date,
      dateISO: parsedDate.dateISO,
      time: parsedDate.time,
      hour: parsedDate.hour,
      rawMerchant: details,
      merchant,
      amount,
      direction,
      category,
      source: 'phonepe',
    });
  });

  return out;
}
