import type { ParsedTransaction, SpendCategory } from './types';

export type FilterMode = '2026' | 'all';

export interface MerchantStat {
  merchant: string;
  total: number;
  count: number;
  category: SpendCategory;
}

export interface CategoryStat {
  category: SpendCategory;
  total: number;
  count: number;
  percentage: number;
}

export interface MonthlySpend {
  monthKey: string; // YYYY-MM
  label: string; // Jan, Feb, ...
  total: number;
  count: number;
  isBrokeest: boolean;
}

export interface LateNightDamage {
  available: boolean;
  count: number;
  total: number;
  topMerchant?: string;
}

export interface BiggestDayDamage {
  dateISO: string;
  label: string;
  total: number;
  count: number;
}

export interface ChaiIndex {
  count: number;
  total: number;
  topMerchant?: string;
}

export interface LateNightPick {
  /** 'late' = 11 PM to 4 AM, 'evening' = latest tap of the day otherwise */
  kind: 'late' | 'evening';
  merchant: string;
  amount: number;
  dateISO: string;
  dateLabel: string;
  time: string; // HH:MM 24h
  timeLabel: string; // e.g. 2:47 AM
}

export interface MonthEdges {
  /** Average spend per calendar day on days 1 to 5 */
  startAvgPerDay: number;
  /** Average spend per calendar day on days 25 to 31 */
  endAvgPerDay: number;
  startTotal: number;
  endTotal: number;
  /** startAvgPerDay / endAvgPerDay (Infinity-safe, capped at 99) */
  ratio: number;
  /** Average spend per calendar day for each day of month 1..31 */
  byDayOfMonth: number[];
}

export interface Benchmark {
  key: 'goa' | 'airpods' | 'pg' | 'biryani';
  label: string;
  unitPrice: number;
  count: number;
}

export interface CouldHaveBought {
  category: SpendCategory;
  categoryLabel: string;
  total: number;
  percentage: number;
  benchmarks: Benchmark[];
}

export interface PersonaResult {
  title: string;
  badge: string;
  roast: string;
  hinglishRoast: string;
}

export interface WrappedAnalytics {
  filterMode: FilterMode;
  totalTransactions: number;
  debitCount: number;
  creditCount: number;
  totalSpent: number;
  totalReceived: number;
  netBurn: number;
  isSurplus: boolean;
  netDelta: number;
  spanDays: number;
  tapsPerDay: number;
  topMerchants: MerchantStat[];
  mostFrequentMerchant: MerchantStat | null;
  categories: CategoryStat[];
  lateNight: LateNightDamage;
  biggestDay: BiggestDayDamage | null;
  chaiIndex: ChaiIndex;
  biggestTransaction: ParsedTransaction | null;
  monthly: MonthlySpend[];
  brokeestMonth: MonthlySpend | null;
  persona: PersonaResult;
  /** Top merchants by number of taps (debits) */
  frequentMerchants: MerchantStat[];
  latestNight: LateNightPick | null;
  monthEdges: MonthEdges;
  couldHaveBought: CouldHaveBought | null;
  filteredTransactions: ParsedTransaction[];
}

const MONTH_LABELS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const ALL_CATEGORIES: SpendCategory[] = [
  'Food Delivery',
  'Travel & Rides',
  'Shopping',
  'Chai & Tapri',
  'Subscriptions & Bills',
  'P2P & Others',
];

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function formatMaskedINR(amount: number, hideAmounts: boolean): string {
  return hideAmounts ? '₹••,•••' : formatINR(amount);
}

export function maskRupeesInText(text: string, hideAmounts: boolean): string {
  if (!hideAmounts) return text;
  return text.replace(/₹[\d,]+(?:\.\d+)?/g, '₹••,•••');
}

const KNOWN_PUBLIC_BRANDS = new Set([
  'zomato',
  'swiggy',
  'swiggy instamart',
  'blinkit',
  'zepto',
  'bigbasket',
  "domino's",
  "mcdonald's",
  'starbucks',
  'third wave coffee',
  'kfc',
  'burger king',
  'haldiram',
  'uber',
  'ola',
  'rapido',
  'irctc',
  'indigo',
  'makemytrip',
  'redbus',
  'namma yatri',
  'blusmart',
  'metro rail',
  'fastag',
  'amazon',
  'flipkart',
  'myntra',
  'ajio',
  'nykaa',
  'meesho',
  'decathlon',
  'croma',
  'lenskart',
  'zara',
  'zudio / trent',
  'netflix',
  'spotify',
  'youtube',
  'jiohotstar',
  'apple services',
  'google play',
  'chatgpt / openai',
  'airtel',
  'jio',
  'vi',
  'utility bills',
  'broadband',
  'bookmyshow',
]);

