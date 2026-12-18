import type { ParsedTransaction, SpendCategory } from './types';
import { normalizeMerchantAndCategory } from './parsers/normalize';

/**
 * "No PDF handy?" Quick Roast.
 *
 * Builds a deterministic, realistic-looking 2026 transaction ledger from four
 * self-reported answers so the exact same analytics + card renderer + PNG
 * export pipeline can run without a statement. Everything here is pure and
 * runs in the browser; nothing is stored or sent anywhere.
 */

export type QuickWeakness =
  | 'zomato'
  | 'swiggy'
  | 'quick_commerce'
  | 'chai'
  | 'rides'
  | 'shopping'
  | 'friends';

export type QuickWindow = 'office' | 'dinner' | 'late' | 'gremlin';

export interface QuickRoastInput {
  weakness: QuickWeakness;
  monthlySpend: number;
  smallTapsPerDay: number;
  window: QuickWindow;
}

export const WEAKNESS_OPTIONS: { id: QuickWeakness; label: string }[] = [
  { id: 'zomato', label: 'Zomato' },
  { id: 'swiggy', label: 'Swiggy' },
  { id: 'quick_commerce', label: 'Blinkit/Zepto' },
  { id: 'chai', label: 'Chai/Tapri' },
  { id: 'rides', label: 'Uber/Rapido' },
  { id: 'shopping', label: 'Amazon/Myntra' },
  { id: 'friends', label: 'Friends/Splits' },
];

export const WEAKNESS_CATEGORY: Record<QuickWeakness, SpendCategory> = {
  zomato: 'Food Delivery',
  swiggy: 'Food Delivery',
  quick_commerce: 'Food Delivery',
  chai: 'Chai & Tapri',
  rides: 'Travel & Rides',
  shopping: 'Shopping',
  friends: 'P2P & Others',
};

export const SPEND_OPTIONS: { value: number; label: string }[] = [
  { value: 5000, label: '₹5K' },
  { value: 15000, label: '₹15K' },
  { value: 35000, label: '₹35K' },
  { value: 75000, label: '₹75K' },
  { value: 150000, label: '₹1.5L+' },
];

export const WINDOW_OPTIONS: { id: QuickWindow; label: string }[] = [
  { id: 'office', label: '2 PM Office Slump' },
  { id: 'dinner', label: '8 PM Dinner' },
  { id: 'late', label: '1 AM Late Night' },
  { id: 'gremlin', label: '3 AM Gremlin' },
];

interface MerchantSpec {
  raw: string;
  weight: number;
  min: number;
  max: number;
  /** Max taps per month for this merchant (keeps micro-merchants believable) */
  cap?: number;
}

const WEAKNESS_MERCHANTS: Record<QuickWeakness, MerchantSpec[]> = {
  zomato: [{ raw: 'ZOMATO ONLINE', weight: 1, min: 240, max: 920 }],
  swiggy: [
    { raw: 'Swiggy', weight: 0.8, min: 240, max: 880 },
    { raw: 'Swiggy Instamart', weight: 0.2, min: 180, max: 650 },
  ],
  quick_commerce: [
    { raw: 'Blinkit', weight: 0.55, min: 150, max: 720 },
    { raw: 'Zepto', weight: 0.45, min: 140, max: 680 },
  ],
  chai: [
    { raw: 'Raju Chai Tapri', weight: 0.65, min: 15, max: 50, cap: 110 },
    { raw: 'Third Wave Coffee', weight: 0.35, min: 180, max: 460 },
  ],
  rides: [
    { raw: 'Uber India', weight: 0.6, min: 160, max: 540 },
    { raw: 'Rapido', weight: 0.4, min: 60, max: 190 },
  ],
  shopping: [
    { raw: 'Amazon Pay', weight: 0.55, min: 499, max: 4999 },
    { raw: 'Myntra', weight: 0.45, min: 699, max: 3499 },
  ],
  friends: [
    { raw: 'Rohan Mehta', weight: 0.5, min: 180, max: 1800 },
    { raw: 'Priya Sharma', weight: 0.3, min: 150, max: 1400 },
    { raw: 'Aditya Kulkarni', weight: 0.2, min: 200, max: 1200 },
  ],
};

