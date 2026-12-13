'use client';

import React, { useState } from 'react';
import { Lock, X, ShieldCheck } from 'lucide-react';

interface PasswordModalProps {
  fileName: string;
  incorrect?: boolean;
  onSubmit: (password: string) => void;
  onCancel: () => void;
}

export function PasswordModal({
  fileName,
  incorrect = false,
  onSubmit,
  onCancel,
}: PasswordModalProps) {
  const [password, setPassword] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) return;
    onSubmit(password);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-password-title"
    >
      <div className="w-full max-w-md border-2 border-[#C8FF00] bg-[#11131A] p-6 brutal-shadow">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center border border-[#C8FF00] bg-[#C8FF00]/10 text-[#C8FF00]">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 id="pdf-password-title" className="text-lg font-bold text-white">
                Password-Protected PDF
              </h2>
              <p className="text-xs text-[#94A3B8] truncate max-w-[240px]">{fileName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1 text-[#94A3B8] hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-4 flex items-center gap-2 border border-[#262A36] bg-[#08090C] px-3 py-2 text-xs text-[#C8FF00]">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>Unlocked in your browser RAM only, never uploaded.</span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="pdf-pass-input"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#94A3B8]"
            >
              Enter Statement Password
            </label>
            <input
              id="pdf-pass-input"
              type="password"
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="e.g. DOB / PAN / Bank password"
              className="w-full border-2 border-[#262A36] bg-[#08090C] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#C8FF00]"
            />
            {incorrect && (
              <p className="mt-1.5 text-xs font-semibold text-[#FF3B5C]">
                Incorrect password. Please try again.
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onCancel}
              className="border border-[#262A36] px-4 py-2 text-sm font-semibold text-[#94A3B8] hover:border-white hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="border-2 border-[#C8FF00] bg-[#C8FF00] px-5 py-2 text-sm font-bold text-[#08090C] hover:bg-[#d8ff4d]"
            >
              Unlock &amp; Parse
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
