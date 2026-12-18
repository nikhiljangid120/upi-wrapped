'use client';

import React from 'react';
import { Award, Headphones, Home, Moon, Plane, UtensilsCrossed } from 'lucide-react';
import type { WrappedAnalytics } from '@/lib/analytics';
import { formatINR } from '@/lib/analytics';
import type { RoastDeck } from '@/lib/roastCopy';
import {
  CREATOR_HANDLE,
  PROVENANCE_PERSONA_LABEL,
  PROVENANCE_STAMP,
  SITE_LABEL,
  type Provenance,
} from '@/lib/site';

export interface CardProps {
  a: WrappedAnalytics;
  deck: RoastDeck;
  hide: boolean;
  /** Formats a rupee amount, masked when Share-Safe Mode is on */
  m: (amount: number) => string;
  /** Display name for a merchant / payee, masked when Hide Names is on */
  name: (merchant: string, idx?: number) => string;
  personaTitle: string;
  compact: boolean;
  provenance: Provenance;
  cleanName: string;
}

export interface CardTheme {
  bg: string;
  fg: string;
  light: boolean;
}

export const CARD_DEFS = [
  { key: 'receipt', label: 'Receipt', slug: 'receipt' },
  { key: 'instead', label: 'Could Have Bought', slug: 'could-have-bought' },
  { key: 'night', label: '2 AM Bad Decisions', slug: '2am-bad-decisions' },
  { key: 'edges', label: '1st vs 27th', slug: '1st-vs-27th' },
  { key: 'angel', label: 'Angel Investor', slug: 'angel-investor' },
  { key: 'verdict', label: 'Persona', slug: 'persona' },
] as const;

const BARCODE_WIDTHS = [
  2, 1, 3, 1, 2, 1, 1, 3, 2, 1, 2, 3, 1, 1, 2, 1, 3, 2, 1, 2, 1, 3, 1, 2, 1, 1, 2, 3, 1, 2,
  1, 3, 1, 1, 2,
];

export function getPersonaTheme(title: string): {
  bg: string;
  fg: string;
  muted: string;
} {
  const lower = title.toLowerCase();
  if (lower.includes('midnight') || lower.includes('tenant')) {
    return { bg: '#FF4D6D', fg: '#0A0A0C', muted: 'rgba(10,10,12,0.74)' };
  }
  if (lower.includes('chai')) {
    return { bg: '#F4A261', fg: '#18110B', muted: 'rgba(24,17,11,0.74)' };
  }
  if (lower.includes('machine gun') || lower.includes('sniper') || lower.includes('uber')) {
    return { bg: '#38BDF8', fg: '#081024', muted: 'rgba(8,16,36,0.74)' };
  }
  if (lower.includes('cart') || lower.includes('atm')) {
    return { bg: '#C4B5FD', fg: '#160B2E', muted: 'rgba(22,11,46,0.74)' };
  }
  return { bg: '#C8FF00', fg: '#0A0A0C', muted: 'rgba(10,10,12,0.74)' };
}

