import type { WrappedAnalytics } from './analytics';
import { formatINR, maskRupeesInText } from './analytics';

/**
 * Deterministic roast copy bank.
 *
 * Every line has two families of templates: ones that quote exact ₹ figures
 * and ones that only use counts, ratios, times and percentages. When Hide ₹
 * (Share-Safe Mode) is on, only the amount-free family is used, so masked
 * amounts never produce awkward sentences like "₹••,••• on chai, beta".
 * Selection is seeded from the analytics so the same statement always gives
 * the same lines, and switching modes never re-parses anything.
 */

export type RoastMode = 'normal' | 'savage' | 'parent';

export const ROAST_MODES: { id: RoastMode; label: string }[] = [
  { id: 'normal', label: 'Normal' },
  { id: 'savage', label: 'Savage' },
  { id: 'parent', label: 'Indian Parent' },
];

export interface RoastDeck {
  receipt: string;
  instead: string;
  night: string;
  edges: string;
  angel: string;
  verdict: string;
}

export type RoastLineKey = keyof RoastDeck;

export interface RoastCtx {
  hide: boolean;
  amt: (n: number) => string;
  persona: string;
  totalSpent: number;
  debitCount: number;
  tapsPerDay: number;
  weakName: string;
  weakTotal: number;
  weakCount: number;
  weakPct: number;
  chaiCount: number;
  chaiTotal: number;
  chaiAvg: number;
  brokeMonth: string;
  instead: {
    catLabel: string;
    total: number;
    pct: number;
    goa: number;
    airpods: number;
    pg: number;
    biryani: number;
  } | null;
  night: {
    kind: 'late' | 'evening';
    timeLabel: string;
    merchant: string;
    amount: number;
    dateLabel: string;
  } | null;
  lateCount: number;
  lateTotal: number;
  edges: { startAvg: number; endAvg: number; ratio: number; frontLoaded: boolean };
  angel: { name: string; count: number; total: number; avg: number } | null;
}

type LineBuilder = (c: RoastCtx) => string[];

const n0 = (n: number) => Math.round(n).toLocaleString('en-IN');
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

// ---------------------------------------------------------------------------
// NORMAL: sharp, witty, Wrapped-style
// ---------------------------------------------------------------------------
const NORMAL: Record<RoastLineKey, LineBuilder> = {
  receipt: (c) =>
    c.hide
      ? [
          `${c.debitCount} taps, ${c.tapsPerDay} a day. ${c.weakName} got ${c.weakPct}% of everything.`,
          `${c.weakPct}% of your year went to ${c.weakName}. The other ${100 - c.weakPct}% was just warming up.`,
        ]
      : [
          `${c.amt(c.totalSpent)} across ${c.debitCount} taps. ${c.weakName} alone took ${c.amt(c.weakTotal)}.`,
          `${c.tapsPerDay} taps a day, every day. ${c.weakName} thanks you for your ${c.amt(c.weakTotal)}.`,
        ],
  instead: (c) => {
    const i = c.instead;
    if (!i) return ['Nothing discretionary to convert. Suspiciously responsible.'];
    return c.hide
      ? [
          `${i.pct}% of your spend went to ${i.catLabel}. That is ${n0(i.biryani)} plates of biryani of pure vibes.`,
          `Your ${i.catLabel} habit could have been ${i.goa} Goa trips. You chose the app instead.`,
        ]
      : [
          `${c.amt(i.total)} on ${i.catLabel}. That was ${i.goa} Goa round-trips, but sure, convenience.`,
          `${c.amt(i.total)} on ${i.catLabel} = ${n0(i.biryani)} plates of biryani. You could have fed a baraat.`,
        ];
  },
  night: (c) => {
    const nt = c.night;
    if (!nt) return ['No timestamps in this statement, so your 2 AM crimes stay off the record. For now.'];
    if (nt.kind === 'evening')
      return [
        `Your latest tap was ${nt.timeLabel} at ${nt.merchant}. Honestly? Respectable bedtime energy.`,
        `Latest move: ${nt.merchant} at ${nt.timeLabel}. The 2 AM version of you never got a chance.`,
      ];
    return c.hide
      ? [
          `${nt.timeLabel} on ${nt.dateLabel}: you opened ${nt.merchant}. ${c.lateCount} late-night ${plural(c.lateCount, 'tap', 'taps')} this year.`,
          `${c.lateCount} ${plural(c.lateCount, 'payment', 'payments')} after 11 PM. ${nt.merchant} at ${nt.timeLabel} was the main event.`,
        ]
      : [
          `${nt.timeLabel}, ${nt.dateLabel}: ${c.amt(nt.amount)} at ${nt.merchant}. Sleep was never an option.`,
          `${c.lateCount} late-night ${plural(c.lateCount, 'tap', 'taps')} worth ${c.amt(c.lateTotal)}. Nothing good is bought after midnight.`,
        ];
  },
  edges: (c) => {
    const e = c.edges;
    if (!e.frontLoaded)
      return [
        `You spend more at month-end than at the start. Either very disciplined or very confused.`,
      ];
    return c.hide
      ? [
          `You spend ${e.ratio}x more in the first 5 days than the last 7. Salary week is a personality.`,
          `Days 1 to 5: main character. Days 25 to 31: background extra. ${e.ratio}x drop.`,
        ]
      : [
          `${c.amt(e.startAvg)}/day at the start, ${c.amt(e.endAvg)}/day by the 27th. A ${e.ratio}x fall from grace.`,
          `Salary week you: ${c.amt(e.startAvg)}/day. Month-end you: ${c.amt(e.endAvg)}/day. Same person, different budget.`,
        ];
  },
  angel: (c) => {
    const a = c.angel;
    if (!a) return ['No repeat payee yet. A free agent.'];
    return c.hide
      ? [
          `${a.count} taps to ${a.name}. Ask for equity.`,
          `${a.count} payments to ${a.name}. At this point it is a subscription.`,
        ]
      : [
          `${a.count} taps to ${a.name}, ${c.amt(a.total)} total. Ask for equity.`,
          `${c.amt(a.total)} across ${a.count} taps to ${a.name}. Seed round closed.`,
        ];
  },
  verdict: (c) =>
    c.hide
      ? [
          `${c.debitCount} taps, ${c.weakPct}% to ${c.weakName}. The data has spoken.`,
          `${c.tapsPerDay} taps a day. You don't have a budget, you have a lifestyle.`,
        ]
      : [
          `${c.amt(c.totalSpent)} later, ${c.weakName} knows you better than your friends.`,
          `${c.debitCount} taps and ${c.amt(c.totalSpent)}. You don't have a budget, you have a lifestyle.`,
        ],
};

