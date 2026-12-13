'use client';

import React, { useEffect, useLayoutEffect, useRef, useState, useCallback } from 'react';
import { toPng, toBlob } from 'html-to-image';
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
  Share2,
  User,
  UserX,
} from 'lucide-react';
import type { FilterMode, WrappedAnalytics } from '@/lib/analytics';
import {
  exportTransactionsCsv,
  formatINR,
  formatMaskedINR,
  maskRecipientName,
  maskRupeesInText,
} from '@/lib/analytics';

interface StoryPlayerProps {
  analytics: WrappedAnalytics;
  fileName: string;
  isSample: boolean;
  filterMode: FilterMode;
  totalRawCount: number;
  onFilterModeChange: (mode: FilterMode) => void;
  onReset: () => void;
}

function computeCardScale(): number {
  if (typeof window === 'undefined') return 1;
  const availH = Math.max(360, window.innerHeight - 190);
  const availW = Math.max(260, window.innerWidth - 32);
  return Number(Math.min(1, availH / 640, availW / 360).toFixed(3));
}

function getPersonaTheme(title: string): { bg: string; fg: string; muted: string; accent: string } {
  const lower = title.toLowerCase();
  if (lower.includes('midnight') || lower.includes('zomato') || lower.includes('tenant')) {
    return { bg: '#FF4D6D', fg: '#0A0A0C', muted: 'rgba(10,10,12,0.72)', accent: '#FFFFFF' };
  }
  if (lower.includes('chai')) {
    return { bg: '#F4A261', fg: '#18110B', muted: 'rgba(24,17,11,0.72)', accent: '#18110B' };
  }
  if (lower.includes('machine gun') || lower.includes('sniper')) {
    return { bg: '#38BDF8', fg: '#081024', muted: 'rgba(8,16,36,0.72)', accent: '#081024' };
  }
  return { bg: '#C8FF00', fg: '#0A0A0C', muted: 'rgba(10,10,12,0.72)', accent: '#0A0A0C' };
}

const CARD_LABELS = [
  'Total Spend',
  '#1 Weakness',
  'Chai Index',
  'Monthly Chaos',
  'Persona',
  'Receipt',
];

const BARCODE_WIDTHS = [2, 1, 3, 1, 2, 1, 1, 3, 2, 1, 2, 3, 1, 1, 2, 1, 3, 2, 1, 2, 1, 3, 1, 2, 1, 1, 2, 3, 1, 2];

