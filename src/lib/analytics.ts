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

export function computeAnalytics(
  transactions: ParsedTransaction[],
  filterMode: FilterMode = '2026'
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
  const mostFrequentMerchant =
    [...allMerchants].sort((a, b) => b.count - a.count || b.total - a.total)[0] ?? null;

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
  const lateMerchantCounts = new Map<string, number>();
  for (const t of lateTxns) {
    lateMerchantCounts.set(t.merchant, (lateMerchantCounts.get(t.merchant) ?? 0) + t.amount);
  }
  const topLateMerchant = [...lateMerchantCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];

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
  });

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
    filteredTransactions: filtered,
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

  if (chaiIndex.count >= 40 || (debitCount >= 20 && chaiIndex.count / debitCount >= 0.35)) {
    return {
      title: "Chaiwala's Angel Investor",
      badge: 'MICRO-TAP ADDICT',
      roast: `${chaiIndex.count} payments under ₹50 totaling ${formatINR(chaiIndex.total)}. Bro, you basically own equity in the corner tapri now.`,
      hinglishRoast: `${chaiIndex.count} baar ₹50 se kam pay kiya hai bhai (${formatINR(chaiIndex.total)}). Tapri wale se equity maang le ab.`,
    };
  }

  if (foodPct >= 30 && foodCat) {
    return {
      title: `${topMerchant?.merchant ?? 'Delivery'}'s Favorite Tenant`,
      badge: `${foodPct}% ON FOOD`,
      roast: `${formatINR(foodCat.total)} on food & quick-commerce alone. Your kitchen gas cylinder is still on its factory seal.`,
      hinglishRoast: `${formatINR(foodCat.total)} sirf food & quick-commerce pe? Kitchen ka gas cylinder abhi bhi factory seal mein hai kya?`,
    };
  }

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
    roast: `${formatINR(totalSpent)} spent across ${debitCount} taps — ${topMerchant ? `${topMerchant.merchant} still took ${formatINR(topMerchant.total)} from you though.` : 'suspiciously disciplined.'}`,
    hinglishRoast: `${formatINR(totalSpent)} kharch kiye ${debitCount} taps mein — ${topMerchant ? `${topMerchant.merchant} ne phir bhi ${formatINR(topMerchant.total)} le hi liye.` : 'itna discipline kahan se aaya?'}`,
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