// ---------------------------------------------------------------------------
// SAVAGE: ruthless stand-up financial roast
// ---------------------------------------------------------------------------
const SAVAGE: Record<RoastLineKey, LineBuilder> = {
  receipt: (c) =>
    c.hide
      ? [
          `${c.debitCount} taps in a year. Your thumb has a better work ethic than you.`,
          `${c.weakPct}% to ${c.weakName}. That is not a habit, that is a hostage situation.`,
        ]
      : [
          `${c.amt(c.totalSpent)} gone. Your savings account is a museum exhibit now.`,
          `${c.amt(c.weakTotal)} to ${c.weakName}. That is not a habit, that is a hostage situation.`,
        ],
  instead: (c) => {
    const i = c.instead;
    if (!i) return ['You bought nothing fun. Somehow that is even sadder.'];
    return c.hide
      ? [
          `${i.pct}% on ${i.catLabel}. ${i.pg} months of PG rent, digested and forgotten.`,
          `You could have owned ${i.airpods} pairs of AirPods. Instead you own regret and delivery receipts.`,
        ]
      : [
          `${c.amt(i.total)} on ${i.catLabel}. ${i.pg} months of rent, flushed with extra raita.`,
          `${c.amt(i.total)}. ${i.airpods} pairs of AirPods. You bought ${i.catLabel} and called it self-care.`,
        ];
  },
  night: (c) => {
    const nt = c.night;
    if (!nt) return ['Your bank hid the timestamps. Smartest thing anyone did for you this year.'];
    if (nt.kind === 'evening')
      return [
        `Latest tap: ${nt.timeLabel}. Asleep by midnight and still broke. Impressive, honestly.`,
        `${nt.timeLabel} at ${nt.merchant}. Even your bad decisions have a curfew.`,
      ];
    return c.hide
      ? [
          `${nt.timeLabel}. ${nt.merchant}. Your frontal lobe clocked out hours ago.`,
          `${c.lateCount} transactions after 11 PM. Your phone should need a breathalyser.`,
        ]
      : [
          `${nt.timeLabel}: ${c.amt(nt.amount)} at ${nt.merchant}. Your frontal lobe clocked out hours ago.`,
          `${c.amt(c.lateTotal)} spent after 11 PM. Your phone should need a breathalyser.`,
        ];
  },
  edges: (c) => {
    const e = c.edges;
    if (!e.frontLoaded)
      return [`You spend more at month-end. You're not broke at the 27th, you're broke all month.`];
    return c.hide
      ? [
          `${e.ratio}x more spend on days 1 to 5. Ambani on the 2nd, beggar on the 27th.`,
          `Salary hits, brain exits. ${e.ratio}x the damage in week one.`,
        ]
      : [
          `${c.amt(e.startAvg)}/day on the 2nd, ${c.amt(e.endAvg)}/day on the 27th. Ambani to Maggi in 25 days.`,
          `Salary hits, brain exits. ${c.amt(e.startAvg)} a day until the money cries for help.`,
        ];
  },
  angel: (c) => {
    const a = c.angel;
    if (!a) return ['Nobody got your money twice. Even merchants ghost you.'];
    return c.hide
      ? [
          `${a.count} taps to ${a.name}. You are their Series A, and they don't even know your name.`,
          `${a.count} payments to ${a.name}. Stockholm syndrome, but with UPI.`,
        ]
      : [
          `${c.amt(a.total)} across ${a.count} taps to ${a.name}. They should put your face on the wall.`,
          `${a.count} taps, ${c.amt(a.total)}, one ${a.name}. Stockholm syndrome, but with UPI.`,
        ];
  },
  verdict: (c) =>
    c.hide
      ? [
          `${c.tapsPerDay} taps a day. Financial literacy left the chat in January.`,
          `${c.weakPct}% to ${c.weakName}. Your CIBIL score is filing for emotional damages.`,
        ]
      : [
          `${c.amt(c.totalSpent)} in a year. Financial literacy left the chat in January.`,
          `${c.amt(c.weakTotal)} to ${c.weakName}. Your CIBIL score is filing for emotional damages.`,
        ],
};

