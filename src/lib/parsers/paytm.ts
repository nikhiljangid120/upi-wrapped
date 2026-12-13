import type { ParsedTransaction, TransactionDirection } from '../types';
import {
  extractStatementPeriod,
  normalizeMerchantAndCategory,
  parseFlexibleDate,
  parseINRNumber,
  parseSignedINR,
  type StatementPeriod,
} from './normalize';
import { matrixToObjects } from './csv';

function pickColumn(row: Record<string, unknown>, candidates: RegExp[]): unknown {
  const keys = Object.keys(row);
  for (const rx of candidates) {
    const key = keys.find((k) => rx.test(k.trim()));
    if (key !== undefined && String(row[key] ?? '').trim() !== '') {
      return row[key];
    }
  }
  return undefined;
}

export function isPaytmMatrix(matrix: unknown[][]): boolean {
  const preview = matrix
    .slice(0, 35)
    .map((r) => (r || []).join(' '))
    .join('\n');
  return (
    (/paytm\s*statement\s*for/i.test(preview) ||
      /transaction\s*details/i.test(preview)) &&
    (/total\s*money\s*paid|notes\s*&\s*tags|debit\/credit|your\s*account|other\s*transaction\s*details|upi\s*ref\s*no|paytm/i.test(
      preview
    ) ||
      /remarks/i.test(preview))
  );
}

