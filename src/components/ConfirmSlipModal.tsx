import { FormEvent, useEffect, useState } from 'react';
import { Lock, X, Loader2 } from 'lucide-react';
import type { LedgerStats } from '../types/ledger';
import { getInspiration } from '../data/inspirations';
import { formatBdt, formatShortDate } from '../lib/format';
import { MAX_NOTE_LENGTH, TOTAL_DAYS } from '../lib/ledger';

interface ConfirmSlipModalProps {
  amount: number | null;
  stats: LedgerStats;
  submitting: boolean;
  onCancel: () => void;
  onConfirm: (amount: number, note: string) => Promise<void>;
}

export function ConfirmSlipModal({
  amount,
  stats,
  submitting,
  onCancel,
  onConfirm,
}: ConfirmSlipModalProps) {
  const [note, setNote] = useState('');

  useEffect(() => {
    setNote('');
  }, [amount]);

  useEffect(() => {
    if (amount === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [amount, submitting, onCancel]);

  if (amount === null) return null;

  const inspiration = getInspiration(amount);
  const nextSavedCount = stats.savedCount + 1;
  const nextRemainingCount = TOTAL_DAYS - nextSavedCount;
  const nextTotal = stats.savedTotal + amount;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    await onConfirm(amount, note);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1F1D1A]/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-slip-title"
      onClick={() => {
        if (!submitting) onCancel();
      }}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-xl border border-rule-strong bg-paper shadow-xl overflow-hidden animate-ledger-in"
      >
        <div className="px-6 pt-5 pb-4 border-b border-rule flex items-start justify-between gap-4">
          <div>
            <p className="text-xs text-ink-muted font-mono tabular-nums mb-1">
              Deposit Slip · {formatShortDate(stats.todayKey)}
            </p>
            <h2
              id="confirm-slip-title"
              className="font-serif text-3xl font-medium text-ink tabular-nums"
            >
              Lock {formatBdt(amount)}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            aria-label="Close confirmation dialog"
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-parchment transition-colors cursor-pointer disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-5">
          {/* Before/after summary */}
          <div className="grid grid-cols-3 gap-4 pb-5 border-b border-rule text-center">
            <div>
              <p className="text-[11px] text-ink-muted mb-1">Entry</p>
              <p className="font-mono tabular-nums text-sm font-medium text-ink">
                {nextSavedCount} / {TOTAL_DAYS}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-ink-muted mb-1">Days Left</p>
              <p className="font-mono tabular-nums text-sm font-medium text-ink">
                {nextRemainingCount}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-ink-muted mb-1">New Total</p>
              <p className="font-mono tabular-nums text-sm font-medium text-ledger">
                {formatBdt(nextTotal)}
              </p>
            </div>
          </div>

          {/* Unique inspiration preview */}
          <div className="rounded-lg bg-parchment/70 border border-rule p-4">
            <p className="text-[11px] text-ink-muted font-mono mb-1.5">
              Inspiration · {inspiration.theme}
            </p>
            <p className="font-serif italic text-[17px] leading-relaxed text-ink">
              “{inspiration.quote}”
            </p>
          </div>

          {/* Optional personal note */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="deposit-note" className="text-sm font-medium text-ink">
                Short note <span className="text-ink-muted font-normal">(optional)</span>
              </label>
              <span className="text-[11px] font-mono tabular-nums text-ink-muted">
                {note.length}/{MAX_NOTE_LENGTH}
              </span>
            </div>
            <input
              id="deposit-note"
              type="text"
              value={note}
              maxLength={MAX_NOTE_LENGTH}
              onChange={(e) => setNote(e.target.value)}
              disabled={submitting}
              placeholder="e.g., Skipped afternoon delivery, saved cash aside"
              className="w-full h-10 px-3.5 rounded-lg border border-rule-strong bg-white/80 text-sm text-ink placeholder:text-ink-muted/60 focus:border-ledger focus:bg-white transition-colors"
            />
          </div>

          <p className="text-xs text-ink-muted leading-relaxed flex items-start gap-2">
            <Lock className="w-3.5 h-3.5 text-brass shrink-0 mt-0.5" />
            <span>
              Once confirmed, <strong>{formatBdt(amount)}</strong> is permanently locked and cannot
              be picked again. This counts as your single deposit for today.
            </span>
          </p>
        </div>

        <div className="px-6 py-4 bg-parchment/55 border-t border-rule flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="h-10 px-4 rounded-lg border border-rule-strong bg-paper hover:bg-parchment text-sm font-medium text-ink transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="h-10 px-5 rounded-lg bg-ledger hover:bg-ledger-hover text-[#FBF8F3] text-sm font-medium transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Lock className="w-3.5 h-3.5" />
                <span>Lock {formatBdt(amount)} Deposit</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