const FILLER_MERCHANTS: (MerchantSpec & { weakness?: QuickWeakness })[] = [
  { raw: 'ZOMATO ONLINE', weight: 0.16, min: 220, max: 700, weakness: 'zomato' },
  { raw: 'Swiggy', weight: 0.14, min: 220, max: 650, weakness: 'swiggy' },
  { raw: 'Blinkit', weight: 0.1, min: 150, max: 560, weakness: 'quick_commerce' },
  { raw: 'Uber India', weight: 0.14, min: 150, max: 480, weakness: 'rides' },
  { raw: 'Rapido', weight: 0.06, min: 60, max: 170, weakness: 'rides' },
  { raw: 'Amazon Pay', weight: 0.12, min: 399, max: 2999, weakness: 'shopping' },
  { raw: 'Flipkart', weight: 0.06, min: 499, max: 3999 },
  { raw: 'Rohan Mehta', weight: 0.08, min: 150, max: 900, weakness: 'friends' },
  { raw: 'Third Wave Coffee', weight: 0.06, min: 180, max: 420, weakness: 'chai' },
  { raw: "Domino's Pizza", weight: 0.04, min: 250, max: 900 },
  { raw: 'IRCTC', weight: 0.04, min: 450, max: 2400 },
];

const SMALL_TAP_MERCHANTS: MerchantSpec[] = [
  { raw: 'Raju Chai Tapri', weight: 0.62, min: 10, max: 30 },
  { raw: 'Annapurna Samosa Corner', weight: 0.24, min: 15, max: 50 },
  { raw: 'Sharma Kirana Store', weight: 0.14, min: 10, max: 50 },
];

/** [startMinute, endMinute] of the day; ranges may wrap past midnight. */
const WINDOW_RANGES: Record<QuickWindow, [number, number]> = {
  office: [13 * 60 + 30, 15 * 60 + 40],
  dinner: [19 * 60 + 30, 21 * 60 + 50],
  late: [23 * 60 + 50, 1 * 60 + 59],
  gremlin: [2 * 60 + 25, 3 * 60 + 59],
};

const MONTH_FACTOR = [0.92, 0.88, 1.08, 0.95, 0.97, 1.0, 0.94, 0.96, 1.02, 1.28, 1.12, 1.06];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWeighted<T extends { weight: number }>(items: T[], r: number): T {
  const sum = items.reduce((s, i) => s + i.weight, 0);
  let acc = 0;
  const target = r * sum;
  for (const item of items) {
    acc += item.weight;
    if (target <= acc) return item;
  }
  return items[items.length - 1];
}

/** Rounds to a believable price: ₹5 steps under ₹100, ₹9-endings for bigger tickets. */
function realisticAmount(min: number, max: number, r: number): number {
  const raw = min + (max - min) * r;
  if (raw <= 100) return Math.max(5, Math.round(raw / 5) * 5);
  if (raw >= 1000) return Math.round(raw / 100) * 100 - 1;
  return Math.round(raw);
}

function dayWeight(day: number): number {
  if (day <= 5) return 1.9;
  if (day <= 10) return 1.25;
  if (day <= 24) return 1.0;
  return 0.5;
}