const DATE_CELL_START =
  /^(\d{1,2}[\s-]+[A-Za-z]{3,9}(?:[,'\u2019\-\s]+\d{2,4})?|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})(?:\s+(.*))?$/;

const TIME_ONLY_CELL = /^\d{1,2}:\d{2}\s*(?:AM|PM)?$/i;

function isPassbookCsvHeader(row: unknown[]): boolean {
  const joined = row.map((c) => String(c ?? '').trim()).join(' | ');
  if (/^\s*date\s*\|/i.test(joined)) return false;
  return (
    /transaction\s*details/i.test(joined) &&
    (/notes\s*&\s*tags/i.test(joined) || /your\s*account/i.test(joined)) &&
    /amount/i.test(joined)
  );
}

function parsePaytmPassbookMatrix(matrix: unknown[][]): ParsedTransaction[] {
  const fullText = matrix
    .slice(0, 15)
    .map((r) => (r || []).join(' '))
    .join('\n');
  const period = extractStatementPeriod(fullText);

  const firstHeaderIdx = matrix.findIndex((r) => isPassbookCsvHeader(r || []));
  if (firstHeaderIdx === -1) return [];

  // Group rows into transaction blocks starting at firstHeaderIdx + 1
  const blocks: { rows: string[][]; mergedCol: boolean }[] = [];
  let currentBlock: { rows: string[][]; mergedCol: boolean } | null = null;
  let currentMergedCol = (matrix[firstHeaderIdx] || []).some((cell) =>
    /your\s*account\s+amount/i.test(String(cell ?? ''))
  );

  for (let r = firstHeaderIdx + 1; r < matrix.length; r++) {
    const rawRow = (matrix[r] || []).map((c) => String(c ?? '').trim());
    if (rawRow.every((c) => c === '')) continue;

    // Detect repeated page headers or page-1/page-2 column layout switch
    if (isPassbookCsvHeader(rawRow)) {
      if (currentBlock) {
        blocks.push(currentBlock);
        currentBlock = null;
      }
      // Merged only when "Your Account Amount" is a single non-empty cell (i.e. not separate "Your Account" | "Amount" cells)
      currentMergedCol = rawRow.some((cell) => /your\s*account\s+amount/i.test(cell));
      continue;
    }

    const rowJoined = rawRow.join(' ');
    if (/^(passbook\s+payments|paytm\s+statement|page\s+\d+)/i.test(rowJoined)) {
      continue;
    }

    const col0 = rawRow[0] || '';
    if (DATE_CELL_START.test(col0)) {
      if (currentBlock) blocks.push(currentBlock);
      currentBlock = { rows: [rawRow], mergedCol: currentMergedCol };
    } else if (currentBlock) {
      currentBlock.rows.push(rawRow);
    }
  }
  if (currentBlock) blocks.push(currentBlock);

  const out: ParsedTransaction[] = [];

  for (let bIdx = 0; bIdx < blocks.length; bIdx++) {
    const { rows: blockRows, mergedCol } = blocks[bIdx];
    const firstCol0 = blockRows[0][0] || '';
    const dm = firstCol0.match(DATE_CELL_START);
    if (!dm) continue;

    const dateToken = dm[1];
    const inlineCol0Detail = dm[2]?.trim() || '';

    // Find time in col0 of any row in the block
    let timeToken: string | undefined;
    for (const r of blockRows) {
      const c0 = r[0] || '';
      if (TIME_ONLY_CELL.test(c0)) {
        timeToken = c0;
        break;
      }
      const tm = c0.match(/(\d{1,2}:\d{2}\s*(?:AM|PM)?)/i);
      if (tm) {
        timeToken = tm[1];
        break;
      }
    }

    const parsedDate = parseFlexibleDate(dateToken, timeToken, period);
    if (!parsedDate) continue;

    // Gather all text cells for self-transfer check & amount extraction
    const allCells = blockRows.flat().filter(Boolean);
    const blockJoined = allCells.join(' ');

    if (/transferred\s+to\s+self|#\s*self\s*transfer/i.test(blockJoined)) {
      continue;
    }

    // Look for amount in last non-empty column or any cell matching Rs./₹ signed pattern
    let amount: number | null = null;
    let direction: TransactionDirection = 'DEBIT';

    // Search cells from right to left on the first row, then other rows
    const candidateAmtCells: string[] = [];
    for (const r of blockRows) {
      for (let c = r.length - 1; c >= 1; c--) {
        if (r[c]) candidateAmtCells.push(r[c]);
      }
    }

    for (const cell of candidateAmtCells) {
      const amtMatch = cell.match(
        /([+-−])?\s*(?:₹|Rs\.?|INR)\s*([\d,]+(?:\.\d{1,2})?)/i
      );
      if (amtMatch) {
        const parsed = parseINRNumber(amtMatch[2]);
        if (parsed) {
          amount = parsed;
          if (amtMatch[1] === '+') direction = 'CREDIT';
          else if (amtMatch[1] === '-' || amtMatch[1] === '−') direction = 'DEBIT';
          else if (/\b(received\s+from|money\s+received|cashback|refund)\b/i.test(blockJoined)) {
            direction = 'CREDIT';
          }
          break;
        }
      }
    }

    if (!amount || amount <= 0) continue;

    // Extract merchant/details
    const detailParts: string[] = [];
    if (inlineCol0Detail) detailParts.push(inlineCol0Detail);

    for (let rIdx = 0; rIdx < blockRows.length; rIdx++) {
      const r = blockRows[rIdx];
      const c1 = r[1] || '';
      if (
        !mergedCol &&
        c1 &&
        !/^(note:|tag:|upi\s*id:|upi\s*ref\s*no:|#)/i.test(c1)
      ) {
        detailParts.push(c1);
      } else if (
        mergedCol &&
        rIdx > 0 &&
        r[0] &&
        !TIME_ONLY_CELL.test(r[0]) &&
        !/^(upi\s*id:|upi\s*ref\s*no:)/i.test(r[0])
      ) {
        detailParts.push(r[0]);
      }
    }

    const rawMerchant = detailParts
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!rawMerchant) continue;

    const { merchant, category } = normalizeMerchantAndCategory(rawMerchant, amount);

    out.push({
      id: `paytm-pb-${bIdx}-${parsedDate.dateISO}`,
      date: parsedDate.date,
      dateISO: parsedDate.dateISO,
      time: parsedDate.time,
      hour: parsedDate.hour,
      rawMerchant,
      merchant,
      amount,
      direction,
      category,
      source: 'paytm',
    });
  }

  return out;
}

export function parsePaytmMatrix(matrix: unknown[][]): ParsedTransaction[] {
  // First check if this is Paytm's Passbook PDF-exported CSV format
  if (matrix.some((r) => isPassbookCsvHeader(r || []))) {
    const passbookTxns = parsePaytmPassbookMatrix(matrix);
    if (passbookTxns.length > 0) return passbookTxns;
  }

  const rows = matrixToObjects(matrix, [
    /^date$|txn\s*date|transaction\s*date/i,
    /transaction\s*details|details|activity/i,
    /amount|debit|credit/i,
  ]);
  return parsePaytmRows(rows);
}

export function parsePaytmRows(rows: Record<string, unknown>[]): ParsedTransaction[] {
  const out: ParsedTransaction[] = [];

  rows.forEach((row, idx) => {
    const rawDate = String(
      pickColumn(row, [/^date$/i, /txn\s*date/i, /transaction\s*date/i]) ?? ''
    ).trim();
    if (!rawDate) return;

    const rawTime = String(pickColumn(row, [/^time$/i, /txn\s*time/i]) ?? '').trim();
    const parsedDate = parseFlexibleDate(rawDate, rawTime || undefined);
    if (!parsedDate) return;

    const details = String(
      pickColumn(row, [
        /transaction\s*details/i,
        /particulars/i,
        /description/i,
        /activity/i,
      ]) ?? ''
    ).trim();
    if (!details) return;

    const remarks = String(
      pickColumn(row, [/^remarks?$/i, /note/i, /tags?/i]) ?? ''
    ).trim();

    const rawDir = String(
      pickColumn(row, [/debit\/credit/i, /type/i, /dr\/cr/i, /direction/i]) ?? ''
    ).trim();

    const rawAmountVal = pickColumn(row, [/^amount$/i, /txn\s*amount/i, /value/i]);
    const rawDebitVal = pickColumn(row, [/^debit$/i, /withdrawal/i, /paid/i]);
    const rawCreditVal = pickColumn(row, [/^credit$/i, /deposit/i, /received/i]);

    let amount: number | null = null;
    let direction: TransactionDirection = 'DEBIT';

    if (rawDebitVal !== undefined || rawCreditVal !== undefined) {
      const deb = parseINRNumber(rawDebitVal);
      const cred = parseINRNumber(rawCreditVal);
      if (deb && deb > 0) {
        amount = deb;
        direction = 'DEBIT';
      } else if (cred && cred > 0) {
        amount = cred;
        direction = 'CREDIT';
      }
    }

    if (amount === null && rawAmountVal !== undefined) {
      const signed = parseSignedINR(rawAmountVal);
      if (signed !== null) {
        amount = signed.amount;
        if (rawDir) {
          if (/credit|\bcr\b|received|\+/i.test(rawDir)) {
            direction = 'CREDIT';
          } else if (/debit|\bdr\b|paid|-/i.test(rawDir)) {
            direction = 'DEBIT';
          }
        } else if (signed.sign === -1) {
          direction = 'DEBIT';
        } else if (signed.sign === 1) {
          direction = 'CREDIT';
        } else if (/received\s+from|money\s+received|cashback|refund|added\s+to/i.test(details)) {
          direction = 'CREDIT';
        }
      }
    }

    if (!amount || amount <= 0) return;

    const { merchant, category } = normalizeMerchantAndCategory(details, amount);

    out.push({
      id: `paytm-${idx}-${parsedDate.dateISO}`,
      date: parsedDate.date,
      dateISO: parsedDate.dateISO,
      time: parsedDate.time,
      hour: parsedDate.hour,
      rawMerchant: details,
      merchant,
      amount,
      direction,
      category,
      remarks: remarks || undefined,
      source: 'paytm',
    });
  });

  return out;
}

const PAYTM_PDF_DATE =
  /^(\d{1,2}[\s-]+[A-Za-z]{3,9}(?:[,'\u2019\-\s]+\d{2,4})?|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})(?:\s+|$)/;

const PAYTM_SUMMARY_OR_HEADER =
  /^(paytm\s+user|paytm\s+statement\s+for|total\s+money|accounts\s+payment|passbook\s+payments\s+history|all\s+payments\s+done|date\s*&|transaction\s+details\s+notes|page\s+\d+|note:|self\s+transfer\s+payments|payments\s+that\s+you|\(\d+\s+payments?\))/i;

export function parsePaytmPdfText(text: string): ParsedTransaction[] {
  const period: StatementPeriod | null = extractStatementPeriod(text);

  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  // If the PDF has a "Passbook Payments History" or "Transaction Details Notes & Tags" header,
  // start after the top summary block so summary totals are never parsed as transactions.
  let startIdx = 0;
  const headerLineIdx = lines.findIndex((l) =>
    /transaction\s+details\s+notes\s*&\s*tags|passbook\s+payments\s+history/i.test(l)
  );
  if (headerLineIdx !== -1) {
    startIdx = headerLineIdx + 1;
  }

  const out: ParsedTransaction[] = [];

  for (let i = startIdx; i < lines.length; i++) {
    const line = lines[i];
    if (PAYTM_SUMMARY_OR_HEADER.test(line)) continue;

    const dateMatch = line.match(PAYTM_PDF_DATE);
    if (!dateMatch) continue;

    // Collect up to 6 continuation lines belonging to this transaction block
    const blockLines = [line];
    let j = i + 1;
    while (j < lines.length && j <= i + 7) {
      const nextLine = lines[j];
      if (PAYTM_PDF_DATE.test(nextLine) || PAYTM_SUMMARY_OR_HEADER.test(nextLine)) {
        break;
      }
      blockLines.push(nextLine);
      j++;
    }

    const block = blockLines.join(' ');
    if (/transferred\s+to\s+self|#\s*self\s*transfer/i.test(block)) {
      i = j - 1;
      continue;
    }

    const allAmtMatches = [
      ...block.matchAll(/([+-−])?\s*(?:₹|Rs\.?|INR)\s*([\d,]+(?:\.\d{1,2})?)/gi),
    ];
    if (allAmtMatches.length === 0) continue;
    // Prefer an explicit signed amount (- Rs.X / + Rs.X) over any ₹ inside description text
    const amtMatch =
      allAmtMatches.find((m) => m[1] === '+' || m[1] === '-' || m[1] === '−') ??
      allAmtMatches[allAmtMatches.length - 1];

    const amount = parseINRNumber(amtMatch[2]);
    if (!amount) continue;

    const timeMatch = block.match(/(\d{1,2}:\d{2}(?:\s*(?:AM|PM))?)/i);
    const parsedDate = parseFlexibleDate(dateMatch[1], timeMatch?.[1], period);
    if (!parsedDate) continue;

    const sign = amtMatch[1];
    const isCredit =
      sign === '+' ||
      (sign !== '-' &&
        sign !== '−' &&
        /\b(received\s+from|money\s+received|credit|cashback|refund)\b/i.test(block));
    const direction: TransactionDirection = isCredit ? 'CREDIT' : 'DEBIT';

    const rawDetails = blockLines
      .map((l, idx) => (idx === 0 ? l.replace(dateMatch[0], '') : l))
      .filter(
        (l) =>
          !/^(upi\s*id:|upi\s*ref\s*no:|tag:|note:|#\s*[a-z]+|time$)/i.test(l.trim())
      )
      .join(' ')
      .replace(timeMatch?.[0] ?? '', '')
      .replace(amtMatch[0], '')
      .replace(/\b(upi\s*id|ref\s*no|order\s*id|transaction\s*id)[:\s]*[a-z0-9@._-]+/gi, '')
      .replace(/\b(state\s*bank\s*of\s*india|uco\s*bank|hdfc\s*bank|icici\s*bank|axis\s*bank)\s*[-–]*\s*\d{0,4}/gi, '')
      .replace(/\bnote:\s*\S+/gi, '')
      .replace(/\btag:\s*/gi, '')
      .replace(/#\s*[a-z]+\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (!rawDetails) continue;
    const { merchant, category } = normalizeMerchantAndCategory(rawDetails, amount);

    out.push({
      id: `paytm-pdf-${out.length}-${parsedDate.dateISO}`,
      date: parsedDate.date,
      dateISO: parsedDate.dateISO,
      time: parsedDate.time,
      hour: parsedDate.hour,
      rawMerchant: rawDetails,
      merchant,
      amount,
      direction,
      category,
      source: 'paytm',
    });

    i = j - 1;
  }

  return out;
}
