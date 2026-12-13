import { describe, it, expect } from 'vitest';
import {
  computeAnalytics,
  exportTransactionsCsv,
  formatMaskedINR,
  maskRecipientName,
  maskRupeesInText,
} from '../analytics';
import { parseBankCsv } from '../parsers';
import { getSample2026Transactions } from '../sampleData';

describe('Analytics & Roast Engine', () => {
  it('computes totals, merchant normalization, categories, chai index, and late-night damage on sample data', () => {
    const sample = getSample2026Transactions();
    const res = computeAnalytics(sample, '2026');

    expect(res.totalTransactions).toBe(sample.length);
    expect(res.totalSpent).toBeGreaterThan(0);
    expect(res.totalReceived).toBe(85000 + 3200 + 85000 + 25000);
    expect(res.netBurn).toBe(res.totalSpent - res.totalReceived);

    // ZOMATO ONLINE, Zomato Ltd, ZOMATO* should all normalize into "Zomato"
    const zomato = res.topMerchants.find((m) => m.merchant === 'Zomato');
    expect(zomato).toBeDefined();
    expect(zomato!.count).toBe(12);

    // Late-night damage available with timestamps
    expect(res.lateNight.available).toBe(true);
    expect(res.lateNight.count).toBeGreaterThanOrEqual(10);
    expect(res.lateNight.total).toBeGreaterThan(3000);

    // Chai index (<= ₹50)
    expect(res.chaiIndex.count).toBe(20);
    expect(res.chaiIndex.topMerchant).toBe('Raju Chai Tapri');

    // Broke-est month should be October (Amazon 28999 + Flipkart 8499 + Swiggy + Zomato)
    expect(res.brokeestMonth?.label).toBe('Oct');

    // Deterministic persona & roast
    expect(res.persona.title).toContain('Midnight');
    expect(res.persona.roast.length).toBeGreaterThan(20);
  });

  it('falls back to Biggest Single-Day Damage when bank CSV has dates only (no timestamps)', () => {
    const bankCsv = `Date,Narration,Withdrawal Amt.,Deposit Amt.
05/01/2026,UPI-ZOMATO-zomato@hdfcbank-111111,450.00,
05/01/2026,UPI-AMAZON-amazon@icici-222222,3500.00,
09/02/2026,UPI-CHAI TAPRI-chai@paytm-333333,30.00,`;

    const txns = parseBankCsv(bankCsv);
    const res = computeAnalytics(txns, '2026');

    expect(res.lateNight.available).toBe(false);
    expect(res.biggestDay).not.toBeNull();
    expect(res.biggestDay!.dateISO).toBe('2026-01-05');
    expect(res.biggestDay!.total).toBe(3950);
    expect(res.biggestDay!.count).toBe(2);
    expect(res.chaiIndex.count).toBe(1);
    expect(res.chaiIndex.total).toBe(30);
  });

  it('filters cleanly between 2026 Only and Full Statement', () => {
    const csv = `Date,Narration,Withdrawal Amt.,Deposit Amt.
10/12/2025,UPI-ZOMATO-zomato@hdfcbank-111111,500.00,
10/01/2026,UPI-SWIGGY-swiggy@hdfcbank-222222,300.00,`;
    const txns = parseBankCsv(csv);

    const only2026 = computeAnalytics(txns, '2026');
    expect(only2026.totalTransactions).toBe(1);
    expect(only2026.totalSpent).toBe(300);

    const full = computeAnalytics(txns, 'all');
    expect(full.totalTransactions).toBe(2);
    expect(full.totalSpent).toBe(800);
  });

  it('exports cleaned transactions CSV with proper headers', () => {
    const sample = getSample2026Transactions().slice(0, 2);
    const csv = exportTransactionsCsv(sample);
    const lines = csv.split('\n');
    expect(lines[0]).toBe('Date,Time,Merchant,Category,Direction,Amount (INR),Source,Raw Details');
    expect(lines).toHaveLength(3);
  });

  it('computes Net Surplus when received > spent and Net Burn when spent >= received', () => {
    const surplusCsv = `Date,Narration,Withdrawal Amt.,Deposit Amt.
10/01/2026,UPI-ZOMATO-zomato@hdfcbank-111111,1200.00,
12/01/2026,UPI/CR/222222/SALARY/HDFC,,5000.00`;
    const surplusRes = computeAnalytics(parseBankCsv(surplusCsv), '2026');
    expect(surplusRes.isSurplus).toBe(true);
    expect(surplusRes.netDelta).toBe(3800);

    const burnCsv = `Date,Narration,Withdrawal Amt.,Deposit Amt.
10/01/2026,UPI-ZOMATO-zomato@hdfcbank-111111,6000.00,
12/01/2026,UPI/CR/222222/REFUND/HDFC,,1000.00`;
    const burnRes = computeAnalytics(parseBankCsv(burnCsv), '2026');
    expect(burnRes.isSurplus).toBe(false);
    expect(burnRes.netDelta).toBe(5000);
  });

  it('masks rupee amounts across formatMaskedINR and roast strings when Hide Exact ₹ is ON', () => {
    expect(formatMaskedINR(45230, false)).toBe('₹45,230');
    expect(formatMaskedINR(45230, true)).toBe('₹••,•••');

    const roast = 'You blew ₹12,450 across 14 post-11PM orders.';
    expect(maskRupeesInText(roast, false)).toBe(roast);
    expect(maskRupeesInText(roast, true)).toBe('You blew ₹••,••• across 14 post-11PM orders.');
  });

  it('generates Hinglish roasts and respects Hide Exact ₹ masking', () => {
    const sample = getSample2026Transactions();
    const res = computeAnalytics(sample, '2026');
    expect(res.persona.hinglishRoast.length).toBeGreaterThan(20);
    expect(res.persona.hinglishRoast).toContain('₹');
    expect(maskRupeesInText(res.persona.hinglishRoast, true)).toContain('₹••,•••');
    expect(maskRupeesInText(res.persona.hinglishRoast, true)).not.toMatch(/₹\d/);
  });

  it('keeps well-known brands visible and masks personal names when Hide Names is ON', () => {
    expect(maskRecipientName('Zomato', true, 0)).toBe('Zomato');
    expect(maskRecipientName('Swiggy', true, 1)).toBe('Swiggy');
    expect(maskRecipientName('IRCTC', true, 2)).toBe('IRCTC');
    expect(maskRecipientName('Ramesh Landlord', true, 0)).toBe('Person #1');
    expect(maskRecipientName('Priya Sharma', true)).toBe('Someone Special');
    expect(maskRecipientName('Ramesh Landlord', false, 0)).toBe('Ramesh Landlord');
  });
});