export function generateQuickRoastTransactions(
  input: QuickRoastInput,
  now: Date = new Date()
): ParsedTransaction[] {
  const smallTaps = Math.max(0, Math.min(10, Math.round(input.smallTapsPerDay)));
  const monthly = Math.max(1000, input.monthlySpend);
  const rng = mulberry32(
    hashString(`${input.weakness}|${monthly}|${smallTaps}|${input.window}`)
  );

  // Cover 2026 up to "today" (or the full year when today is past 2026)
  let lastMonth = 11;
  let lastDayOfLastMonth = 31;
  if (now.getFullYear() === 2026) {
    lastMonth = now.getMonth();
    lastDayOfLastMonth = now.getDate();
  }

  const [winStart, winEnd] = WINDOW_RANGES[input.window];
  const randomInWindow = (): number => {
    const span =
      winEnd >= winStart ? winEnd - winStart : winEnd + 24 * 60 - winStart;
    return (winStart + Math.floor(rng() * (span + 1))) % (24 * 60);
  };
  const randomDaytime = (fromH: number, toH: number): number =>
    fromH * 60 + Math.floor(rng() * ((toH - fromH) * 60));

  const smallInWindow = input.window === 'late' || input.window === 'gremlin' ? 0.02 : 0.2;

  const seeds: { day: Date; minute: number; raw: string; amount: number }[] = [];

  for (let m = 0; m <= lastMonth; m++) {
    const dim = new Date(2026, m + 1, 0).getDate();
    const activeDays = m === lastMonth ? Math.min(dim, lastDayOfLastMonth) : dim;
    const prorate = activeDays / dim;
    const budget = monthly * MONTH_FACTOR[m] * (0.94 + rng() * 0.12) * prorate;

    const days = Array.from({ length: activeDays }, (_, i) => i + 1);
    const weights = days.map((d) => ({ d, weight: dayWeight(d) }));
    const pickDay = () => pickWeighted(weights, rng()).d;

    // 1. Small taps (≤ ₹50): honour the reported per-day count
    let smallSpent = 0;
    for (const d of days) {
      const n = Math.round(smallTaps * (0.55 + rng() * 0.9));
      for (let k = 0; k < n; k++) {
        const spec = pickWeighted(SMALL_TAP_MERCHANTS, rng());
        const amount = realisticAmount(spec.min, spec.max, rng());
        // Chai runs happen in daylight; only a rare one sneaks into a late-night window
        const minute =
          rng() < smallInWindow ? randomInWindow() : rng() < 0.5 ? randomDaytime(8, 11) : randomDaytime(15, 19);
        seeds.push({ day: new Date(2026, m, d), minute, raw: spec.raw, amount });
        smallSpent += amount;
      }
    }

    let remaining = Math.max(budget - smallSpent, budget * 0.35);

    // 2. Fixed monthly bills
    const bills: { raw: string; amount: number; day: number }[] = [
      { raw: 'Airtel', amount: 799, day: 5 },
      { raw: 'Netflix', amount: monthly >= 15000 ? 649 : 199, day: 12 },
    ];
    for (const b of bills) {
      if (remaining < b.amount * 4 || b.day > activeDays) continue;
      seeds.push({
        day: new Date(2026, m, b.day),
        minute: randomDaytime(19, 22),
        raw: b.raw,
        amount: b.amount,
      });
      remaining -= b.amount;
    }

    // 3. Weakness (≈48% of what is left), heavy in the bad-decision window
    let weaknessBudget = remaining * 0.48;
    const fillerBudgetStart = remaining - weaknessBudget;
    const caps = new Map<string, number>();
    const weaknessSpecs = WEAKNESS_MERCHANTS[input.weakness];
    let guard = 0;
    while (weaknessBudget > 0 && guard++ < 600) {
      let spec = pickWeighted(weaknessSpecs, rng());
      const used = caps.get(spec.raw) ?? 0;
      if (spec.cap !== undefined && used >= spec.cap) {
        const alt = weaknessSpecs.find((s) => s.cap === undefined || (caps.get(s.raw) ?? 0) < s.cap);
        if (!alt) break;
        spec = alt;
      }
      if (weaknessBudget < spec.min) break;
      caps.set(spec.raw, (caps.get(spec.raw) ?? 0) + 1);
      const amount = realisticAmount(spec.min, Math.min(spec.max, weaknessBudget), rng());
      const minute = rng() < 0.68 ? randomInWindow() : randomDaytime(11, 23);
      seeds.push({ day: new Date(2026, m, pickDay()), minute, raw: spec.raw, amount });
      weaknessBudget -= amount;
    }

    // 4. Festive big-ticket outlier in Oct/Nov for bigger spenders
    let fillerBudget = fillerBudgetStart;
    if ((m === 9 || m === 10) && monthly >= 15000) {
      const amount = realisticAmount(monthly * 0.18, monthly * 0.3, rng());
      seeds.push({
        day: new Date(2026, m, Math.min(activeDays, 3 + Math.floor(rng() * 6))),
        minute: rng() < 0.5 ? randomInWindow() : randomDaytime(20, 23),
        raw: m === 9 ? 'Flipkart' : 'Amazon Pay',
        amount,
      });
      fillerBudget -= amount;
    }

    // 5. Everyday filler spend across other merchants
    const fillers = FILLER_MERCHANTS.filter((f) => f.weakness !== input.weakness);
    guard = 0;
    while (fillerBudget > 0 && guard++ < 400) {
      const spec = pickWeighted(fillers, rng());
      if (fillerBudget < spec.min) {
        if (fillerBudget < 60) break;
        continue;
      }
      const amount = realisticAmount(spec.min, Math.min(spec.max, fillerBudget), rng());
      const minute = rng() < 0.22 ? randomInWindow() : randomDaytime(9, 23);
      seeds.push({ day: new Date(2026, m, pickDay()), minute, raw: spec.raw, amount });
      fillerBudget -= amount;
    }
  }

  return seeds
    .map((s) => {
      const hh = Math.floor(s.minute / 60);
      const mm = s.minute % 60;
      const date = new Date(
        s.day.getFullYear(),
        s.day.getMonth(),
        s.day.getDate(),
        hh,
        mm,
        0,
        0
      );
      return { s, date, hh, mm };
    })
    .sort((a, b) => a.date.getTime() - b.date.getTime())
    .map(({ s, date, hh, mm }, idx) => {
      const { merchant, category } = normalizeMerchantAndCategory(s.raw, s.amount);
      const dateISO = `2026-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
        date.getDate()
      ).padStart(2, '0')}`;
      return {
        id: `quick-${idx}`,
        date,
        dateISO,
        time: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`,
        hour: hh,
        rawMerchant: s.raw,
        merchant,
        amount: s.amount,
        direction: 'DEBIT' as const,
        category,
        source: 'self_reported' as const,
      };
    });
}
