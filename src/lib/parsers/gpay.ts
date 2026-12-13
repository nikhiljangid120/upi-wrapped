import type { ParsedTransaction, TransactionDirection } from '../types';
import {
  normalizeMerchantAndCategory,
  parseFlexibleDate,
  parseINRNumber,
} from './normalize';

const GPAY_DATE_LINE =
  /^(\d{1,2}\s+[A-Za-z]{3,9},?\s+\d{4}|[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})/;

export function parseGPayPdfText(text: string): ParsedTransaction[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const out: ParsedTransaction[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const dateMatch = line.match(GPAY_DATE_LINE);
    if (!dateMatch) continue;

    const blockLines = [line];
    let j = i + 1;
    while (j < lines.length && j <= i + 6) {
      if (GPAY_DATE_LINE.test(lines[j])) break;
      blockLines.push(lines[j]);
      j++;
    }
    const block = blockLines.join(' ');

    const amtMatch = block.match(
      /([+-])?\s*(?:₹|Rs\.?|INR)\s*([\d,]+(?:\.\d{1,2})?)/i
    );
    if (!amtMatch) continue;

    const amount = parseINRNumber(amtMatch[2]);
    if (!amount) continue;

    const timeMatch = block.match(/(\d{1,2}:\d{2}\s*(?:AM|PM)?)/i);
    const parsedDate = parseFlexibleDate(dateMatch[1], timeMatch?.[1]);
    if (!parsedDate) continue;

    const isCredit =
      amtMatch[1] === '+' ||
      /\b(received\s+from|money\s+received|refund\s+from|cashback)\b/i.test(block);
    const direction: TransactionDirection = isCredit ? 'CREDIT' : 'DEBIT';

    let rawMerchant = '';
    const actionLine = blockLines.find((l) =>
      /^(paid\s+to|received\s+from|sent\s+to|payment\s+to)/i.test(l)
    );

    if (actionLine) {
      rawMerchant = actionLine;
    } else {
      const m = block.match(
        /(?:paid\s+to|received\s+from|sent\s+to|payment\s+to)\s+(.+?)(?=\s+(?:upi\s+transaction|transaction\s+id|paid\s+by|₹|rs\.?|$))/i
      );
      rawMerchant = m
        ? m[1]
        : block
            .replace(dateMatch[0], '')
            .replace(timeMatch?.[0] ?? '', '')
            .replace(amtMatch[0], '')
            .replace(/upi\s+transaction\s+id\s*\S+/gi, '')
            .replace(/paid\s+by\s+.+$/gi, '')
            .trim();
    }

    if (!rawMerchant) continue;
    const { merchant, category } = normalizeMerchantAndCategory(rawMerchant, amount);

    out.push({
      id: `gpay-pdf-${out.length}-${parsedDate.dateISO}`,
      date: parsedDate.date,
      dateISO: parsedDate.dateISO,
      time: parsedDate.time,
      hour: parsedDate.hour,
      rawMerchant,
      merchant,
      amount,
      direction,
      category,
      source: 'gpay',
    });

    i = j - 1;
  }

  return out;
}
