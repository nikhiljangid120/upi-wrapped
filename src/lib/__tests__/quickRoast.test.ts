import { describe, it, expect } from 'vitest';
import { computeAnalytics } from '../analytics';
import {
  WEAKNESS_CATEGORY,
  generateQuickRoastTransactions,
  SPEND_OPTIONS,
  WEAKNESS_OPTIONS,
  WINDOW_OPTIONS,
  type QuickRoastInput,
} from '../quickRoast';
import { buildRoastDeck, ROAST_MODES } from '../roastCopy';
import { getSample2026Transactions } from '../sampleData';

const NOW = new Date(2026, 11, 18, 12, 0, 0);

describe('Quick Roast generator', () => {
  it('is deterministic for the same answers', () => {
    const input: QuickRoastInput = { weakness: 'zomato', monthlySpend: 35000, smallTapsPerDay: 4, window: 'late' };
    const a = generateQuickRoastTransactions(input, NOW);
    const b = generateQuickRoastTransactions(input, NOW);
    expect(a.length).toBe(b.length);
    expect(a.map((t) => `${t.dateISO}${t.time}${t.amount}`)).toEqual(
      b.map((t) => `${t.dateISO}${t.time}${t.amount}`)
    );
  });

  it('produces a full, believable deck for every combination', () => {
    for (const w of WEAKNESS_OPTIONS) {
      for (const s of SPEND_OPTIONS) {
        for (const win of WINDOW_OPTIONS) {
          for (const taps of [0, 5, 10]) {
            const txns = generateQuickRoastTransactions(
              { weakness: w.id, monthlySpend: s.value, smallTapsPerDay: taps, window: win.id },
              NOW
            );
            expect(txns.every((t) => t.source === 'self_reported')).toBe(true);
            expect(txns.every((t) => t.dateISO <= '2026-12-18')).toBe(true);
            const a = computeAnalytics(txns, '2026');
            expect(a.debitCount).toBeGreaterThan(20);
            // Monthly spend lands near the reported bracket (small-tap floor can push tiny budgets up)
            const perMonth = a.totalSpent / 11.6;
            expect(perMonth).toBeGreaterThan(s.value * 0.75);
            expect(perMonth).toBeLessThan(Math.max(s.value * 1.35, s.value + taps * 31 * 50));
            expect(a.latestNight).not.toBeNull();
            expect(a.couldHaveBought).not.toBeNull();
            expect(a.mostFrequentMerchant).not.toBeNull();
            expect(a.monthEdges.startAvgPerDay).toBeGreaterThan(a.monthEdges.endAvgPerDay);
          }
        }
      }
    }
  }, 60000);

  it('keeps the reported weakness as the midnight persona even with many chai taps', () => {
    for (const taps of [0, 5, 10]) {
      const a = computeAnalytics(
        generateQuickRoastTransactions(
          { weakness: 'swiggy', monthlySpend: 35000, smallTapsPerDay: taps, window: 'late' },
          NOW
        ),
        '2026'
      );
      expect(a.persona.title).toBe('Midnight Swiggy Sponsor');
    }
  });

  it('steers the persona to the self-reported weakness outside late-night windows', () => {
    const expected: Record<string, RegExp> = {
      zomato: /^Zomato's Favorite Tenant$/,
      swiggy: /^Swiggy's Favorite Tenant$/,
      quick_commerce: /^(Blinkit|Zepto)'s Favorite Tenant$/,
      chai: /^Chaiwala's Angel Investor$/,
      rides: /^Uber's Platinum Passenger$/,
      shopping: /^Cart-to-Checkout Speedrunner$/,
      friends: /^The Group Chat's ATM$/,
    };
    for (const w of WEAKNESS_OPTIONS) {
      for (const win of ['office', 'dinner'] as const) {
        const a = computeAnalytics(
          generateQuickRoastTransactions(
            { weakness: w.id, monthlySpend: 35000, smallTapsPerDay: 6, window: win },
            NOW
          ),
          '2026',
          { personaFocus: WEAKNESS_CATEGORY[w.id] }
        );
        expect(a.persona.title).toMatch(expected[w.id]);
      }
    }
  });

  it('makes the reported weakness the #1 merchant and the window the late-night pick', () => {
    const txns = generateQuickRoastTransactions(
      { weakness: 'zomato', monthlySpend: 35000, smallTapsPerDay: 2, window: 'gremlin' },
      NOW
    );
    const a = computeAnalytics(txns, '2026');
    expect(a.topMerchants[0].merchant).toBe('Zomato');
    expect(a.latestNight?.kind).toBe('late');
    expect(a.latestNight?.timeLabel).toMatch(/^[23]:\d\d AM$/);
    expect(a.persona.title).toBe('Midnight Zomato Sponsor');
  });
});

describe('Roast copy bank', () => {
  const analyticsList = [
    computeAnalytics(getSample2026Transactions(), '2026'),
    computeAnalytics(
      generateQuickRoastTransactions(
        { weakness: 'chai', monthlySpend: 5000, smallTapsPerDay: 8, window: 'office' },
        NOW
      ),
      '2026'
    ),
    computeAnalytics(
      generateQuickRoastTransactions(
        { weakness: 'friends', monthlySpend: 150000, smallTapsPerDay: 0, window: 'dinner' },
        NOW
      ),
      '2026'
    ),
  ];

  it('fills all six lines in every mode, with and without Hide ₹', () => {
    for (const a of analyticsList) {
      for (const mode of ROAST_MODES) {
        for (const hide of [false, true]) {
          const deck = buildRoastDeck(a, mode.id, { hide });
          for (const line of Object.values(deck)) {
            expect(line.length).toBeGreaterThan(10);
            expect(line).not.toMatch(/undefined|NaN|Infinity/);
            if (hide) {
              // No digits after a rupee sign, and no awkward masked placeholders either
              expect(line).not.toMatch(/₹\s*\d/);
              expect(line).not.toContain('₹••');
            }
          }
        }
      }
    }
  });

  it('switches copy between modes without re-parsing', () => {
    const a = analyticsList[0];
    const normal = buildRoastDeck(a, 'normal', { hide: false });
    const savage = buildRoastDeck(a, 'savage', { hide: false });
    const parent = buildRoastDeck(a, 'parent', { hide: false });
    expect(normal.receipt).not.toBe(savage.receipt);
    expect(parent.receipt).not.toBe(normal.receipt);
    expect(Object.values(parent).join(' ')).toMatch(/beta|kya|ko|pe/);
  });
});