// ---------------------------------------------------------------------------
// INDIAN PARENT: authentic Hinglish mom/dad energy
// ---------------------------------------------------------------------------
const PARENT: Record<RoastLineKey, LineBuilder> = {
  receipt: (c) =>
    c.hide
      ? [
          `${c.debitCount} baar UPI? Itna toh humne poori naukri mein cheque nahi kaata.`,
          `${c.weakName} ko ${c.weakCount} baar paisa? Ghar pe daal-chawal nahi banta kya?`,
        ]
      : [
          `${c.amt(c.weakTotal)} ${c.weakName} pe? Ghar pe daal-chawal nahi banta kya?`,
          `${c.amt(c.totalSpent)} ek saal mein? Humne isme tumhari poori engineering karwa di thi.`,
        ],
  instead: (c) => {
    const i = c.instead;
    if (!i) return ['Kuch faltu nahi kharida? Sach bata, statement kisi aur ka hai na?'];
    return c.hide
      ? [
          `Itne mein ${i.pg} mahine ka PG rent nikal jaata beta. Sharma ji ka beta FD karwa raha hai.`,
          `${i.goa} baar Goa ghoom aate. Par nahi, ${i.catLabel} hi zaroori tha.`,
        ]
      : [
          `${c.amt(i.total)} ${i.catLabel} pe? Itne mein ${i.pg} mahine ka PG rent nikal jaata.`,
          `${c.amt(i.total)} mein ${n0(i.biryani)} plate biryani aa jaati. Poore mohalle ko khila dete.`,
        ];
  },
  night: (c) => {
    const nt = c.night;
    if (!nt) return ['Time toh dikh nahi raha statement mein. Par hum jaante hain tum kab so rahe ho.'];
    if (nt.kind === 'evening')
      return [
        `${nt.timeLabel} tak so jaate ho? Chalo, kam se kam ek kaam toh sahi kiya.`,
        `${nt.timeLabel} ke baad kuch nahi mangaaya. Mummy ko bata dein? Khush ho jaayegi.`,
      ];
    return c.hide
      ? [
          `Raat ke ${nt.timeLabel} baje ${nt.merchant}? Kal subah office kaise jaaoge?`,
          `${c.lateCount} baar raat ke 11 ke baad payment? Hum toh 10 baje light band kar dete the.`,
        ]
      : [
          `Raat ke ${nt.timeLabel} baje ${c.amt(nt.amount)} ${nt.merchant} pe? Fridge mein khaana rakha tha!`,
          `${c.amt(c.lateTotal)} raat 11 ke baad? Itne mein toh ghar ka inverter lag jaata.`,
        ];
  },
  edges: (c) => {
    const e = c.edges;
    if (!e.frontLoaded)
      return ['Mahine ke end mein zyada kharcha? Udhaar pe jee rahe ho kya beta?'];
    return c.hide
      ? [
          `2 tarikh ko Ambani, 27 tarikh ko Maggi pe zinda. ${e.ratio}x ka farak hai beta.`,
          `Salary aate hi nawab, mahine ke aakhir mein "Papa thoda bhej do". Yahi pattern hai.`,
        ]
      : [
          `2 tarikh ko Ambani, 27 ko ₹15 ki Maggi. ${c.amt(e.startAvg)} se ${c.amt(e.endAvg)} roz pe aa gaye.`,
          `Pehle 5 din ${c.amt(e.startAvg)} roz udaate ho, phir 27 ko "Papa thoda bhej do".`,
        ];
  },
  angel: (c) => {
    const a = c.angel;
    if (!a) return ['Kisi ko do baar paisa nahi diya? Kanjoos bhi nahi ho, bas confuse ho.'];
    return c.hide
      ? [
          `${a.count} baar ${a.name} ko? Usse kaho tumhe partner bana le.`,
          `${a.count} baar ${a.name}? Itna toh tum humein phone bhi nahi karte.`,
        ]
      : [
          `${a.count} baar ${a.name} ko, kul ${c.amt(a.total)}? Usse kaho tumhe partner bana le.`,
          `${c.amt(a.total)} ${a.name} ko de diye, aur Mummy ke liye ek saree nahi aayi.`,
        ];
  },
  verdict: (c) => {
    const chai =
      c.chaiCount > 0
        ? c.hide
          ? `${c.chaiCount} baar chhoti chhoti payment? Tapri khareed hi lete beta.`
          : `${c.chaiCount} baar ₹${Math.max(5, Math.round(c.chaiAvg))} ki chai? Tapri khareed hi lete beta.`
        : null;
    const base = c.hide
      ? [`Itne taps? Hamare zamane mein toh gullak hoti thi, aur woh bhari rehti thi.`]
      : [`${c.amt(c.totalSpent)} uda diye. Hamare zamane mein itne mein shaadi ho jaati thi.`];
    return chai ? [chai, ...base] : base;
  },
};

