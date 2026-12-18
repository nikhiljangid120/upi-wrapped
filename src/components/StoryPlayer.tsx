'use client';

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { toBlob, toPng } from 'html-to-image';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  RotateCcw,
  User,
  UserX,
} from 'lucide-react';
import type { FilterMode, WrappedAnalytics } from '@/lib/analytics';
import {
  exportTransactionsCsv,
  formatMaskedINR,
  maskRecipientName,
} from '@/lib/analytics';
import { buildRoastDeck, ROAST_MODES, type RoastMode } from '@/lib/roastCopy';
import {
  CREATOR_HANDLE,
  CREATOR_URL,
  SITE_LABEL,
  SITE_URL,
  type Provenance,
} from '@/lib/site';
import {
  CARD_COMPONENTS,
  CARD_DEFS,
  getCardTheme,
  type CardProps,
} from '@/components/WrappedCards';

interface StoryPlayerProps {
  analytics: WrappedAnalytics;
  fileName: string;
  provenance: Provenance;
  filterMode: FilterMode;
  totalRawCount: number;
  onFilterModeChange: (mode: FilterMode) => void;
  onReset: () => void;
}

type Aspect = '9:16' | '4:5';

const CARD_W = 360;
const CARD_H: Record<Aspect, number> = { '9:16': 640, '4:5': 450 };
const LAST = CARD_DEFS.length - 1;

function computeCardScale(height: number): number {
  if (typeof window === 'undefined') return 1;
  const availH = Math.max(320, window.innerHeight - 250);
  const availW = Math.max(260, window.innerWidth - 32);
  return Number(Math.min(1, availH / height, availW / CARD_W).toFixed(3));
}

function XLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

/**
 * Serrated thermal-paper edge drawn as SVG. The CSS-gradient version
 * (.receipt-edge-*) renders inconsistently through html-to-image, so the
 * exported PNG uses real geometry instead.
 */
function ReceiptEdge({ side }: { side: 'top' | 'bottom' }) {
  const teeth = Math.ceil(CARD_W / 12);
  let d = '';
  for (let i = 0; i < teeth; i++) {
    const x = i * 12;
    d +=
      side === 'top'
        ? `M${x} 0 L${x + 6} 8 L${x + 12} 0 Z `
        : `M${x} 8 L${x + 6} 0 L${x + 12} 8 Z `;
  }
  return (
    <svg
      width={CARD_W}
      height={8}
      viewBox={`0 0 ${CARD_W} 8`}
      className="block shrink-0"
      aria-hidden="true"
    >
      <path d={d} fill="#0A0A0C" />
    </svg>
  );
}

/** Tweet length as X counts it: every URL is 23 chars. */
function tweetLength(text: string): number {
  return text.replace(/https?:\/\/\S+/g, 'x'.repeat(23)).length;
}