export function maskRecipientName(
  name: string,
  hideNames: boolean,
  personIndex?: number
): string {
  if (!hideNames) return name;
  const normalized = name.trim().toLowerCase();
  if (KNOWN_PUBLIC_BRANDS.has(normalized)) return name;
  return personIndex !== undefined ? `Person #${personIndex + 1}` : 'Someone Special';
}

export interface AnalyticsOptions {
  /** Category the user named as their weakness (Quick Roast); steers the persona */
  personaFocus?: SpendCategory;
}

export function computeAnalytics(
  transactions: ParsedTransaction[],
  filterMode: FilterMode = '2026',
  options: AnalyticsOptions = {}
): WrappedAnalytics {
  const filtered =
    filterMode === '2026'
      ? transactions.filter((t) => t.dateISO.startsWith('2026-'))
      : transactions;

  const debits = filtered.filter((t) => t.direction === 'DEBIT');
  const credits = filtered.filter((t) => t.direction === 'CREDIT');

  const totalSpent = debits.reduce((sum, t) => sum + t.amount, 0);
  const totalReceived = credits.reduce((sum, t) => sum + t.amount, 0);
  const netBurn = totalSpent - totalReceived;
  const isSurplus = totalReceived > totalSpent;
  const netDelta = Math.abs(netBurn);

  // Span days for tapsPerDay
  let spanDays = 1;
  if (filtered.length >= 2) {
    const times = filtered.map((t) => t.date.getTime());
    const minT = Math.min(...times);
    const maxT = Math.max(...times);
    spanDays = Math.max(1, Math.ceil((maxT - minT) / (1000 * 60 * 60 * 24)) + 1);
  }
  const tapsPerDay = Number((debits.length / spanDays).toFixed(1));

  // Merchant aggregation (debits only)
  const merchantMap = new Map<string, MerchantStat>();
  for (const t of debits) {
    const existing = merchantMap.get(t.merchant);
    if (existing) {
      existing.total += t.amount;
      existing.count += 1;
    } else {
      merchantMap.set(t.merchant, {
        merchant: t.merchant,
        total: t.amount,
        count: 1,
        category: t.category,
      });
    }
  }
  const allMerchants = [...merchantMap.values()];
  const topMerchants = [...allMerchants]
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);
  const frequentMerchants = [...allMerchants]
    .sort((a, b) => b.count - a.count || b.total - a.total)
    .slice(0, 5);
  const mostFrequentMerchant = frequentMerchants[0] ?? null;

  // Category aggregation
  const catMap = new Map<SpendCategory, { total: number; count: number }>();
  for (const cat of ALL_CATEGORIES) {
    catMap.set(cat, { total: 0, count: 0 });
  }
  for (const t of debits) {
    const entry = catMap.get(t.category)!;
    entry.total += t.amount;
    entry.count += 1;
  }
  const categories: CategoryStat[] = ALL_CATEGORIES.map((category) => {
    const { total, count } = catMap.get(category)!;
    const percentage = totalSpent > 0 ? Math.round((total / totalSpent) * 100) : 0;
    return { category, total, count, percentage };
  }).sort((a, b) => b.total - a.total);

  // Late-night damage: 23:00 to 03:59 (hour >= 23 || hour < 4)
  const hasTimestamps = debits.some((t) => t.hour !== undefined);
  const lateTxns = debits.filter(
    (t) => t.hour !== undefined && (t.hour >= 23 || t.hour < 4)
  );
  const lateTotal = lateTxns.reduce((s, t) => s + t.amount, 0);
  // Most frequent late-night merchant (order count, ₹ total as tie-break)
  const lateMerchantCounts = new Map<string, { count: number; total: number }>();
  for (const t of lateTxns) {
    const cur = lateMerchantCounts.get(t.merchant) ?? { count: 0, total: 0 };
    cur.count += 1;
    cur.total += t.amount;
    lateMerchantCounts.set(t.merchant, cur);
  }
  const topLateMerchant = [...lateMerchantCounts.entries()].sort(
    (a, b) => b[1].count - a[1].count || b[1].total - a[1].total
  )[0]?.[0];

  const lateNight: LateNightDamage = {
    available: hasTimestamps,
    count: lateTxns.length,
    total: lateTotal,
    topMerchant: topLateMerchant,
  };

  // Biggest single-day damage (fallback when no timestamps, also useful metadata)
  const dayMap = new Map<string, { total: number; count: number }>();
  for (const t of debits) {
    const cur = dayMap.get(t.dateISO) ?? { total: 0, count: 0 };
    cur.total += t.amount;
    cur.count += 1;
    dayMap.set(t.dateISO, cur);
  }
  let biggestDay: BiggestDayDamage | null = null;
  for (const [dateISO, info] of dayMap.entries()) {
    if (!biggestDay || info.total > biggestDay.total) {
      const [y, m, d] = dateISO.split('-').map(Number);
      const label = `${d} ${MONTH_LABELS[(m || 1) - 1]} ${y}`;
      biggestDay = { dateISO, label, total: info.total, count: info.count };
    }
  }

  // Chai / Tapri Index: debits <= ₹50
  const chaiTxns = debits.filter((t) => t.amount <= 50);
  const chaiTotal = chaiTxns.reduce((s, t) => s + t.amount, 0);
  const chaiMerchants = new Map<string, number>();
  for (const t of chaiTxns) {
    chaiMerchants.set(t.merchant, (chaiMerchants.get(t.merchant) ?? 0) + 1);
  }
  const topChaiMerchant = [...chaiMerchants.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const chaiIndex: ChaiIndex = {
    count: chaiTxns.length,
    total: chaiTotal,
    topMerchant: topChaiMerchant,
  };

  // Biggest single transaction
  const biggestTransaction =
    [...debits].sort((a, b) => b.amount - a.amount)[0] ?? null;

  // Month-by-Month chaos
  const monthMap = new Map<string, { total: number; count: number }>();
  if (filterMode === '2026') {
    for (let m = 0; m < 12; m++) {
      const key = `2026-${String(m + 1).padStart(2, '0')}`;
      monthMap.set(key, { total: 0, count: 0 });
    }
  }
  for (const t of debits) {
    const key = t.dateISO.slice(0, 7);
    const cur = monthMap.get(key) ?? { total: 0, count: 0 };
    cur.total += t.amount;
    cur.count += 1;
    monthMap.set(key, cur);
  }

  const sortedKeys = [...monthMap.keys()].sort();
  let maxMonthTotal = -1;
  let maxMonthKey = '';
  for (const k of sortedKeys) {
    const val = monthMap.get(k)!.total;
    if (val > maxMonthTotal) {
      maxMonthTotal = val;
      maxMonthKey = k;
    }
  }

  const monthly: MonthlySpend[] = sortedKeys.map((key) => {
    const mIdx = Number(key.slice(5, 7)) - 1;
    const label = MONTH_LABELS[mIdx] ?? key;
    const { total, count } = monthMap.get(key)!;
    return {
      monthKey: key,
      label,
      total,
      count,
      isBrokeest: key === maxMonthKey && total > 0,
    };
  });
  const brokeestMonth = monthly.find((m) => m.isBrokeest) ?? null;

  const persona = derivePersona({
    totalSpent,
    netBurn,
    debitCount: debits.length,
    tapsPerDay,
    topMerchants,
    categories,
    lateNight,
    chaiIndex,
    brokeestMonth,
    focus: options.personaFocus,
  });

  const latestNight = pickLatestNight(debits);
  const monthEdges = computeMonthEdges(debits);
  const couldHaveBought = computeCouldHaveBought(categories);

  return {
    filterMode,
    totalTransactions: filtered.length,
    debitCount: debits.length,
    creditCount: credits.length,
    totalSpent,
    totalReceived,
    netBurn,
    isSurplus,
    netDelta,
    spanDays,
    tapsPerDay,
    topMerchants,
    mostFrequentMerchant,
    categories,
    lateNight,
    biggestDay,
    chaiIndex,
    biggestTransaction,
    monthly,
    brokeestMonth,
    persona,
    frequentMerchants,
    latestNight,
    monthEdges,
    couldHaveBought,
    filteredTransactions: filtered,
  };
}