export function StoryPlayer({
  analytics,
  fileName,
  isSample,
  filterMode,
  totalRawCount,
  onFilterModeChange,
  onReset,
}: StoryPlayerProps) {
  const [slide, setSlide] = useState(0);
  const [hideAmounts, setHideAmounts] = useState(false);
  const [hideNames, setHideNames] = useState(false);
  const [roastLang, setRoastLang] = useState<'hinglish' | 'en'>('hinglish');
  const [userName, setUserName] = useState('');
  const [exporting, setExporting] = useState(false);
  const [copying, setCopying] = useState(false);
  const [copiedToast, setCopiedToast] = useState(false);
  const [siteLabel, setSiteLabel] = useState<string>(
    process.env.NEXT_PUBLIC_SITE_LABEL || 'upiwrapped2026.vercel.app'
  );
  const [cardScale, setCardScale] = useState<number>(() => computeCardScale());
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (process.env.NEXT_PUBLIC_SITE_LABEL) return;
    if (typeof window !== 'undefined') {
      const host = window.location.host;
      if (host && !host.startsWith('localhost') && !host.startsWith('127.0.0.1')) {
        setSiteLabel(host);
      }
    }
  }, []);

  useLayoutEffect(() => {
    const update = () => setCardScale(computeCardScale());
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const maskINR = (amt: number) => formatMaskedINR(amt, hideAmounts);
  const maskName = (name: string, idx?: number) =>
    maskRecipientName(name, hideNames, idx);
  const cleanName = userName.trim().toUpperCase();
  const activeRoast =
    roastLang === 'hinglish'
      ? analytics.persona.hinglishRoast
      : analytics.persona.roast;

  const goPrev = useCallback(() => setSlide((s) => Math.max(0, s - 1)), []);
  const goNext = useCallback(() => setSlide((s) => Math.min(5, s + 1)), []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }
      if (e.key === 'ArrowRight' || e.key === ' ') {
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

  const handleExportPng = async () => {
    if (!cardRef.current || exporting) return;
    setExporting(true);
    try {
      const dataUrl = await toPng(cardRef.current, {
        width: 360,
        height: 640,
        pixelRatio: 3,
        cacheBust: true,
        style: {
          transform: 'none',
          margin: '0',
        },
      });
      const link = document.createElement('a');
      link.download = `upi-wrapped-2026-card-${slide + 1}.png`;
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
      const blob = await toBlob(cardRef.current, {
        width: 360,
        height: 640,
        pixelRatio: 3,
        cacheBust: true,
        style: {
          transform: 'none',
          margin: '0',
        },
      });

      if (
        blob &&
        typeof navigator !== 'undefined' &&
        navigator.clipboard?.write &&
        typeof ClipboardItem !== 'undefined'
      ) {
        await navigator.clipboard.write([
          new ClipboardItem({ 'image/png': blob }),
        ]);
        setCopiedToast(true);
        setTimeout(() => setCopiedToast(false), 2200);
        return;
      }

      // Graceful fallback to download if clipboard image write is unsupported
      await handleExportPng();
    } catch {
      await handleExportPng();
    } finally {
      setCopying(false);
    }
  };

  const handlePostOnX = () => {
    const spentStr = hideAmounts ? '₹••,•••' : formatINR(analytics.totalSpent);
    const statLine = hideAmounts
      ? `${analytics.debitCount} UPI taps & ${analytics.chaiIndex.count} chai payments`
      : `${spentStr} across ${analytics.debitCount} UPI taps`;
    const tweet = `My 2026 UPI Wrapped Persona: "${analytics.persona.title}"\n${statLine}.\n\nGenerated 100% offline in browser RAM at ${siteLabel}`;
    const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweet)}`;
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

  const topMerchant = analytics.topMerchants[0];
  const maxMonthTotal = Math.max(1, ...analytics.monthly.map((m) => m.total));
  const personaTheme = getPersonaTheme(analytics.persona.title);
  const heroSpentStr = maskINR(analytics.totalSpent);
  const heroSpentSize = heroSpentStr.length > 10 ? 'text-[34px]' : 'text-[42px]';

  // Card theme classes for outer container
  const cardBgStyle =
    slide === 0
      ? { backgroundColor: '#0A0A0C', color: '#F5F5F7' }
      : slide === 1
      ? { backgroundColor: '#F6F3EB', color: '#111111' }
      : slide === 2
      ? { backgroundColor: '#18110B', color: '#FAF6F0' }
      : slide === 3
      ? { backgroundColor: '#0B163F', color: '#FFFFFF' }
      : slide === 4
      ? { backgroundColor: personaTheme.bg, color: personaTheme.fg }
      : { backgroundColor: '#FAF8F2', color: '#18181B' };

  const isLightCard = slide === 1 || slide === 4 || slide === 5;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col items-center gap-3 px-4 py-3">
      {/* Minimalist Top Toolbar */}
      <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#121318] px-3 py-2">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onReset}
            className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0A0A0C] px-2.5 py-1.5 text-xs font-medium text-[#F5F5F7] transition-opacity hover:opacity-80"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            New File
          </button>
          <span className="hidden text-xs text-[#8E929B] sm:inline">
            {isSample ? 'Sample 2026' : fileName} • {analytics.totalTransactions} txns
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Optional Personalization Pill */}
          <div className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0A0A0C] px-2.5 py-1">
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

          {/* 2026 vs Full Statement Filter */}
          <div className="flex rounded-lg border border-white/10 bg-[#0A0A0C] p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={() => onFilterModeChange('2026')}
              className={`rounded-md px-2.5 py-1 transition-opacity ${
                filterMode === '2026'
                  ? 'bg-[#C8FF00] font-semibold text-[#0A0A0C]'
                  : 'text-[#8E929B] hover:text-white'
              }`}
            >
              2026
            </button>
            <button
              type="button"
              onClick={() => onFilterModeChange('all')}
              className={`rounded-md px-2.5 py-1 transition-opacity ${
                filterMode === 'all'
                  ? 'bg-[#C8FF00] font-semibold text-[#0A0A0C]'
                  : 'text-[#8E929B] hover:text-white'
              }`}
            >
              All ({totalRawCount})
            </button>
          </div>

          {/* EN | HINGLISH Roast Toggle */}
          <div className="flex rounded-lg border border-white/10 bg-[#0A0A0C] p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={() => setRoastLang('en')}
              className={`rounded-md px-2 py-1 transition-opacity ${
                roastLang === 'en'
                  ? 'bg-white font-semibold text-[#0A0A0C]'
                  : 'text-[#8E929B] hover:text-white'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setRoastLang('hinglish')}
              className={`rounded-md px-2 py-1 transition-opacity ${
                roastLang === 'hinglish'
                  ? 'bg-[#C8FF00] font-semibold text-[#0A0A0C]'
                  : 'text-[#8E929B] hover:text-white'
              }`}
            >
              HINGLISH
            </button>
          </div>

          {/* Privacy Blur Toggle */}
          <button
            type="button"
            onClick={() => setHideAmounts((v) => !v)}
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-opacity ${
              hideAmounts
                ? 'border-[#FF4D6D]/50 bg-[#FF4D6D]/15 text-[#FF4D6D]'
                : 'border-white/10 bg-[#0A0A0C] text-[#F5F5F7] hover:opacity-80'
            }`}
          >
            {hideAmounts ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {hideAmounts ? '₹ Hidden' : 'Hide Exact ₹'}
          </button>

          {/* Hide Names Toggle */}
          <button
            type="button"
            onClick={() => setHideNames((v) => !v)}
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-opacity ${
              hideNames
                ? 'border-[#F4A261]/50 bg-[#F4A261]/15 text-[#F4A261]'
                : 'border-white/10 bg-[#0A0A0C] text-[#F5F5F7] hover:opacity-80'
            }`}
          >
            <UserX className="h-3.5 w-3.5" />
            {hideNames ? 'Names Hidden' : 'Hide Names'}
          </button>
        </div>
      </div>

      {/* Main 9:16 Story Stage */}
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

        {/* Scaled Wrapper for Fixed 360x640 Canvas */}
        <div
          className="relative shrink-0"
          style={{
            width: `${Math.round(360 * cardScale)}px`,
            height: `${Math.round(640 * cardScale)}px`,
          }}
        >
          {/* Exportable 360x640 9:16 Card (exported at 3x = 1080x1920) */}
          <div
            ref={cardRef}
            style={{
              ...cardBgStyle,
              transform: `scale(${cardScale})`,
              transformOrigin: 'top left',
            }}
            className={`relative flex h-[640px] w-[360px] flex-col justify-between overflow-hidden select-none ${
              slide === 5 ? '' : 'rounded-2xl p-6'
            }`}
          >
            {/* Receipt Top Perforation for Slide 5 */}
            {slide === 5 && <div className="receipt-edge-top shrink-0" />}

            <div className={slide === 5 ? 'flex flex-1 flex-col justify-between px-6 py-4' : 'flex flex-1 flex-col justify-between'}>
              {/* Top Progress Bars + Editorial Header */}
              <div className="relative z-20 space-y-3">
                <div className="grid grid-cols-6 gap-1.5">
                  {CARD_LABELS.map((label, i) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setSlide(i)}
                      aria-label={`Slide ${i + 1}: ${label}`}
                      className={`h-1 w-full overflow-hidden rounded-full ${
                        isLightCard ? 'bg-black/15' : 'bg-white/20'
                      }`}
                    >
                      <div
                        className={`h-full transition-opacity duration-150 ${
                          i <= slide
                            ? isLightCard
                              ? 'w-full bg-black/80'
                              : 'w-full bg-[#C8FF00]'
                            : 'w-0'
                        }`}
                      />
                    </button>
                  ))}
                </div>

                <div
                  className={`flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.18em] ${
                    isLightCard ? 'opacity-60' : 'opacity-65'
                  }`}
                >
                  <span>
                    {slide === 0 && cleanName
                      ? `${cleanName}'S 2026 WRAPPED`
                      : 'UPI WRAPPED 2026'}
                  </span>
                  <span>0{slide + 1} / 06</span>
                </div>
              </div>

              {/* Left / Right Tap Zones */}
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

              {/* Instant Slide Content (zero blank-card flash) */}
              <div className="relative z-0 my-auto flex min-h-0 flex-col justify-center py-4">
                {/* CARD 1: Deep Matte Obsidian + Acid Lime */}
                {slide === 0 && (
                  <div className="flex flex-col justify-between space-y-10">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-[0.2em] text-[#8E929B]">
                        Total 2026 Spend
                      </p>
                      <h2
                        className={`font-mono-num mt-3 break-words font-bold leading-none tracking-tight text-[#C8FF00] ${heroSpentSize}`}
                      >
                        {heroSpentStr}
                      </h2>
                      <p className="mt-4 text-sm text-[#8E929B]">
                        Across{' '}
                        <span className="font-mono-num font-semibold text-white">
                          {analytics.debitCount}
                        </span>{' '}
                        payments ({analytics.tapsPerDay}/day).
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-4 border-t border-white/10 pt-5">
                      <div className="min-w-0">
                        <p className="text-[10px] uppercase tracking-[0.18em] text-[#8E929B]">
                          Received
                        </p>
                        <p className="font-mono-num mt-1 break-words text-lg font-semibold text-white">
                          {maskINR(analytics.totalReceived)}
                        </p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] uppercase tracking-[0.18em] text-[#8E929B]">
                          {analytics.isSurplus ? 'Net Surplus' : 'Net Burn'}
                        </p>
                        <p
                          className={`font-mono-num mt-1 break-words text-lg font-semibold ${
                            analytics.isSurplus ? 'text-[#C8FF00]' : 'text-[#FF4D6D]'
                          }`}
                        >
                          {analytics.isSurplus
                            ? `+${maskINR(analytics.netDelta)}`
                            : `-${maskINR(analytics.netDelta)}`}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* CARD 2: Warm Editorial Cream + Charcoal + Vermilion */}
                {slide === 1 && (
                  <div className="space-y-6">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E63946]">
                        Your #1 Weakness
                      </p>
                      <h2 className="mt-2 break-words text-3xl font-bold leading-tight tracking-tight text-[#111111]">
                        {topMerchant ? maskName(topMerchant.merchant, 0) : 'No Data'}
                      </h2>
                      {topMerchant && (
                        <p className="font-mono-num mt-1.5 text-2xl font-bold text-[#E63946]">
                          {maskINR(topMerchant.total)}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-[#111111]/60">
                        {analytics.lateNight.available
                          ? `${analytics.lateNight.count} late-night orders (11 PM – 4 AM) totaling ${maskINR(
                              analytics.lateNight.total
                            )}`
                          : analytics.biggestDay
                          ? `Biggest single day: ${analytics.biggestDay.label} (${maskINR(
                              analytics.biggestDay.total
                            )})`
                          : ''}
                      </p>
                    </div>

                    <div className="divide-y divide-[#111111]/12 border-t border-[#111111]/12">
                      {analytics.topMerchants.slice(0, 5).map((m, idx) => (
                        <div
                          key={m.merchant}
                          className="flex items-center justify-between py-2 text-xs"
                        >
                          <span className="truncate pr-3 font-medium text-[#111111]">
                            <span className="font-mono-num mr-2 text-[#111111]/45">
                              0{idx + 1}
                            </span>
                            {maskName(m.merchant, idx)}
                          </span>
                          <span className="font-mono-num shrink-0 font-semibold text-[#111111]">
                            {maskINR(m.total)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* CARD 3: Deep Espresso + Warm Chai Amber */}
                {slide === 2 && (
                  <div className="space-y-8">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F4A261]">
                        The Chai / Tapri Index
                      </p>
                      <div className="mt-3 flex items-baseline gap-2">
                        <span className="font-mono-num text-[56px] font-bold leading-none tracking-tight text-[#F4A261]">
                          {analytics.chaiIndex.count}x
                        </span>
                      </div>
                      <p className="mt-3 text-sm text-[#FAF6F0]/80">
                        Micro-payments ≤ ₹50 totaling{' '}
                        <span className="font-mono-num font-semibold text-[#FAF6F0]">
                          {maskINR(analytics.chaiIndex.total)}
                        </span>
                      </p>
                    </div>

                    <div className="space-y-3 border-t border-[#FAF6F0]/15 pt-5 text-xs">
                      {analytics.mostFrequentMerchant && (
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-[#FAF6F0]/60">Most Frequent</span>
                          <span className="truncate font-semibold text-[#FAF6F0]">
                            {maskName(analytics.mostFrequentMerchant.merchant)} ({analytics.mostFrequentMerchant.count}x)
                          </span>
                        </div>
                      )}
                      {analytics.biggestTransaction && (
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-[#FAF6F0]/60">Biggest Single Hit</span>
                          <span className="font-mono-num shrink-0 font-semibold text-[#F4A261]">
                            {maskName(analytics.biggestTransaction.merchant)} • {maskINR(analytics.biggestTransaction.amount)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* CARD 4: Deep Midnight Cobalt + White + Coral */}
                {slide === 3 && (
                  <div className="space-y-6">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#FF4D6D]">
                        Month-by-Month Chaos
                      </p>
                      {analytics.brokeestMonth ? (
                        <div className="mt-2">
                          <h2 className="text-3xl font-bold tracking-tight text-white">
                            {analytics.brokeestMonth.label} hurt the most
                          </h2>
                          <p className="font-mono-num mt-1 text-xl font-semibold text-[#FF4D6D]">
                            {maskINR(analytics.brokeestMonth.total)}
                          </p>
                        </div>
                      ) : (
                        <h2 className="mt-2 text-2xl font-bold text-white">Monthly Spend</h2>
                      )}
                    </div>

                    {/* Ultra-clean 12-bar chart */}
                    <div className="flex h-36 items-end gap-1.5 pt-2">
                      {analytics.monthly.slice(-12).map((m) => {
                        const pct = Math.max(5, Math.round((m.total / maxMonthTotal) * 100));
                        return (
                          <div
                            key={m.monthKey}
                            className="flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                          >
                            <div
                              className={`w-full rounded-t-sm ${
                                m.isBrokeest ? 'bg-[#FF4D6D]' : 'bg-white/30'
                              }`}
                              style={{ height: `${pct}%` }}
                            />
                            <span
                              className={`text-[9px] font-medium uppercase ${
                                m.isBrokeest ? 'font-bold text-[#FF4D6D]' : 'text-white/55'
                              }`}
                            >
                              {m.label.slice(0, 1)}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Top 3 Category Pills */}
                    <div className="flex flex-wrap gap-2 pt-1">
                      {analytics.categories
                        .filter((c) => c.total > 0)
                        .slice(0, 3)
                        .map((c) => (
                          <span
                            key={c.category}
                            className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-medium text-white"
                          >
                            {c.category} • {c.percentage}%
                          </span>
                        ))}
                    </div>
                  </div>
                )}

                {/* CARD 5: Full-Bleed High-Contrast Editorial Poster */}
                {slide === 4 && (
                  <div className="space-y-6">
                    <span
                      className="inline-block rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em]"
                      style={{ borderColor: personaTheme.fg }}
                    >
                      {analytics.persona.badge}
                    </span>

                    <h2 className="text-4xl font-extrabold leading-[1.05] tracking-tight">
                      {analytics.persona.title}
                    </h2>

                    <p
                      className="text-base font-medium leading-relaxed"
                      style={{ color: personaTheme.muted }}
                    >
                      &ldquo;{maskRupeesInText(activeRoast, hideAmounts)}&rdquo;
                    </p>
                  </div>
                )}

                {/* CARD 6: Authentic Thermal Paper Receipt */}
                {slide === 5 && (
                  <div className="font-mono-num flex flex-col space-y-3 text-[#18181B]">
                    <div className="border-b border-dashed border-[#18181B]/30 pb-2 text-center">
                      <p className="text-xs font-bold tracking-[0.2em]">UPI WRAPPED 2026</p>
                      <p className="mt-0.5 text-[10px] text-[#18181B]/65">
                        OFFICIAL FINANCIAL RECEIPT
                      </p>
                      {cleanName && (
                        <p className="mt-1 text-[10px] font-bold tracking-wider">
                          ISSUED TO: {cleanName}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2 border-b border-dashed border-[#18181B]/30 pb-3 text-[11px]">
                      <div className="flex justify-between gap-2">
                        <span className="text-[#18181B]/70">TOTAL SPENT</span>
                        <span className="font-bold">{maskINR(analytics.totalSpent)}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[#18181B]/70">TAP RATE</span>
                        <span className="font-bold">{analytics.tapsPerDay}/DAY ({analytics.debitCount}x)</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[#18181B]/70">#1 WEAKNESS</span>
                        <span className="truncate font-bold">
                          {topMerchant ? maskName(topMerchant.merchant, 0) : 'N/A'}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[#18181B]/70">CHAI INDEX (≤₹50)</span>
                        <span className="font-bold">
                          {analytics.chaiIndex.count}x • {maskINR(analytics.chaiIndex.total)}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[#18181B]/70">BROKE-EST MONTH</span>
                        <span className="font-bold">
                          {analytics.brokeestMonth
                            ? `${analytics.brokeestMonth.label.toUpperCase()} (${maskINR(
                                analytics.brokeestMonth.total
                              )})`
                            : 'N/A'}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1 text-center">
                      <p className="text-[10px] text-[#18181B]/65">VERIFIED PERSONA</p>
                      <p className="text-xs font-bold uppercase tracking-wide">
                        {analytics.persona.title}
                      </p>
                    </div>

                    {/* Clean CSS-drawn Barcode */}
                    <div className="flex flex-col items-center pt-1">
                      <div className="flex h-8 items-stretch gap-[2px]">
                        {BARCODE_WIDTHS.map((w, idx) => (
                          <div
                            key={idx}
                            className="bg-[#18181B]"
                            style={{ width: `${w}px` }}
                          />
                        ))}
                      </div>
                      <span className="mt-1 text-[9px] tracking-[0.25em] text-[#18181B]/60">
                        2026-UPI-OFFLINE
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Subtle Bottom Watermark */}
              <div
                className={`relative z-20 flex items-center justify-between pt-2 text-[10px] font-medium tracking-wider ${
                  isLightCard ? 'opacity-55' : 'opacity-50'
                }`}
              >
                <span className="truncate pr-2">{siteLabel}</span>
                <span className="shrink-0">@JangidJohny</span>
              </div>
            </div>

            {/* Receipt Bottom Perforation for Slide 5 */}
            {slide === 5 && <div className="receipt-edge-bottom shrink-0" />}
          </div>
        </div>

        <button
          type="button"
          onClick={goNext}
          disabled={slide === 5}
          aria-label="Next card"
          className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#121318] text-white transition-opacity hover:opacity-80 disabled:opacity-20 sm:flex"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {/* Bottom Action Bar */}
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
            disabled={slide === 5}
            className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-white/10 bg-[#121318] py-2 text-xs font-medium text-white disabled:opacity-30"
          >
            Next <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <button
            type="button"
            onClick={handleExportPng}
            disabled={exporting}
            className="flex items-center justify-center gap-1.5 rounded-lg bg-[#C8FF00] px-3 py-2.5 text-xs font-bold text-[#0A0A0C] transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            <Download className="h-3.5 w-3.5 shrink-0" />
            {exporting ? 'Saving...' : 'Download PNG'}
          </button>

          <button
            type="button"
            onClick={handleCopyPng}
            disabled={copying}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-[#C8FF00]/40 bg-[#C8FF00]/10 px-3 py-2.5 text-xs font-bold text-[#C8FF00] transition-opacity hover:opacity-85 disabled:opacity-60"
          >
            {copiedToast ? (
              <Check className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <Copy className="h-3.5 w-3.5 shrink-0" />
            )}
            {copiedToast ? 'Copied! Paste in X' : copying ? 'Copying...' : 'Copy Card'}
          </button>

          <button
            type="button"
            onClick={handlePostOnX}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#121318] px-3 py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-85"
          >
            <Share2 className="h-3.5 w-3.5 shrink-0" />
            Post on X
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#121318] px-3 py-2.5 text-xs font-semibold text-[#8E929B] transition-opacity hover:text-white"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" />
            Cleaned CSV
          </button>
        </div>
      </div>
    </div>
  );
}