export function StoryPlayer({
  analytics,
  fileName,
  provenance,
  filterMode,
  totalRawCount,
  onFilterModeChange,
  onReset,
}: StoryPlayerProps) {
  const [slide, setSlide] = useState(0);
  const [hideAmounts, setHideAmounts] = useState(false);
  const [hideNames, setHideNames] = useState(false);
  const [roastMode, setRoastMode] = useState<RoastMode>('normal');
  const [aspect, setAspect] = useState<Aspect>('9:16');
  const [userName, setUserName] = useState('');
  const [exporting, setExporting] = useState(false);
  const [copying, setCopying] = useState(false);
  const [copiedToast, setCopiedToast] = useState(false);
  const cardH = CARD_H[aspect];
  const [cardScale, setCardScale] = useState<number>(() => computeCardScale(640));
  const cardRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const update = () => setCardScale(computeCardScale(cardH));
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [cardH]);

  const maskINR = useCallback(
    (amt: number) => formatMaskedINR(amt, hideAmounts),
    [hideAmounts]
  );
  const maskName = useCallback(
    (name: string, idx?: number) => maskRecipientName(name, hideNames, idx),
    [hideNames]
  );
  const cleanName = userName.trim().toUpperCase();

  // Persona titles can embed a payee name ("Midnight Rohan Sponsor"), so mask those too.
  const personaTitle = useMemo(() => {
    let title = analytics.persona.title;
    if (!hideNames) return title;
    const names = new Set<string>([
      ...analytics.topMerchants.map((mm) => mm.merchant),
      ...analytics.frequentMerchants.map((mm) => mm.merchant),
      ...(analytics.lateNight.topMerchant ? [analytics.lateNight.topMerchant] : []),
    ]);
    for (const n of names) {
      const masked = maskRecipientName(n, true);
      if (masked !== n && title.includes(n)) title = title.split(n).join('Someone');
    }
    return title;
  }, [analytics, hideNames]);

  const deck = useMemo(
    () => buildRoastDeck(analytics, roastMode, { hide: hideAmounts, displayName: maskName }),
    [analytics, roastMode, hideAmounts, maskName]
  );

  const goPrev = useCallback(() => setSlide((s) => Math.max(0, s - 1)), []);
  const goNext = useCallback(() => setSlide((s) => Math.min(LAST, s + 1)), []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowRight' || (e.key === ' ' && tag !== 'BUTTON')) {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'Escape') {
        onReset();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goNext, goPrev, onReset]);

  const renderOptions = () => ({
    width: CARD_W,
    height: cardH,
    pixelRatio: 3,
    cacheBust: true,
    style: { transform: 'none', margin: '0' },
  });

  const exportName = () =>
    `upi-wrapped-2026-${slide + 1}-${CARD_DEFS[slide].slug}-${aspect.replace(':', 'x')}${
      hideAmounts ? '-share-safe' : ''
    }.png`;

  const handleExportPng = async () => {
    if (!cardRef.current || exporting) return;
    setExporting(true);
    try {
      const dataUrl = await toPng(cardRef.current, renderOptions());
      const link = document.createElement('a');
      link.download = exportName();
      link.href = dataUrl;
      link.click();
    } finally {
      setExporting(false);
    }
  };

  const handleCopyPng = async () => {
    if (!cardRef.current || copying) return;
    setCopying(true);
    try {
      const blob = await toBlob(cardRef.current, renderOptions());
      if (
        blob &&
        typeof navigator !== 'undefined' &&
        navigator.clipboard?.write &&
        typeof ClipboardItem !== 'undefined'
      ) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setCopiedToast(true);
        setTimeout(() => setCopiedToast(false), 2200);
        return;
      }
      await handleExportPng();
    } catch {
      await handleExportPng();
    } finally {
      setCopying(false);
    }
  };

  const handleShareOnX = () => {
    const line = deck[CARD_DEFS[slide].key];
    const head = `My UPI Wrapped 2026 persona: "${personaTitle}"`;
    const tail = `Roast yours 100% offline: ${SITE_URL}\nby ${CREATOR_HANDLE}`;
    const budget = 280 - tweetLength(`${head}\n\n""\n\n${tail}`) - 2;
    const quoted = line.length > budget ? `${line.slice(0, Math.max(0, budget - 1)).trimEnd()}…` : line;
    const text = `${head}\n\n"${quoted}"\n\n${tail}`;
    const url = `https://x.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleExportCsv = () => {
    const csv = exportTransactionsCsv(analytics.filteredTransactions);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `upi-wrapped-${filterMode}-cleaned.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const theme = getCardTheme(slide, personaTitle);
  const isReceipt = slide === 0;
  const compact = aspect === '4:5';
  const ActiveCard = CARD_COMPONENTS[slide];
  const cardProps: CardProps = {
    a: analytics,
    deck,
    hide: hideAmounts,
    m: maskINR,
    name: maskName,
    personaTitle,
    compact,
    provenance,
    cleanName,
  };

  const sourceLabel =
    provenance === 'sample'
      ? 'Sample 2026'
      : provenance === 'self-reported'
      ? 'Quick Roast (self-reported)'
      : fileName;

  const segBtn = (active: boolean) =>
    `rounded-md px-2.5 py-1 transition-colors ${
      active ? 'bg-[#C8FF00] font-semibold text-[#0A0A0C]' : 'text-[#8E929B] hover:text-white'
    }`;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col items-center gap-3 px-4 pb-4">
      {/* Sticky control bar: roast mode + share-safe toggle always within reach */}
      <div className="sticky top-0 z-40 -mx-4 w-[calc(100%+2rem)] border-b border-white/10 bg-[#0A0A0C]/90 px-4 py-2 backdrop-blur">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onReset}
              className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#121318] px-2.5 py-1.5 text-xs font-medium text-[#F5F5F7] transition-opacity hover:opacity-80"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              New
            </button>
            <span className="hidden max-w-[180px] truncate text-xs text-[#8E929B] md:inline">
              {sourceLabel} • {analytics.totalTransactions} txns
            </span>
          </div>

          <div
            role="radiogroup"
            aria-label="Roast mode"
            className="flex rounded-full border border-white/10 bg-[#121318] p-0.5 text-xs font-medium"
          >
            {ROAST_MODES.map((mode) => (
              <button
                key={mode.id}
                type="button"
                role="radio"
                aria-checked={roastMode === mode.id}
                onClick={() => setRoastMode(mode.id)}
                className={`rounded-full px-3 py-1.5 transition-colors ${
                  roastMode === mode.id
                    ? mode.id === 'savage'
                      ? 'bg-[#FF4D6D] font-semibold text-[#0A0A0C]'
                      : mode.id === 'parent'
                      ? 'bg-[#F4A261] font-semibold text-[#18110B]'
                      : 'bg-[#C8FF00] font-semibold text-[#0A0A0C]'
                    : 'text-[#8E929B] hover:text-white'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={hideAmounts}
            onClick={() => setHideAmounts((v) => !v)}
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              hideAmounts
                ? 'border-[#C8FF00]/60 bg-[#C8FF00]/15 text-[#C8FF00]'
                : 'border-white/15 bg-[#121318] text-[#F5F5F7] hover:border-white/30'
            }`}
          >
            {hideAmounts ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            <span>Hide ₹ Amounts</span>
            <span className="hidden opacity-70 sm:inline">(Share-Safe Mode)</span>
            <span
              className={`ml-1 inline-flex h-4 w-7 items-center rounded-full p-0.5 transition-colors ${
                hideAmounts ? 'bg-[#C8FF00]' : 'bg-white/20'
              }`}
            >
              <span
                className={`h-3 w-3 rounded-full bg-[#0A0A0C] transition-transform ${
                  hideAmounts ? 'translate-x-3' : ''
                }`}
              />
            </span>
          </button>
        </div>
      </div>

      {/* Secondary options */}
      <div className="flex w-full flex-wrap items-center justify-center gap-2">
        <div className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#121318] px-2.5 py-1">
          <User className="h-3.5 w-3.5 text-[#8E929B]" />
          <input
            type="text"
            value={userName}
            onChange={(e) => setUserName(e.target.value)}
            maxLength={18}
            placeholder="Your Name"
            aria-label="Your Name"
            className="w-24 bg-transparent text-xs font-medium text-white placeholder-[#8E929B]/70 outline-none"
          />
        </div>

        {provenance !== 'self-reported' && (
          <div className="flex rounded-lg border border-white/10 bg-[#121318] p-0.5 text-xs font-medium">
            <button type="button" onClick={() => onFilterModeChange('2026')} className={segBtn(filterMode === '2026')}>
              2026
            </button>
            <button type="button" onClick={() => onFilterModeChange('all')} className={segBtn(filterMode === 'all')}>
              All ({totalRawCount})
            </button>
          </div>
        )}

        <div
          className="flex rounded-lg border border-white/10 bg-[#121318] p-0.5 text-xs font-medium"
          aria-label="Export size"
        >
          {(['9:16', '4:5'] as Aspect[]).map((r) => (
            <button key={r} type="button" onClick={() => setAspect(r)} className={segBtn(aspect === r)}>
              {r === '9:16' ? '9:16 Story' : '4:5 Feed'}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setHideNames((v) => !v)}
          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-opacity ${
            hideNames
              ? 'border-[#F4A261]/50 bg-[#F4A261]/15 text-[#F4A261]'
              : 'border-white/10 bg-[#121318] text-[#F5F5F7] hover:opacity-80'
          }`}
        >
          <UserX className="h-3.5 w-3.5" />
          {hideNames ? 'Names Hidden' : 'Hide Names'}
        </button>
      </div>

      {/* Card stage */}
      <div className="relative flex w-full items-center justify-center gap-5">
        <button
          type="button"
          onClick={goPrev}
          disabled={slide === 0}
          aria-label="Previous card"
          className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#121318] text-white transition-opacity hover:opacity-80 disabled:opacity-20 sm:flex"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <div
          className="relative shrink-0"
          style={{
            width: `${Math.round(CARD_W * cardScale)}px`,
            height: `${Math.round(cardH * cardScale)}px`,
          }}
        >
          {/* Exportable card: 360 wide, exported at 3x (1080x1920 or 1080x1350) */}
          <div
            ref={cardRef}
            data-testid="wrapped-card"
            data-card={CARD_DEFS[slide].key}
            style={{
              backgroundColor: theme.bg,
              color: theme.fg,
              width: `${CARD_W}px`,
              height: `${cardH}px`,
              transform: `scale(${cardScale})`,
              transformOrigin: 'top left',
            }}
            className={`relative flex flex-col overflow-hidden select-none ${
              isReceipt ? '' : `rounded-2xl ${compact ? 'p-5' : 'p-6'}`
            }`}
          >
            {isReceipt && <ReceiptEdge side="top" />}

            <div
              className={`flex min-h-0 flex-1 flex-col justify-between ${
                isReceipt ? (compact ? 'px-5 py-2.5' : 'px-6 py-4') : ''
              }`}
            >
              {/* Progress + header */}
              <div className={`relative z-20 ${compact ? 'space-y-2' : 'space-y-3'}`}>
                <div className="grid grid-cols-6 gap-1.5">
                  {CARD_DEFS.map((def, i) => (
                    <button
                      key={def.key}
                      type="button"
                      onClick={() => setSlide(i)}
                      aria-label={`Card ${i + 1}: ${def.label}`}
                      className={`h-1 w-full overflow-hidden rounded-full ${
                        theme.light ? 'bg-black/15' : 'bg-white/20'
                      }`}
                    >
                      <div
                        className={`h-full ${
                          i <= slide ? (theme.light ? 'w-full bg-black/80' : 'w-full bg-[#C8FF00]') : 'w-0'
                        }`}
                      />
                    </button>
                  ))}
                </div>
                {!isReceipt && (
                  <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.18em] opacity-60">
                    <span>{cleanName ? `${cleanName}'S 2026 WRAPPED` : 'UPI WRAPPED 2026'}</span>
                    <span>
                      0{slide + 1} / 0{CARD_DEFS.length}
                    </span>
                  </div>
                )}
              </div>

              {/* Tap zones */}
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous"
                className="absolute inset-y-14 left-0 z-10 w-1/3 cursor-pointer bg-transparent"
              />
              <button
                type="button"
                onClick={goNext}
                aria-label="Next"
                className="absolute inset-y-14 right-0 z-10 w-2/3 cursor-pointer bg-transparent"
              />

              <div className="relative z-0 my-auto flex min-h-0 flex-col justify-center py-2">
                <ActiveCard {...cardProps} />
              </div>

              {!isReceipt && (
                <div className="relative z-20 flex items-center justify-between pt-2 text-[10px] font-medium tracking-wider opacity-55">
                  <span className="truncate pr-2">{SITE_LABEL}</span>
                  <span className="shrink-0">
                    {hideAmounts ? '₹ HIDDEN · ' : ''}
                    {CREATOR_HANDLE}
                  </span>
                </div>
              )}
            </div>

            {isReceipt && <ReceiptEdge side="bottom" />}
          </div>
        </div>

        <button
          type="button"
          onClick={goNext}
          disabled={slide === LAST}
          aria-label="Next card"
          className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#121318] text-white transition-opacity hover:opacity-80 disabled:opacity-20 sm:flex"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#8E929B]">
        {slide + 1}/{CARD_DEFS.length} · {CARD_DEFS[slide].label}
      </p>

      {/* Actions */}
      <div className="flex w-full max-w-[540px] flex-col gap-2">
        <div className="flex items-center justify-between gap-2 sm:hidden">
          <button
            type="button"
            onClick={goPrev}
            disabled={slide === 0}
            className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-white/10 bg-[#121318] py-2 text-xs font-medium text-white disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" /> Prev
          </button>
          <button
            type="button"
            onClick={goNext}
            disabled={slide === LAST}
            className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-white/10 bg-[#121318] py-2 text-xs font-medium text-white disabled:opacity-30"
          >
            Next <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className={`grid grid-cols-2 gap-2 ${provenance === 'self-reported' ? 'sm:grid-cols-3' : 'sm:grid-cols-4'}`}>
          <button
            type="button"
            onClick={handleExportPng}
            disabled={exporting}
            className="flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#C8FF00] px-3 py-2.5 text-xs font-bold text-[#0A0A0C] transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            <Download className="h-3.5 w-3.5 shrink-0" />
            {exporting ? 'Saving...' : 'Download PNG'}
          </button>

          <button
            type="button"
            onClick={handleCopyPng}
            disabled={copying}
            className="flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#C8FF00]/40 bg-[#C8FF00]/10 px-3 py-2.5 text-xs font-bold text-[#C8FF00] transition-opacity hover:opacity-85 disabled:opacity-60"
          >
            {copiedToast ? <Check className="h-3.5 w-3.5 shrink-0" /> : <Copy className="h-3.5 w-3.5 shrink-0" />}
            {copiedToast ? 'Copied! Paste in X' : copying ? 'Copying...' : 'Copy Card'}
          </button>

          <button
            type="button"
            onClick={handleShareOnX}
            className="flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 bg-white px-3 py-2.5 text-xs font-bold text-[#0A0A0C] transition-opacity hover:opacity-90"
          >
            <XLogo className="h-3.5 w-3.5 shrink-0" />
            Share on X
          </button>

          {provenance !== 'self-reported' && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 bg-[#121318] px-3 py-2.5 text-xs font-semibold text-[#8E929B] transition-opacity hover:text-white"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" />
              Cleaned CSV
            </button>
          )}
        </div>
        <p className="text-center text-[10.5px] text-[#8E929B]">
          {hideAmounts
            ? 'Share-Safe Mode is on: downloads, copies and X shares hide every ₹ amount.'
            : 'PNG is rendered in your browser. Turn on Hide ₹ Amounts before sharing if you prefer.'}
        </p>
      </div>

      {/* Creator footer (only on the results screen) */}
      <a
        href={CREATOR_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-[#8E929B] transition-colors hover:text-[#C8FF00]"
      >
        <XLogo className="h-3 w-3" />
        Built 100% offline by {CREATOR_HANDLE}. Follow for the next drop.
      </a>
    </div>
  );
}