export function getCardTheme(idx: number, personaTitle: string): CardTheme {
  switch (idx) {
    case 0:
      return { bg: '#FAF8F2', fg: '#18181B', light: true };
    case 1:
      return { bg: '#F6F3EB', fg: '#111111', light: true };
    case 2:
      return { bg: '#0B163F', fg: '#FFFFFF', light: false };
    case 3:
      return { bg: '#0A0A0C', fg: '#F5F5F7', light: false };
    case 4:
      return { bg: '#18110B', fg: '#FAF6F0', light: false };
    default: {
      const t = getPersonaTheme(personaTitle);
      return { bg: t.bg, fg: t.fg, light: true };
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Shared bits                                                                */
/* -------------------------------------------------------------------------- */

function Stamp({
  provenance,
  color,
  className = '',
  size = 'md',
}: {
  provenance: Provenance;
  color?: string;
  className?: string;
  size?: 'sm' | 'md';
}) {
  const ink =
    color ??
    (provenance === 'verified'
      ? '#0F7B3F'
      : provenance === 'self-reported'
      ? '#D62839'
      : '#1D4ED8');
  return (
    <div
      className={`pointer-events-none inline-flex flex-col items-center rounded-[4px] border-2 px-2 py-1 font-bold uppercase leading-none ${className}`}
      style={{
        color: ink,
        borderColor: ink,
        boxShadow: `inset 0 0 0 2px transparent, inset 0 0 0 3px ${ink}55`,
        opacity: 0.9,
      }}
    >
      <span className={size === 'sm' ? 'text-[9px] tracking-[0.18em]' : 'text-[11px] tracking-[0.2em]'}>
        {PROVENANCE_STAMP[provenance]}
      </span>
      <span className="mt-0.5 text-[7px] tracking-[0.24em] opacity-80">
        {provenance === 'verified'
          ? '0 BYTES UPLOADED'
          : provenance === 'self-reported'
          ? 'NO STATEMENT USED'
          : 'DEMO STATEMENT'}
      </span>
    </div>
  );
}

function RoastLine({
  text,
  className = '',
  style,
}: {
  text: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <p className={`font-medium leading-snug ${className}`} style={style}>
      &ldquo;{text}&rdquo;
    </p>
  );
}

function shareOf(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

/* -------------------------------------------------------------------------- */
/* 1. Thermal Receipt Hero                                                    */
/* -------------------------------------------------------------------------- */

export function ReceiptCard({ a, deck, hide, m, name, personaTitle, compact, provenance, cleanName }: CardProps) {
  const top = a.topMerchants[0];
  const row = compact ? 'text-[10.5px]' : 'text-[12px]';
  const rows: [string, string][] = [
    ['TAP RATE', `${a.tapsPerDay}/DAY (${a.debitCount}x)`],
    [
      '#1 WEAKNESS',
      top
        ? `${name(top.merchant, 0).toUpperCase()}${hide ? ` (${shareOf(top.total, a.totalSpent)}%)` : ''}`
        : 'N/A',
    ],
    [
      'CHAI INDEX (≤₹50)',
      hide ? `${a.chaiIndex.count}x` : `${a.chaiIndex.count}x • ${m(a.chaiIndex.total)}`,
    ],
    [
      'BROKE-EST MONTH',
      a.brokeestMonth
        ? hide
          ? a.brokeestMonth.label.toUpperCase()
          : `${a.brokeestMonth.label.toUpperCase()} (${m(a.brokeestMonth.total)})`
        : 'N/A',
    ],
  ];

  return (
    <div className={`font-mono-num relative flex flex-col text-[#18181B] ${compact ? 'space-y-2' : 'space-y-3.5'}`}>
      <div className="border-b border-dashed border-[#18181B]/30 pb-2 text-center">
        <p className={`font-bold tracking-[0.22em] ${compact ? 'text-xs' : 'text-sm'}`}>UPI WRAPPED 2026</p>
        <p className="mt-0.5 text-[10px] text-[#18181B]/65">OFFICIAL FINANCIAL RECEIPT</p>
        {cleanName && (
          <p className="mt-1 text-[10px] font-bold tracking-wider">ISSUED TO: {cleanName}</p>
        )}
      </div>

      <div className="border-b border-dashed border-[#18181B]/30 pb-2.5">
        <p className="text-[10px] tracking-[0.18em] text-[#18181B]/65">TOTAL SPENT</p>
        <div className="mt-1 flex items-end justify-between gap-2">
          <p className={`font-bold leading-none tracking-tight ${compact ? 'text-[28px]' : 'text-[36px]'}`}>
            {m(a.totalSpent)}
          </p>
          {hide && (
            <span className="mb-1 rounded-sm bg-[#18181B] px-1.5 py-0.5 text-[9px] font-bold tracking-[0.18em] text-[#FAF8F2]">
              REDACTED
            </span>
          )}
        </div>
      </div>

      <div className={`space-y-1.5 border-b border-dashed border-[#18181B]/30 pb-2.5 ${row}`}>
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-2">
            <span className="shrink-0 text-[#18181B]/70">{k}</span>
            <span className="truncate text-right font-bold">{v}</span>
          </div>
        ))}
      </div>

      <div className="space-y-1 text-center">
        <p className="text-[10px] text-[#18181B]/65">{PROVENANCE_PERSONA_LABEL[provenance]}</p>
        <p className={`font-bold uppercase tracking-wide ${compact ? 'text-xs' : 'text-[15px]'}`}>
          {personaTitle}
        </p>
        <RoastLine
          text={deck.receipt}
          className={`mx-auto max-w-[290px] text-[#18181B]/75 ${compact ? 'text-[10px]' : 'text-[11.5px]'}`}
        />
      </div>

      <div className="flex items-end justify-between pt-1">
        <div className="flex flex-col items-start">
          <div className={`flex items-stretch gap-[2px] ${compact ? 'h-6' : 'h-9'}`}>
            {BARCODE_WIDTHS.map((w, idx) => (
              <div key={idx} className="bg-[#18181B]" style={{ width: `${w}px` }} />
            ))}
          </div>
          <span className="mt-1 text-[9px] tracking-[0.22em] text-[#18181B]/70">
            {SITE_LABEL} · {CREATOR_HANDLE}
          </span>
        </div>
        <Stamp provenance={provenance} className="-rotate-[9deg]" size={compact ? 'sm' : 'md'} />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. What You Could Have Bought Instead                                      */
/* -------------------------------------------------------------------------- */

const BENCH_ICONS = {
  goa: Plane,
  airpods: Headphones,
  pg: Home,
  biryani: UtensilsCrossed,
} as const;

function formatCount(n: number): string {
  if (n >= 1000) return Math.round(n).toLocaleString('en-IN');
  return String(n);
}

export function InsteadCard({ a, deck, hide, m, compact }: CardProps) {
  const c = a.couldHaveBought;
  if (!c) {
    return (
      <div className="space-y-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E63946]">
          What you could have bought instead
        </p>
        <h2 className="text-3xl font-bold leading-tight tracking-tight">Nothing to convert.</h2>
        <RoastLine text={deck.instead} className="text-sm text-[#111111]/70" />
      </div>
    );
  }
  return (
    <div className={compact ? 'space-y-3' : 'space-y-5'}>
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E63946]">
          What you could have bought instead
        </p>
        <h2
          className={`font-mono-num mt-2 font-bold leading-none tracking-tight text-[#111111] ${
            compact ? 'text-[34px]' : 'text-[44px]'
          }`}
        >
          {hide ? `${c.percentage}%` : m(c.total)}
        </h2>
        <p className={`mt-1.5 font-medium text-[#111111]/70 ${compact ? 'text-xs' : 'text-sm'}`}>
          {hide ? 'of your spend went to ' : 'spent on '}
          <span className="font-bold text-[#111111]">{c.categoryLabel}</span>. That equals:
        </p>
      </div>

      <div className={`grid grid-cols-2 ${compact ? 'gap-1.5' : 'gap-2'}`}>
        {c.benchmarks.map((b) => {
          const Icon = BENCH_ICONS[b.key];
          return (
            <div
              key={b.key}
              className={`rounded-xl border border-[#111111]/12 bg-white/70 ${compact ? 'px-2.5 py-2' : 'px-3 py-3'}`}
            >
              <Icon className={`${compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} text-[#E63946]`} />
              <p
                className={`font-mono-num mt-1 font-bold leading-none tracking-tight text-[#111111] ${
                  compact ? 'text-xl' : 'text-[28px]'
                }`}
              >
                {formatCount(b.count)}
              </p>
              <p className={`mt-1 leading-tight text-[#111111]/65 ${compact ? 'text-[9.5px]' : 'text-[10.5px]'}`}>
                {b.label}
              </p>
            </div>
          );
        })}
      </div>

      <RoastLine
        text={deck.instead}
        className={`text-[#111111]/80 ${compact ? 'text-[11.5px]' : 'text-[13px]'}`}
      />
      {!compact && (
        <p className="text-[9px] uppercase tracking-[0.16em] text-[#111111]/45">
          Benchmarks: flight ₹9K · AirPods ₹12.9K · PG ₹12K/mo · biryani ₹280
        </p>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. 2 AM Bad Decisions                                                      */
/* -------------------------------------------------------------------------- */

export function NightCard({ a, deck, hide, m, name, compact }: CardProps) {
  const nt = a.latestNight;
  const label = (
    <div className="flex items-center gap-2">
      <Moon className="h-3.5 w-3.5 text-[#FF4D6D]" />
      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#FF4D6D]">
        2 AM Bad Decisions
      </p>
    </div>
  );

  if (!nt) {
    return (
      <div className={compact ? 'space-y-3' : 'space-y-6'}>
        {label}
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-white/55">No timestamps in statement</p>
          <h2 className={`mt-2 font-bold leading-tight tracking-tight ${compact ? 'text-2xl' : 'text-3xl'}`}>
            Biggest damage day
          </h2>
          {a.biggestDay && (
            <p className="font-mono-num mt-2 text-xl font-semibold text-[#FF4D6D]">
              {a.biggestDay.label}
              {!hide && ` · ${m(a.biggestDay.total)}`}
            </p>
          )}
          {a.biggestDay && (
            <p className="mt-1 text-sm text-white/65">{a.biggestDay.count} payments in one day.</p>
          )}
        </div>
        <RoastLine text={deck.night} className={`text-white/85 ${compact ? 'text-xs' : 'text-sm'}`} />
      </div>
    );
  }

  return (
    <div className={compact ? 'space-y-3' : 'space-y-6'}>
      {label}
      <div>
        <p className="text-[10px] uppercase tracking-[0.2em] text-white/55">
          {nt.kind === 'late' ? 'Latest-night tap of the year' : 'Your latest tap of the year'}
        </p>
        <h2
          className={`font-mono-num mt-2 font-bold leading-none tracking-tighter text-white ${
            compact ? 'text-[48px]' : 'text-[64px]'
          }`}
        >
          {nt.timeLabel.replace(/ (AM|PM)$/, '')}
          <span className={`ml-1.5 text-[#FF4D6D] ${compact ? 'text-xl' : 'text-2xl'}`}>
            {nt.timeLabel.slice(-2)}
          </span>
        </h2>
        <p className={`mt-2 text-white/75 ${compact ? 'text-xs' : 'text-sm'}`}>
          {nt.dateLabel} ·{' '}
          <span className="font-semibold text-white">{name(nt.merchant)}</span>
          {!hide && (
            <>
              {' '}
              · <span className="font-mono-num font-semibold text-[#FF4D6D]">{m(nt.amount)}</span>
            </>
          )}
        </p>
      </div>

      {a.lateNight.available && (
        <div className="grid grid-cols-2 gap-3 border-t border-white/15 pt-3">
          <div>
            <p className="text-[9.5px] uppercase tracking-[0.18em] text-white/55">Taps 11 PM to 4 AM</p>
            <p className="font-mono-num mt-0.5 text-2xl font-bold">{a.lateNight.count}</p>
          </div>
          <div className="min-w-0">
            <p className="text-[9.5px] uppercase tracking-[0.18em] text-white/55">
              {hide ? 'Share of spend' : 'Late-night total'}
            </p>
            <p className="font-mono-num mt-0.5 truncate text-2xl font-bold text-[#FF4D6D]">
              {hide ? `${shareOf(a.lateNight.total, a.totalSpent)}%` : m(a.lateNight.total)}
            </p>
          </div>
        </div>
      )}

      <RoastLine text={deck.night} className={`text-white/90 ${compact ? 'text-xs' : 'text-[15px]'}`} />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. 1st of the Month vs 27th of the Month                                   */
/* -------------------------------------------------------------------------- */

export function EdgesCard({ a, deck, hide, m, compact }: CardProps) {
  const e = a.monthEdges;
  const max = Math.max(1, e.startAvgPerDay, e.endAvgPerDay);
  const dayMax = Math.max(1, ...e.byDayOfMonth);
  const frontLoaded = e.startAvgPerDay >= e.endAvgPerDay;
  const bars = [
    { label: 'DAYS 1 TO 5', sub: 'Salary week', value: e.startAvgPerDay, color: '#C8FF00' },
    { label: 'DAYS 25 TO 31', sub: 'Month-end', value: e.endAvgPerDay, color: '#FF4D6D' },
  ];
  return (
    <div className={compact ? 'space-y-3' : 'space-y-6'}>
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C8FF00]">
          1st of the month vs 27th
        </p>
        <h2
          className={`font-mono-num mt-2 font-bold leading-none tracking-tight text-white ${
            compact ? 'text-[44px]' : 'text-[60px]'
          }`}
        >
          {frontLoaded ? e.ratio : Number((1 / Math.max(0.01, e.ratio)).toFixed(1))}x
        </h2>
        <p className={`mt-1.5 text-[#8E929B] ${compact ? 'text-xs' : 'text-sm'}`}>
          {frontLoaded
            ? 'more spend per day in salary week than at month-end.'
            : 'more spend per day at month-end than in salary week.'}
        </p>
      </div>

      <div className={compact ? 'space-y-2' : 'space-y-3'}>
        {bars.map((b) => (
          <div key={b.label}>
            <div className="flex items-baseline justify-between text-[10px] font-semibold tracking-[0.16em]">
              <span className="text-white/80">
                {b.label} <span className="font-normal text-white/45">· {b.sub}</span>
              </span>
              <span className="font-mono-num text-white">
                {hide ? `${shareOf(b.value, max)}%` : `${m(b.value)}/day`}
              </span>
            </div>
            <div className={`mt-1 w-full overflow-hidden rounded-md bg-white/10 ${compact ? 'h-4' : 'h-6'}`}>
              <div
                className="h-full rounded-md"
                style={{ width: `${Math.max(4, (b.value / max) * 100)}%`, backgroundColor: b.color }}
              />
            </div>
          </div>
        ))}
      </div>

      <div>
        <div className={`flex items-end gap-[2px] ${compact ? 'h-12' : 'h-20'}`}>
          {e.byDayOfMonth.map((v, i) => {
            const day = i + 1;
            const color = day <= 5 ? '#C8FF00' : day >= 25 ? '#FF4D6D' : 'rgba(255,255,255,0.22)';
            return (
              <div
                key={day}
                className="flex-1 rounded-t-[1px]"
                style={{ height: `${Math.max(3, (v / dayMax) * 100)}%`, backgroundColor: color }}
              />
            );
          })}
        </div>
        <div className="mt-1 flex justify-between text-[9px] tracking-[0.14em] text-white/45">
          <span>1ST</span>
          <span>15TH</span>
          <span>31ST</span>
        </div>
      </div>

      <RoastLine text={deck.edges} className={`text-white/90 ${compact ? 'text-xs' : 'text-[15px]'}`} />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. The Angel Investor Award                                                */
/* -------------------------------------------------------------------------- */

export function AngelCard({ a, deck, hide, m, name, compact }: CardProps) {
  const f = a.mostFrequentMerchant;
  const list = a.frequentMerchants.slice(0, compact ? 3 : 4);
  return (
    <div className={compact ? 'space-y-3' : 'space-y-6'}>
      <div className="flex items-center gap-2">
        <Award className="h-3.5 w-3.5 text-[#F4A261]" />
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F4A261]">
          The Angel Investor Award
        </p>
      </div>

      {f ? (
        <div>
          <p
            className={`font-mono-num font-bold leading-none tracking-tight text-[#F4A261] ${
              compact ? 'text-[44px]' : 'text-[60px]'
            }`}
          >
            {f.count}
            <span className={`ml-2 font-sans text-[#FAF6F0] ${compact ? 'text-lg' : 'text-2xl'}`}>taps</span>
          </p>
          <p className={`mt-2 text-[#FAF6F0]/70 ${compact ? 'text-xs' : 'text-sm'}`}>to</p>
          <h2
            className={`break-words font-bold leading-tight tracking-tight text-[#FAF6F0] ${
              compact ? 'text-2xl' : 'text-[34px]'
            }`}
          >
            {name(f.merchant, 0)}
          </h2>
          {!hide && (
            <p className="font-mono-num mt-1 text-sm text-[#FAF6F0]/70">
              {m(f.total)} total · avg {formatINR(f.total / f.count)}
            </p>
          )}
        </div>
      ) : (
        <h2 className="text-3xl font-bold">No repeat payee</h2>
      )}

      {list.length > 1 && (
        <div className="divide-y divide-[#FAF6F0]/12 border-t border-[#FAF6F0]/15 text-xs">
          {list.map((mer, idx) => (
            <div key={mer.merchant} className={`flex items-center justify-between ${compact ? 'py-1' : 'py-1.5'}`}>
              <span className="truncate pr-3 text-[#FAF6F0]">
                <span className="font-mono-num mr-2 text-[#FAF6F0]/45">0{idx + 1}</span>
                {name(mer.merchant, idx)}
              </span>
              <span className="font-mono-num shrink-0 font-semibold text-[#F4A261]">
                {mer.count} taps{!hide && ` · ${m(mer.total)}`}
              </span>
            </div>
          ))}
        </div>
      )}

      <RoastLine text={deck.angel} className={`text-[#FAF6F0]/90 ${compact ? 'text-xs' : 'text-[15px]'}`} />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 6. 2026 Verified Persona                                                   */
/* -------------------------------------------------------------------------- */

export function PersonaCard({ a, deck, hide, m, personaTitle, compact, provenance }: CardProps) {
  const theme = getPersonaTheme(personaTitle);
  const top = a.topMerchants[0];
  return (
    <div className={compact ? 'space-y-3' : 'space-y-6'}>
      <p className="text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: theme.muted }}>
        2026 {PROVENANCE_PERSONA_LABEL[provenance]}
      </p>
      <span
        className="inline-block rounded-full border-2 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em]"
        style={{ borderColor: theme.fg }}
      >
        {a.persona.badge}
      </span>

      <h2
        className={`font-extrabold uppercase leading-[0.98] tracking-tight ${
          compact ? 'text-[30px]' : 'text-[44px]'
        }`}
      >
        {personaTitle}
      </h2>

      <div className="grid grid-cols-2 gap-3 border-y-2 py-3" style={{ borderColor: theme.fg }}>
        <div>
          <p className="text-[9.5px] font-bold uppercase tracking-[0.18em]" style={{ color: theme.muted }}>
            {hide ? 'Taps' : 'Spent'}
          </p>
          <p className={`font-mono-num font-bold leading-tight ${compact ? 'text-lg' : 'text-2xl'}`}>
            {hide ? a.debitCount : m(a.totalSpent)}
          </p>
        </div>
        <div>
          <p className="text-[9.5px] font-bold uppercase tracking-[0.18em]" style={{ color: theme.muted }}>
            {top ? `To #1 merchant` : 'Taps / day'}
          </p>
          <p className={`font-mono-num font-bold leading-tight ${compact ? 'text-lg' : 'text-2xl'}`}>
            {top ? `${shareOf(top.total, a.totalSpent)}%` : a.tapsPerDay}
          </p>
        </div>
      </div>

      <RoastLine
        text={deck.verdict}
        className={`font-semibold ${compact ? 'text-sm' : 'text-lg'}`}
        style={{ color: theme.fg }}
      />

      <Stamp provenance={provenance} color={theme.fg} className="-rotate-6" size="sm" />
    </div>
  );
}

export const CARD_COMPONENTS = [
  ReceiptCard,
  InsteadCard,
  NightCard,
  EdgesCard,
  AngelCard,
  PersonaCard,
] as const;
