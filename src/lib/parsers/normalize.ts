import type { SpendCategory } from '../types';

interface BrandRule {
  pattern: RegExp;
  name: string;
  category: SpendCategory;
}

const BRAND_RULES: BrandRule[] = [
  // Food Delivery & Quick Commerce
  { pattern: /\bzomato\b/i, name: 'Zomato', category: 'Food Delivery' },
  { pattern: /\bswiggy\s*instamart\b|\binstamart\b/i, name: 'Swiggy Instamart', category: 'Food Delivery' },
  { pattern: /\bswiggy\b|\bbundl\s*tech/i, name: 'Swiggy', category: 'Food Delivery' },
  { pattern: /\bblinkit\b|\bgrofers\b/i, name: 'Blinkit', category: 'Food Delivery' },
  { pattern: /\bzepto\b|\bkiranakart\b/i, name: 'Zepto', category: 'Food Delivery' },
  { pattern: /\bbigbasket\b|\bbb\s*daily\b/i, name: 'BigBasket', category: 'Food Delivery' },
  { pattern: /\bdomino'?s\b|\bjubilant\s*food/i, name: "Domino's", category: 'Food Delivery' },
  { pattern: /\bmcdonald'?s\b/i, name: "McDonald's", category: 'Food Delivery' },
  { pattern: /\bstarbucks\b/i, name: 'Starbucks', category: 'Food Delivery' },
  { pattern: /\bthird\s*wave\b/i, name: 'Third Wave Coffee', category: 'Food Delivery' },
  { pattern: /\bkfc\b/i, name: 'KFC', category: 'Food Delivery' },
  { pattern: /\bburger\s*king\b/i, name: 'Burger King', category: 'Food Delivery' },
  { pattern: /\bhaldiram/i, name: 'Haldiram', category: 'Food Delivery' },

  // Travel & Rides
  { pattern: /\buber\b/i, name: 'Uber', category: 'Travel & Rides' },
  { pattern: /\bola\b|\bani\s*technologies\b/i, name: 'Ola', category: 'Travel & Rides' },
  { pattern: /\brapido\b|\broppen\b/i, name: 'Rapido', category: 'Travel & Rides' },
  { pattern: /\birctc\b/i, name: 'IRCTC', category: 'Travel & Rides' },
  { pattern: /\bindigo\b|\binterglobe\b/i, name: 'IndiGo', category: 'Travel & Rides' },
  { pattern: /\bmakemytrip\b|\bmmt\b/i, name: 'MakeMyTrip', category: 'Travel & Rides' },
  { pattern: /\bredbus\b/i, name: 'redBus', category: 'Travel & Rides' },
  { pattern: /\bnamma\s*yatri\b/i, name: 'Namma Yatri', category: 'Travel & Rides' },
  { pattern: /\bblusmart\b/i, name: 'BluSmart', category: 'Travel & Rides' },
  { pattern: /\bmetro\b|\bdmrc\b|\bbmrcl\b/i, name: 'Metro Rail', category: 'Travel & Rides' },
  { pattern: /\bfastag\b|\bnhai\b/i, name: 'FASTag', category: 'Travel & Rides' },

  // Shopping
  { pattern: /\bamazon\b|\bamzn\b/i, name: 'Amazon', category: 'Shopping' },
  { pattern: /\bflipkart\b/i, name: 'Flipkart', category: 'Shopping' },
  { pattern: /\bmyntra\b/i, name: 'Myntra', category: 'Shopping' },
  { pattern: /\bajio\b/i, name: 'AJIO', category: 'Shopping' },
  { pattern: /\bnykaa\b/i, name: 'Nykaa', category: 'Shopping' },
  { pattern: /\bmeesho\b/i, name: 'Meesho', category: 'Shopping' },
  { pattern: /\bdecathlon\b/i, name: 'Decathlon', category: 'Shopping' },
  { pattern: /\bcroma\b/i, name: 'Croma', category: 'Shopping' },
  { pattern: /\blenskart\b/i, name: 'Lenskart', category: 'Shopping' },
  { pattern: /\bzara\b/i, name: 'Zara', category: 'Shopping' },
  { pattern: /\bwestside\b|\bzudio\b/i, name: 'Zudio / Trent', category: 'Shopping' },

  // Subscriptions & Bills
  { pattern: /\bnetflix\b/i, name: 'Netflix', category: 'Subscriptions & Bills' },
  { pattern: /\bspotify\b/i, name: 'Spotify', category: 'Subscriptions & Bills' },
  { pattern: /\byoutube\b/i, name: 'YouTube', category: 'Subscriptions & Bills' },
  { pattern: /\bhotstar\b|\bdisney/i, name: 'JioHotstar', category: 'Subscriptions & Bills' },
  { pattern: /\bapple\s*(services|media|itunes|one)\b/i, name: 'Apple Services', category: 'Subscriptions & Bills' },
  { pattern: /\bgoogle\s*play\b/i, name: 'Google Play', category: 'Subscriptions & Bills' },
  { pattern: /\bopenai\b|\bchatgpt\b/i, name: 'ChatGPT / OpenAI', category: 'Subscriptions & Bills' },
  { pattern: /\bairtel\b/i, name: 'Airtel', category: 'Subscriptions & Bills' },
  { pattern: /\bjio\b|\breliance\s*jio\b/i, name: 'Jio', category: 'Subscriptions & Bills' },
  { pattern: /\bvodafone\b|\bvi\s*prepaid\b|\bvi\s*postpaid\b/i, name: 'Vi', category: 'Subscriptions & Bills' },
  { pattern: /\bbescom\b|\btata\s*power\b|\badani\s*elec|\bmseb\b|\bbilldesk\b/i, name: 'Utility Bills', category: 'Subscriptions & Bills' },
  { pattern: /\bact\s*fibernet\b|\bhathway\b/i, name: 'Broadband', category: 'Subscriptions & Bills' },
];

const CHAI_KEYWORDS = /\b(chai|tea|tapri|coffee|pan|paan|bakery|snacks|canteen|sutta|bun|samosa|vada\s*pav|juice|lassi|kirana)\b/i;

export function cleanMerchantString(raw: string): string {
  let s = raw
    .replace(/\u00a0/g, ' ')
    .replace(/^(paid\s+to|money\s+received\s+from|received\s+from|payment\s+to|money\s+sent\s+to|transfer\s+to|to|from)\s+/i, '')
    .replace(/\b(upi|imps|neft|rtgs)\b[\/\-\s:]*/gi, ' ')
    .replace(/\b(cr|dr)\b[\/\-\s:]*/gi, ' ')
    .replace(/[@][a-z0-9._-]+/gi, '') // strip UPI handles like @okicici
    .replace(/\b\d{6,}\b/g, '') // strip long ref numbers
    .replace(/[*_#|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Remove trailing punctuation/hyphens
  s = s.replace(/^[-:.,/\s]+|[-:.,/\s]+$/g, '').trim();

  // Strip common corporate suffixes for cleaner grouping
  s = s
    .replace(/\b(private\s+limited|pvt\.?\s*ltd\.?|limited|ltd\.?|llp|inc\.?|online|technologies|india)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!s) return 'Unknown Merchant';

  // Title-case if all caps or all lowercase
  if (s === s.toUpperCase() || s === s.toLowerCase()) {
    return s
      .split(' ')
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
  }
  return s;
}

export function normalizeMerchantAndCategory(
  rawMerchant: string,
  amount: number
): { merchant: string; category: SpendCategory } {
  const cleaned = cleanMerchantString(rawMerchant);
  const haystack = `${rawMerchant} ${cleaned}`;

  for (const rule of BRAND_RULES) {
    if (rule.pattern.test(haystack)) {
      return { merchant: rule.name, category: rule.category };
    }
  }

  if (CHAI_KEYWORDS.test(haystack) || amount <= 50) {
    return { merchant: cleaned, category: 'Chai & Tapri' };
  }

  return { merchant: cleaned, category: 'P2P & Others' };
}

export function parseSignedINR(
  val: unknown
): { amount: number; sign: -1 | 1 | 0 } | null {
  if (typeof val === 'number') {
    if (!Number.isFinite(val) || val === 0) return null;
    return { amount: Math.abs(val), sign: val < 0 ? -1 : 1 };
  }
  if (typeof val !== 'string') return null;

  const trimmed = val.trim();
  if (!trimmed) return null;

  let sign: -1 | 1 | 0 = 0;
  if (/^[-−]/.test(trimmed) || /\bdr\b$/i.test(trimmed)) sign = -1;
  else if (/^\+/.test(trimmed) || /\bcr\b$/i.test(trimmed)) sign = 1;

  const cleaned = trimmed
    .replace(/[₹,\s]/g, '')
    .replace(/(?:rs\.?|inr)/gi, '')
    .replace(/(cr|dr)$/i, '')
    .replace(/^[-−+]+/, '')
    .trim();

  if (!cleaned) return null;
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n === 0) return null;
  return { amount: Math.abs(n), sign };
}

export function parseINRNumber(val: unknown): number | null {
  return parseSignedINR(val)?.amount ?? null;
}

const MONTHS: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

export interface StatementPeriod {
  start: Date;
  end: Date;
}

export function extractStatementPeriod(text: string): StatementPeriod | null {
  // Matches e.g. "13 DEC'25 - 12 DEC'26" or "13 Dec 2025 - 12 Dec 2026"
  const m = text.match(
    /(\d{1,2}[\s-]+[A-Za-z]{3,9}[,'\u2019\-\s]+\d{2,4})\s*[-–to]+\s*(\d{1,2}[\s-]+[A-Za-z]{3,9}[,'\u2019\-\s]+\d{2,4})/i
  );
  if (!m) return null;
  const start = parseFlexibleDate(m[1]);
  const end = parseFlexibleDate(m[2]);
  if (!start || !end) return null;
  return { start: start.date, end: end.date };
}

export function parseFlexibleDate(
  dateStr: string,
  timeStr?: string,
  period?: StatementPeriod | null
): { date: Date; dateISO: string; time?: string; hour?: number } | null {
  const raw = dateStr.trim();
  if (!raw) return null;

  let year: number | undefined;
  let month: number | undefined;
  let day: number | undefined;

  // 1. YYYY-MM-DD or YYYY/MM/DD
  let m = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (m) {
    year = Number(m[1]);
    month = Number(m[2]) - 1;
    day = Number(m[3]);
  }

  // 2. DD/MM/YYYY or DD-MM-YYYY or DD/MM/YY
  if (year === undefined) {
    m = raw.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})/);
    if (m) {
      day = Number(m[1]);
      month = Number(m[2]) - 1;
      year = Number(m[3]);
      if (year < 100) year += 2000;
    }
  }

  // 3. DD Mon YYYY, DD Mon'YY, DD-Mon-YY (e.g. "14 Feb 2026", "13 Dec'25", "13-Dec-2025")
  if (year === undefined) {
    m = raw.match(/^(\d{1,2})[\s-]+([A-Za-z]+)[,'\u2019\-\s]+(\d{2,4})/);
    if (m && MONTHS[m[2].toLowerCase()] !== undefined) {
      day = Number(m[1]);
      month = MONTHS[m[2].toLowerCase()];
      year = Number(m[3]);
      if (year < 100) year += 2000;
    }
  }

  // 4. Mon DD, YYYY (e.g. "Feb 14, 2026" from PhonePe PDF)
  if (year === undefined) {
    m = raw.match(/^([A-Za-z]+)\s+(\d{1,2})[,'\u2019\s]+(\d{2,4})/);
    if (m && MONTHS[m[1].toLowerCase()] !== undefined) {
      month = MONTHS[m[1].toLowerCase()];
      day = Number(m[2]);
      year = Number(m[3]);
      if (year < 100) year += 2000;
    }
  }

  // 5. DD Mon without year (e.g. "12 Dec" in Paytm Passbook statements)
  if (year === undefined) {
    m = raw.match(/^(\d{1,2})\s+([A-Za-z]{3,9})(?:\b|$)/);
    if (m && MONTHS[m[2].toLowerCase()] !== undefined) {
      day = Number(m[1]);
      month = MONTHS[m[2].toLowerCase()];
      if (period) {
        const endYear = period.end.getFullYear();
        const startYear = period.start.getFullYear();
        const candEnd = new Date(endYear, month, day, 12, 0, 0, 0);
        const candStart = new Date(startYear, month, day, 12, 0, 0, 0);
        if (candEnd >= period.start && candEnd <= period.end) {
          year = endYear;
        } else if (candStart >= period.start && candStart <= period.end) {
          year = startYear;
        } else {
          year = endYear;
        }
      } else {
        year = 2026;
      }
    }
  }

  if (year === undefined || month === undefined || day === undefined) {
    return null;
  }
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;

  // Parse optional time (from timeStr or embedded in dateStr)
  let hour: number | undefined;
  let minute: number | undefined;
  const timeSource = timeStr?.trim() || raw;
  const tm = timeSource.match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?/i);
  if (tm) {
    hour = Number(tm[1]);
    minute = Number(tm[2]);
    const ampm = tm[3]?.toUpperCase();
    if (ampm === 'PM' && hour < 12) hour += 12;
    if (ampm === 'AM' && hour === 12) hour = 0;
    if (hour > 23 || minute > 59) {
      hour = undefined;
      minute = undefined;
    }
  }

  const date = new Date(year, month, day, hour ?? 12, minute ?? 0, 0, 0);
  if (Number.isNaN(date.getTime())) return null;

  const yyyy = String(year).padStart(4, '0');
  const mm = String(month + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  const dateISO = `${yyyy}-${mm}-${dd}`;

  const time =
    hour !== undefined && minute !== undefined
      ? `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
      : undefined;

  return { date, dateISO, time, hour };
}