const BANKS: Record<RoastMode, Record<RoastLineKey, LineBuilder>> = {
  normal: NORMAL,
  savage: SAVAGE,
  parent: PARENT,
};

function seedFrom(a: WrappedAnalytics): number {
  const s = `${a.persona.title}|${a.debitCount}|${Math.round(a.totalSpent)}`;
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

export function buildRoastCtx(
  a: WrappedAnalytics,
  opts: { hide: boolean; displayName: (name: string, idx?: number) => string }
): RoastCtx {
  const top = a.topMerchants[0];
  const freq = a.mostFrequentMerchant;
  const late = a.latestNight;
  const instead = a.couldHaveBought;
  const get = (k: string) => instead?.benchmarks.find((b) => b.key === k)?.count ?? 0;
  return {
    hide: opts.hide,
    amt: formatINR,
    persona: a.persona.title,
    totalSpent: a.totalSpent,
    debitCount: a.debitCount,
    tapsPerDay: a.tapsPerDay,
    weakName: top ? opts.displayName(top.merchant, 0) : 'nobody',
    weakTotal: top?.total ?? 0,
    weakCount: top?.count ?? 0,
    weakPct: top && a.totalSpent > 0 ? Math.round((top.total / a.totalSpent) * 100) : 0,
    chaiCount: a.chaiIndex.count,
    chaiTotal: a.chaiIndex.total,
    chaiAvg: a.chaiIndex.count > 0 ? a.chaiIndex.total / a.chaiIndex.count : 0,
    brokeMonth: a.brokeestMonth?.label ?? 'one month',
    instead: instead
      ? {
          catLabel: instead.categoryLabel,
          total: instead.total,
          pct: instead.percentage,
          goa: get('goa'),
          airpods: get('airpods'),
          pg: get('pg'),
          biryani: get('biryani'),
        }
      : null,
    night: late
      ? {
          kind: late.kind,
          timeLabel: late.timeLabel,
          merchant: opts.displayName(late.merchant),
          amount: late.amount,
          dateLabel: late.dateLabel,
        }
      : null,
    lateCount: a.lateNight.count,
    lateTotal: a.lateNight.total,
    edges: {
      startAvg: a.monthEdges.startAvgPerDay,
      endAvg: a.monthEdges.endAvgPerDay,
      ratio: a.monthEdges.ratio,
      frontLoaded: a.monthEdges.startAvgPerDay >= a.monthEdges.endAvgPerDay,
    },
    angel: freq
      ? {
          name: opts.displayName(freq.merchant),
          count: freq.count,
          total: freq.total,
          avg: freq.count > 0 ? freq.total / freq.count : 0,
        }
      : null,
  };
}

export function buildRoastDeck(
  a: WrappedAnalytics,
  mode: RoastMode,
  opts: { hide: boolean; displayName?: (name: string, idx?: number) => string }
): RoastDeck {
  const ctx = buildRoastCtx(a, {
    hide: opts.hide,
    displayName: opts.displayName ?? ((n) => n),
  });
  const bank = BANKS[mode];
  const seed = seedFrom(a);
  const keys: RoastLineKey[] = ['receipt', 'instead', 'night', 'edges', 'angel', 'verdict'];
  const deck = {} as RoastDeck;
  keys.forEach((key, i) => {
    const options = bank[key](ctx);
    const line = options[(seed + i * 7) % options.length];
    // Belt and braces: never let an exact amount slip through in Share-Safe Mode
    deck[key] = maskRupeesInText(line, opts.hide);
  });
  return deck;
}