function formatDateLabel(dateISO: string): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  return `${d} ${MONTH_LABELS[(m || 1) - 1]} ${y}`;
}

export function formatClock(time: string): string {
  const [hh, mm] = time.split(':').map(Number);
  const suffix = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${String(mm).padStart(2, '0')} ${suffix}`;
}

/**
 * Finds the transaction deepest into the night. Minutes are counted from 6 PM,
 * so 2:47 AM beats 11:50 PM. Taps after 6 AM and before 6 PM only count when
 * nothing later exists.
 */
function pickLatestNight(debits: ParsedTransaction[]): LateNightPick | null {
  let best: ParsedTransaction | null = null;
  let bestScore = -1;
  for (const t of debits) {
    if (!t.time) continue;
    const [hh, mm] = t.time.split(':').map(Number);
    if (!Number.isFinite(hh) || !Number.isFinite(mm)) continue;
    const minutes = hh * 60 + mm;
    // 18:00 -> 0, 23:59 -> 359, 00:00 -> 360, 05:59 -> 719, daytime -> below 0 band
    const score =
      hh >= 18 || hh < 6 ? 1 + ((minutes - 18 * 60 + 24 * 60) % (24 * 60)) : minutes / 10000;
    if (score > bestScore || (score === bestScore && best && t.amount > best.amount)) {
      best = t;
      bestScore = score;
    }
  }
  if (!best || !best.time) return null;
  const hour = Number(best.time.slice(0, 2));
  return {
    kind: hour >= 23 || hour < 4 ? 'late' : 'evening',
    merchant: best.merchant,
    amount: best.amount,
    dateISO: best.dateISO,
    dateLabel: formatDateLabel(best.dateISO),
    time: best.time,
    timeLabel: formatClock(best.time),
  };
}

function daysInMonth(year: number, monthIdx: number): number {
  return new Date(year, monthIdx + 1, 0).getDate();
}

function computeMonthEdges(debits: ParsedTransaction[]): MonthEdges {
  const totalsByDay = new Array<number>(31).fill(0);
  const months = new Set<string>();
  for (const t of debits) {
    const day = Number(t.dateISO.slice(8, 10));
    if (day >= 1 && day <= 31) totalsByDay[day - 1] += t.amount;
    months.add(t.dateISO.slice(0, 7));
  }
  // How many times each day-of-month occurred across the active months
  const occurrences = new Array<number>(31).fill(0);
  for (const key of months) {
    const y = Number(key.slice(0, 4));
    const m = Number(key.slice(5, 7)) - 1;
    const dim = daysInMonth(y, m);
    for (let d = 1; d <= dim; d++) occurrences[d - 1] += 1;
  }
  const byDayOfMonth = totalsByDay.map((tot, i) =>
    occurrences[i] > 0 ? tot / occurrences[i] : 0
  );
  const sumRange = (arr: number[], from: number, to: number) =>
    arr.slice(from - 1, to).reduce((a, b) => a + b, 0);
  const startTotal = sumRange(totalsByDay, 1, 5);
  const endTotal = sumRange(totalsByDay, 25, 31);
  const startDays = Math.max(1, sumRange(occurrences, 1, 5));
  const endDays = Math.max(1, sumRange(occurrences, 25, 31));
  const startAvgPerDay = startTotal / startDays;
  const endAvgPerDay = endTotal / endDays;
  const ratio =
    endAvgPerDay > 0
      ? Math.min(99, Number((startAvgPerDay / endAvgPerDay).toFixed(1)))
      : startAvgPerDay > 0
      ? 99
      : 1;
  return { startAvgPerDay, endAvgPerDay, startTotal, endTotal, ratio, byDayOfMonth };
}

const DISCRETIONARY: SpendCategory[] = [
  'Food Delivery',
  'Shopping',
  'Travel & Rides',
  'Chai & Tapri',
];

const CATEGORY_LABELS: Record<SpendCategory, string> = {
  'Food Delivery': 'food delivery',
  'Travel & Rides': 'rides & travel',
  Shopping: 'online shopping',
  'Chai & Tapri': 'chai & tapri',
  'Subscriptions & Bills': 'subscriptions',
  'P2P & Others': 'friends & splits',
};

/** Rough 2026 Indian price points, used only for relatable comparisons. */
export const BENCHMARK_PRICES: { key: Benchmark['key']; label: string; unitPrice: number }[] = [
  { key: 'goa', label: 'Goa round-trip flights', unitPrice: 9000 },
  { key: 'airpods', label: 'pairs of AirPods', unitPrice: 12900 },
  { key: 'pg', label: 'months of Bangalore PG rent', unitPrice: 12000 },
  { key: 'biryani', label: 'plates of biryani', unitPrice: 280 },
];

function computeCouldHaveBought(categories: CategoryStat[]): CouldHaveBought | null {
  const pick =
    categories
      .filter((c) => DISCRETIONARY.includes(c.category) && c.total > 0)
      .sort((a, b) => b.total - a.total)[0] ??
    categories.filter((c) => c.total > 0).sort((a, b) => b.total - a.total)[0];
  if (!pick) return null;
  return {
    category: pick.category,
    categoryLabel: CATEGORY_LABELS[pick.category],
    total: pick.total,
    percentage: pick.percentage,
    benchmarks: BENCHMARK_PRICES.map((b) => ({
      ...b,
      count: Number((pick.total / b.unitPrice).toFixed(pick.total / b.unitPrice < 10 ? 1 : 0)),
    })),
  };
}

function derivePersona(input: {
  totalSpent: number;
  netBurn: number;
  debitCount: number;
  tapsPerDay: number;
  topMerchants: MerchantStat[];
  categories: CategoryStat[];
  lateNight: LateNightDamage;
  chaiIndex: ChaiIndex;
  brokeestMonth: MonthlySpend | null;
  focus?: SpendCategory;
}): PersonaResult {
  const {
    totalSpent,
    netBurn,
    debitCount,
    tapsPerDay,
    topMerchants,
    categories,
    lateNight,
    chaiIndex,
    brokeestMonth,
    focus,
  } = input;

  if (debitCount === 0) {
    return {
      title: 'Ghost Mode',
      badge: '0 TAPS DETECTED',
      roast: 'Zero debits found here. Either you live off cash or you uploaded the wrong statement.',
      hinglishRoast: 'Zero debits mile hain. Cash pe jee rahe ho ya galat statement daal di?',
    };
  }

  const foodCat = categories.find((c) => c.category === 'Food Delivery');
  const foodPct = foodCat?.percentage ?? 0;
  const topMerchant = topMerchants[0];

  if (lateNight.available && lateNight.count >= 10 && lateNight.total >= 3000) {
    const nightMerchant = lateNight.topMerchant ?? 'Zomato';
    return {
      title: `Midnight ${nightMerchant} Sponsor`,
      badge: '11PM–4AM MENACE',
      roast: `You blew ${formatINR(lateNight.total)} across ${lateNight.count} post-11PM orders. Your sleep schedule is as wrecked as your savings.`,
      hinglishRoast: `Raat ke 12 baje ${nightMerchant} ko apna co-founder bana rakha hai. ${formatINR(lateNight.total)} across ${lateNight.count} midnight orders!`,
    };
  }

  const catOf = (c: SpendCategory) => categories.find((x) => x.category === c);

  /** Category-led personas. Thresholds are checked by the caller. */
  const categoryPersona = (cat: SpendCategory): PersonaResult | null => {
    const stat = catOf(cat);
    switch (cat) {
      case 'Chai & Tapri':
        if (chaiIndex.count === 0) return null;
        return {
          title: "Chaiwala's Angel Investor",
          badge: 'MICRO-TAP ADDICT',
          roast: `${chaiIndex.count} payments under ₹50 totaling ${formatINR(chaiIndex.total)}. Bro, you basically own equity in the corner tapri now.`,
          hinglishRoast: `${chaiIndex.count} baar ₹50 se kam pay kiya hai bhai (${formatINR(chaiIndex.total)}). Tapri wale se equity maang le ab.`,
        };
      case 'Food Delivery':
        if (!stat || stat.total <= 0) return null;
        return {
          title: `${topMerchant?.category === 'Food Delivery' ? topMerchant.merchant : 'Delivery'}'s Favorite Tenant`,
          badge: `${stat.percentage}% ON FOOD`,
          roast: `${formatINR(stat.total)} on food & quick-commerce alone. Your kitchen gas cylinder is still on its factory seal.`,
          hinglishRoast: `${formatINR(stat.total)} sirf food & quick-commerce pe? Kitchen ka gas cylinder abhi bhi factory seal mein hai kya?`,
        };
      case 'Shopping':
        if (!stat || stat.total <= 0) return null;
        return {
          title: 'Cart-to-Checkout Speedrunner',
          badge: `${stat.percentage}% ON SHOPPING`,
          roast: `${formatINR(stat.total)} on online shopping. The delivery guy knows your building's lift is broken.`,
          hinglishRoast: `${formatINR(stat.total)} online shopping pe? Delivery wala ab Diwali pe mithai bhi le aata hai.`,
        };
      case 'P2P & Others':
        if (!stat || stat.total <= 0) return null;
        return {
          title: "The Group Chat's ATM",
          badge: `${stat.percentage}% TO FRIENDS`,
          roast: `${formatINR(stat.total)} sent to people. You are not a friend, you are a funding round.`,
          hinglishRoast: `${formatINR(stat.total)} doston ko bhej diye. Splitwise mein tera naam "Bank" save hai.`,
        };
      case 'Travel & Rides':
        if (!stat || stat.total <= 0) return null;
        return {
          title: "Uber's Platinum Passenger",
          badge: `${stat.percentage}% ON RIDES`,
          roast: `${formatINR(stat.total)} on rides. Walking 800 metres is apparently a premium feature now.`,
          hinglishRoast: `${formatINR(stat.total)} rides pe? 800 metre chalne mein kya izzat chali jaati hai?`,
        };
      default:
        return null;
    }
  };

  // Self-reported decks name their own weakness: honour it before the generic rules
  if (focus) {
    const focused = categoryPersona(focus);
    if (focused) return focused;
  }

  if (chaiIndex.count >= 40 || (debitCount >= 20 && chaiIndex.count / debitCount >= 0.35)) {
    return categoryPersona('Chai & Tapri')!;
  }
  if (foodPct >= 30 && foodCat) return categoryPersona('Food Delivery')!;
  if ((catOf('Shopping')?.percentage ?? 0) >= 35) return categoryPersona('Shopping')!;
  if ((catOf('P2P & Others')?.percentage ?? 0) >= 35) return categoryPersona('P2P & Others')!;
  if ((catOf('Travel & Rides')?.percentage ?? 0) >= 30) return categoryPersona('Travel & Rides')!;

  if (tapsPerDay >= 4 || debitCount >= 400) {
    return {
      title: 'UPI Machine Gun',
      badge: `${tapsPerDay} TAPS / DAY`,
      roast: `${debitCount} outgoing taps (${tapsPerDay}/day). Even your bank's fraud detection gave up and accepted your fate.`,
      hinglishRoast: `Din ke ${tapsPerDay} UPI taps (${debitCount} total). Tera bank ka fraud-alert bhi ab thak ke chup baith gaya hai.`,
    };
  }

  if (netBurn > 0 && totalSpent > 100000) {
    return {
      title: 'Certified Broke Legend',
      badge: 'NET BURN KING',
      roast: `Net burn of ${formatINR(netBurn)} with ${brokeestMonth?.label ?? 'one brutal month'} doing ${formatINR(brokeestMonth?.total ?? 0)} of pure damage.`,
      hinglishRoast: `Net burn ${formatINR(netBurn)} aur ${brokeestMonth?.label ?? 'ek mahine'} ne akele ${formatINR(brokeestMonth?.total ?? 0)} ka nuksaan kiya. Bank balance ro raha hai, par UPI rukna nahi chahiye.`,
    };
  }

  return {
    title: 'Calculated UPI Sniper',
    badge: 'CONTROLLED CHAOS',
    roast: `${formatINR(totalSpent)} spent across ${debitCount} taps. ${topMerchant ? `${topMerchant.merchant} still took ${formatINR(topMerchant.total)} from you though.` : 'suspiciously disciplined.'}`,
    hinglishRoast: `${formatINR(totalSpent)} kharch kiye ${debitCount} taps mein. ${topMerchant ? `${topMerchant.merchant} ne phir bhi ${formatINR(topMerchant.total)} le hi liye.` : 'itna discipline kahan se aaya?'}`,
  };
}

export function exportTransactionsCsv(transactions: ParsedTransaction[]): string {
  const header = ['Date', 'Time', 'Merchant', 'Category', 'Direction', 'Amount (INR)', 'Source', 'Raw Details'];
  const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const rows = transactions.map((t) =>
    [
      t.dateISO,
      t.time ?? '',
      t.merchant,
      t.category,
      t.direction,
      t.amount.toFixed(2),
      t.source,
      t.rawMerchant,
    ]
      .map(escape)
      .join(',')
  );
  return [header.join(','), ...rows].join('\n');
}
