'use client';

import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Zap, X } from 'lucide-react';
import {
  SPEND_OPTIONS,
  WEAKNESS_OPTIONS,
  WINDOW_OPTIONS,
  type QuickRoastInput,
  type QuickWeakness,
  type QuickWindow,
} from '@/lib/quickRoast';

interface QuickRoastModalProps {
  onSubmit: (input: QuickRoastInput) => void;
  onCancel: () => void;
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
        active
          ? 'border-[#C8FF00] bg-[#C8FF00] font-semibold text-[#0A0A0C]'
          : 'border-white/12 bg-[#0A0A0C] text-[#C9CCD3] hover:border-white/30 hover:text-white'
      }`}
    >
      {children}
    </button>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8E929B]">
        <span className="font-mono-num flex h-4 w-4 items-center justify-center rounded-sm bg-white/10 text-[10px] text-white">
          {n}
        </span>
        {title}
      </legend>
      {children}
    </fieldset>
  );
}

export function QuickRoastModal({ onSubmit, onCancel }: QuickRoastModalProps) {
  const [weakness, setWeakness] = useState<QuickWeakness | null>(null);
  const [monthlySpend, setMonthlySpend] = useState<number | null>(null);
  const [smallTaps, setSmallTaps] = useState(3);
  const [peak, setPeak] = useState<QuickWindow | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onCancel]);

  const ready = weakness !== null && monthlySpend !== null && peak !== null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    onSubmit({ weakness, monthlySpend, smallTapsPerDay: smallTaps, window: peak });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-roast-title"
      onClick={onCancel}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-white/15 bg-[#121318] p-5 sm:rounded-2xl"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#C8FF00]/40 bg-[#C8FF00]/10 text-[#C8FF00]">
              <Zap className="h-4 w-4" />
            </div>
            <div>
              <h2 id="quick-roast-title" className="text-base font-bold text-white">
                10-Second Quick Roast
              </h2>
              <p className="text-xs text-[#8E929B]">
                4 taps, no statement. Cards get a SELF-REPORTED stamp.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1 text-[#8E929B] hover:text-white"
            aria-label="Close Quick Roast"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4">
          <Step n={1} title="Top weakness">
            <div className="flex flex-wrap gap-1.5">
              {WEAKNESS_OPTIONS.map((o) => (
                <Chip key={o.id} active={weakness === o.id} onClick={() => setWeakness(o.id)}>
                  {o.label}
                </Chip>
              ))}
            </div>
          </Step>

          <Step n={2} title="Rough monthly UPI spend">
            <div className="flex flex-wrap gap-1.5">
              {SPEND_OPTIONS.map((o) => (
                <Chip key={o.value} active={monthlySpend === o.value} onClick={() => setMonthlySpend(o.value)}>
                  <span className="font-mono-num">{o.label}</span>
                </Chip>
              ))}
            </div>
          </Step>

          <Step n={3} title="Daily small taps under ₹50">
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={0}
                max={10}
                step={1}
                value={smallTaps}
                onChange={(e) => setSmallTaps(Number(e.target.value))}
                aria-label="Daily small taps under ₹50"
                className="h-1.5 flex-1 cursor-pointer accent-[#C8FF00]"
              />
              <span className="font-mono-num w-16 text-right text-sm font-semibold text-white">
                {smallTaps}
                {smallTaps === 10 ? '+' : ''}/day
              </span>
            </div>
          </Step>

          <Step n={4} title="Peak bad-decision window">
            <div className="flex flex-wrap gap-1.5">
              {WINDOW_OPTIONS.map((o) => (
                <Chip key={o.id} active={peak === o.id} onClick={() => setPeak(o.id)}>
                  {o.label}
                </Chip>
              ))}
            </div>
          </Step>
        </div>

        <button
          type="submit"
          disabled={!ready}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#C8FF00] px-4 py-2.5 text-sm font-semibold text-[#0A0A0C] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35"
        >
          Roast Me
          <ArrowUpRight className="h-4 w-4" />
        </button>
        <p className="mt-2 text-center text-[10.5px] text-[#8E929B]">
          Answers never leave this tab. The deck is estimated from them, not from real transactions.
        </p>
      </form>
    </div>
  );
}
