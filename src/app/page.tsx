'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  WifiOff,
  Upload,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  parseStatementFile,
  PdfPasswordError,
  warmPdfEngine,
} from '@/lib/parsers';
import type { ParsedTransaction, ParserDiagnostics } from '@/lib/types';
import { computeAnalytics, type FilterMode } from '@/lib/analytics';
import { getSample2026Transactions } from '@/lib/sampleData';
import { PasswordModal } from '@/components/PasswordModal';
import { StoryPlayer } from '@/components/StoryPlayer';
import { QuickRoastModal } from '@/components/QuickRoastModal';
import {
  generateQuickRoastTransactions,
  WEAKNESS_CATEGORY,
  type QuickRoastInput,
} from '@/lib/quickRoast';
import type { SpendCategory } from '@/lib/types';
import { SITE_LABEL, type Provenance } from '@/lib/site';

const PREVIEW_BARCODE_WIDTHS = [
  2, 1, 3, 1, 2, 1, 1, 3, 2, 1, 2, 3, 1, 1, 2, 1, 3, 2, 1, 2, 1, 3, 1, 2, 1, 1, 2, 3,
];

export default function HomePage() {
  const [transactions, setTransactions] = useState<ParsedTransaction[] | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [provenance, setProvenance] = useState<Provenance>('verified');
  const [quickOpen, setQuickOpen] = useState(false);
  const [personaFocus, setPersonaFocus] = useState<SpendCategory | undefined>(undefined);
  const [trustOpen, setTrustOpen] = useState(false);
  const [filterMode, setFilterMode] = useState<FilterMode>('2026');
  const [isDragging, setIsDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [diagnostics, setDiagnostics] = useState<ParserDiagnostics | null>(null);
  const [diagOpen, setDiagOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [passwordIncorrect, setPasswordIncorrect] = useState(false);

  // Pre-load the PDF engine (same-origin static code only) so the
  // "turn off Wi-Fi" test passes for PDFs too.
  useEffect(() => {
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void) => number;
    };
    const run = () => {
      void warmPdfEngine();
    };
    if (w.requestIdleCallback) w.requestIdleCallback(run);
    else setTimeout(run, 800);
  }, []);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const analytics = useMemo(() => {
    if (!transactions) return null;
    return computeAnalytics(transactions, filterMode, { personaFocus });
  }, [transactions, filterMode, personaFocus]);

  const processFile = async (file: File, password?: string) => {
    setLoading(true);
    setErrorMsg(null);
    setDiagnostics(null);
    setDiagOpen(false);
    try {
      const result = await parseStatementFile(file, password);
      if (result.transactions.length === 0) {
        setErrorMsg(
          result.warnings[0] ??
            'No UPI transactions could be extracted from this file. Try a Paytm/PhonePe/GPay PDF, XLSX, or bank CSV.'
        );
        setDiagnostics(result.diagnostics ?? null);
        setLoading(false);
        return;
      }

      const has2026 = result.transactions.some((t) =>
        t.dateISO.startsWith('2026-')
      );
      setFilterMode(has2026 ? '2026' : 'all');
      setTransactions(result.transactions);
      setFileName(result.fileName);
      setProvenance('verified');
      setPersonaFocus(undefined);
      setPendingFile(null);
      setPasswordIncorrect(false);
    } catch (err: unknown) {
      if (err instanceof PdfPasswordError) {
        setPendingFile(file);
        setPasswordIncorrect(err.incorrectPassword);
      } else {
        const message =
          err instanceof Error ? err.message : 'Failed to parse statement.';
        setErrorMsg(message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  };

  const handleTrySample = () => {
    const sample = getSample2026Transactions();
    setTransactions(sample);
    setFileName('sample-2026-upi.json');
    setProvenance('sample');
    setPersonaFocus(undefined);
    setFilterMode('2026');
    setErrorMsg(null);
  };

  const handleQuickRoast = (input: QuickRoastInput) => {
    const txns = generateQuickRoastTransactions(input);
    setTransactions(txns);
    setFileName('quick-roast');
    setProvenance('self-reported');
    setPersonaFocus(WEAKNESS_CATEGORY[input.weakness]);
    setFilterMode('2026');
    setErrorMsg(null);
    setQuickOpen(false);
  };

  const handleReset = () => {
    setTransactions(null);
    setFileName('');
    setProvenance('verified');
    setPersonaFocus(undefined);
    setErrorMsg(null);
    setPendingFile(null);
  };

  return (
    <div
      className="flex min-h-screen flex-col bg-[#0A0A0C] text-[#F5F5F7]"
      style={
        analytics
          ? undefined
          : {
              backgroundImage:
                'linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)',
              backgroundSize: '48px 48px',
            }
      }
    >
      {/* Main Content */}
      <main className="flex flex-1 items-center justify-center">
        {analytics ? (
          <StoryPlayer
            analytics={analytics}
            fileName={fileName}
            provenance={provenance}
            filterMode={filterMode}
            totalRawCount={transactions?.length ?? 0}
            onFilterModeChange={setFilterMode}
            onReset={handleReset}
          />
        ) : (
          <div className="mx-auto grid w-full max-w-5xl grid-cols-1 items-center gap-8 px-5 py-4 lg:grid-cols-12 lg:gap-10">
            {/* Left Column: Calm, Human Editorial Hierarchy */}
            <div className="flex flex-col items-start lg:col-span-7">
              {/* Single Crisp Offline Pill */}
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#121318] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8E929B]">
                <WifiOff className="h-3 w-3 text-[#C8FF00]" />
                <span>100% OFFLINE IN BROWSER · TURN OFF WI-FI TO TEST</span>
              </div>

              {/* Clean Editorial Headline */}
              <h1 className="text-5xl font-bold tracking-tight text-white sm:text-6xl">
                UPI Wrapped <span className="text-[#C8FF00]">2026</span>
              </h1>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-[#8E929B] sm:text-[15px]">
                Turn your Paytm, PhonePe, Google Pay, or bank statement into six
                shareable spending cards and a receipt.
              </p>

              {/* Clean Upload Dropzone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    fileInputRef.current?.click();
                  }
                }}
                className={`mt-6 flex w-full max-w-md cursor-pointer items-center gap-4 rounded-xl border px-4 py-4 transition-colors ${
                  isDragging
                    ? 'border-[#C8FF00] bg-[#C8FF00]/10'
                    : 'border-white/15 bg-[#121318] hover:border-white/30'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.xlsx,.xls,.csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#0A0A0C] text-[#C8FF00]">
                  <Upload className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white">
                    {loading
                      ? 'Parsing statement in browser RAM...'
                      : 'Drop your statement, or click to browse'}
                  </p>
                  <p className="mt-0.5 text-xs text-[#8E929B]">
                    PDF, XLSX, or CSV · Password-protected PDFs supported
                  </p>
                </div>
              </div>

              {/* 4 Ultra-Minimal Monochrome Format Tags */}
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                {['Paytm', 'PhonePe', 'GPay', 'Bank CSV'].map((fmt) => (
                  <span
                    key={fmt}
                    className="rounded-md border border-white/10 bg-[#121318] px-2.5 py-0.5 text-[11px] font-medium text-[#8E929B]"
                  >
                    {fmt}
                  </span>
                ))}
              </div>

              {/* Direct Primary CTA */}
              <div className="mt-3 flex w-full max-w-md items-center gap-3">
                <button
                  type="button"
                  onClick={handleTrySample}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#C8FF00] px-4 py-2.5 text-sm font-semibold text-[#0A0A0C] transition-opacity hover:opacity-90"
                >
                  <span>Try Sample 2026 Roast</span>
                  <ArrowUpRight className="h-4 w-4" />
                </button>
              </div>

              {/* Zero-friction fallback: Quick Roast without a statement */}
              <button
                type="button"
                onClick={() => setQuickOpen(true)}
                className="mt-2 flex w-full max-w-md items-center justify-center gap-2 rounded-xl border border-white/15 bg-transparent px-4 py-2.5 text-sm font-medium text-[#F5F5F7] transition-colors hover:border-[#C8FF00]/60 hover:text-[#C8FF00]"
              >
                <Zap className="h-4 w-4 text-[#C8FF00]" />
                <span>No PDF handy? Build a 10-Second Quick Roast</span>
              </button>

              {/* Trust proof */}
              <div className="mt-3 w-full max-w-md rounded-lg border border-white/10 bg-[#121318]/70 px-3 py-2">
                <button
                  type="button"
                  onClick={() => setTrustOpen((o) => !o)}
                  aria-expanded={trustOpen}
                  className="flex w-full items-center justify-between text-left text-xs font-medium text-[#C9CCD3] transition-colors hover:text-white"
                >
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#C8FF00]" />
                    Verify 0 Network Calls
                  </span>
                  {trustOpen ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
                {trustOpen && (
                  <div className="mt-2 space-y-1.5 border-t border-white/10 pt-2 text-[11px] leading-relaxed text-[#8E929B]">
                    <p>
                      Your statement is read and roasted entirely in this browser tab. There is no
                      server, no login, and no analytics script. Don&apos;t trust us, test it:
                    </p>
                    <p>
                      <span className="font-semibold text-white">Wi-Fi test:</span> once this page
                      has loaded, turn off Wi-Fi or switch on airplane mode, then drop your
                      statement. It still works, because nothing needs the internet.
                    </p>
                    <p>
                      <span className="font-semibold text-white">DevTools test:</span> press F12
                      (Cmd+Opt+I on Mac), open the Network tab, clear it, then drop your statement.
                      You will see 0 new requests.
                    </p>
                  </div>
                )}
              </div>

              {errorMsg && (
                <div className="mt-3 w-full max-w-xl border border-[#FF4D6D]/40 bg-[#FF4D6D]/10 p-3 text-xs text-[#FF4D6D]">
                  <div className="flex items-start gap-2">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                  {diagnostics && (
                    <div className="mt-2 border-t border-[#FF4D6D]/25 pt-2">
                      <button
                        type="button"
                        onClick={() => setDiagOpen((o) => !o)}
                        className="flex w-full items-center justify-between text-left text-[11px] font-semibold text-white hover:opacity-80"
                      >
                        <span>Parser Diagnostics (local only)</span>
                        {diagOpen ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                      {diagOpen && (
                        <div className="font-mono-num mt-2 space-y-1 bg-[#0A0A0C] p-2.5 text-[11px] text-[#8E929B]">
                          <div>
                            File: <span className="text-white">{diagnostics.fileType}</span> ·
                            Detected: <span className="text-white">{diagnostics.detectedSource}</span> ·
                            Lines: <span className="text-white">{diagnostics.extractedLineCount}</span>
                          </div>
                          {diagnostics.redactedSampleLines.length > 0 && (
                            <div className="space-y-0.5 pt-1">
                              {diagnostics.redactedSampleLines.map((line, i) => (
                                <div key={i} className="truncate text-white/75">
                                  {i + 1}. {line}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Ultra-Minimal Hairline Statement Guide */}
              <div className="mt-5 w-full max-w-md border-t border-white/10 pt-2.5">
                <button
                  type="button"
                  onClick={() => setGuideOpen((o) => !o)}
                  className="flex w-full items-center justify-between text-left text-xs font-medium text-[#8E929B] transition-colors hover:text-white"
                >
                  <span>How to export your statement (Paytm / PhonePe / GPay)</span>
                  {guideOpen ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>

                {guideOpen && (
                  <div className="mt-2.5 grid grid-cols-1 gap-1.5 text-[11px] text-[#8E929B] sm:grid-cols-2">
                    <div>
                      <span className="font-semibold text-white">Paytm:</span> Balance &amp; History → Download Statement → CSV/XLSX/PDF.
                    </div>
                    <div>
                      <span className="font-semibold text-white">PhonePe:</span> History → Download Statement → 2026 PDF.
                    </div>
                    <div>
                      <span className="font-semibold text-white">GPay:</span> Transaction history → 3-dot menu → Download PDF.
                    </div>
                    <div>
                      <span className="font-semibold text-white">Bank:</span> NetBanking → Account Statement → CSV/Excel.
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Tilted Thermal Receipt Preview (Desktop) */}
            <div className="hidden items-center justify-center lg:col-span-5 lg:flex">
              <div
                onClick={handleTrySample}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') handleTrySample();
                }}
                title="Click to preview full Sample 2026 Roast"
                className="w-[300px] rotate-2 cursor-pointer transition-transform duration-150 hover:rotate-0"
              >
                <div className="bg-[#FAF8F2] text-[#18181B] shadow-2xl">
                  <div className="receipt-edge-top" />
                  <div className="font-mono-num space-y-3.5 px-5 py-4">
                    <div className="border-b border-dashed border-[#18181B]/30 pb-2.5 text-center">
                      <p className="text-xs font-bold tracking-[0.2em]">
                        UPI WRAPPED 2026
                      </p>
                      <p className="mt-0.5 text-[10px] text-[#18181B]/65">
                        SAMPLE RECEIPT PREVIEW
                      </p>
                    </div>

                    <div className="space-y-2 border-b border-dashed border-[#18181B]/30 pb-3 text-[11px]">
                      <div className="flex justify-between">
                        <span className="text-[#18181B]/70">TOTAL SPENT</span>
                        <span className="font-bold">₹1,42,890</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#18181B]/70">TAP RATE</span>
                        <span className="font-bold">3.4/DAY</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#18181B]/70">#1 WEAKNESS</span>
                        <span className="font-bold">ZOMATO</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#18181B]/70">CHAI INDEX</span>
                        <span className="font-bold">43x ≤₹50</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#18181B]/70">BROKE-EST</span>
                        <span className="font-bold">OCT</span>
                      </div>
                    </div>

                    <div className="space-y-1 text-center">
                      <p className="text-[10px] text-[#18181B]/65">
                        VERIFIED PERSONA
                      </p>
                      <p className="text-xs font-bold uppercase tracking-wide">
                        MIDNIGHT ZOMATO SPONSOR
                      </p>
                    </div>

                    <div className="flex flex-col items-center pt-1">
                      <div className="flex h-7 items-stretch gap-[2px]">
                        {PREVIEW_BARCODE_WIDTHS.map((w, idx) => (
                          <div
                            key={idx}
                            className="bg-[#18181B]"
                            style={{ width: `${w}px` }}
                          />
                        ))}
                      </div>
                      <span className="mt-1 text-[9px] tracking-[0.22em] text-[#18181B]/60">
                        {SITE_LABEL}
                      </span>
                    </div>
                  </div>
                  <div className="receipt-edge-bottom" />
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer Disclaimer */}
      <footer className="border-t border-white/10 bg-[#0A0A0C] px-4 py-2.5 text-center text-[11px] text-[#8E929B]">
        Independent offline utility. Not affiliated with NPCI, PhonePe, Google
        Pay, or Paytm.
      </footer>

      {quickOpen && (
        <QuickRoastModal
          onSubmit={handleQuickRoast}
          onCancel={() => setQuickOpen(false)}
        />
      )}

      {/* Password Modal for Protected PDFs */}
      {pendingFile && (
        <PasswordModal
          fileName={pendingFile.name}
          incorrect={passwordIncorrect}
          onSubmit={(pwd) => processFile(pendingFile, pwd)}
          onCancel={() => {
            setPendingFile(null);
            setPasswordIncorrect(false);
          }}
        />
      )}
    </div>
  );
}
