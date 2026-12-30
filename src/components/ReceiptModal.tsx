import { useEffect } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import type { DepositWithMeta } from '../types/ledger';
import { formatBdt, formatShortDate } from '../lib/format';
import { TOTAL_DAYS } from '../lib/ledger';

interface ReceiptModalProps {
  deposit: DepositWithMeta | null;
  onClose: () => void;
}

export function ReceiptModal({ deposit, onClose }: ReceiptModalProps) {
  useEffect(() => {
    if (!deposit) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [deposit, onClose]);

  if (!deposit) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1F1D1A]/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl border border-rule-strong bg-paper shadow-xl overflow-hidden animate-ledger-in"
      >
        <div className="px-6 pt-5 pb-4 border-b border-rule flex items-start justify-between gap-4">
          <div>
            <p className="text-xs text-ledger font-medium inline-flex items-center gap-1.5 mb-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Locked Entry #{deposit.entryIndex} of {TOTAL_DAYS}</span>
            </p>
            <h2
              id="receipt-title"
              className="font-serif text-3xl font-medium text-ink tabular-nums"
            >
              {formatBdt(deposit.amount)}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt"
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-parchment transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-5">
          <dl className="space-y-3 text-sm border-b border-rule pb-5">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-ink-muted">Deposit Date</dt>
              <dd className="font-mono tabular-nums text-ink">
                {formatShortDate(deposit.depositDate)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-ink-muted">Status</dt>
              <dd className="text-ink">Permanently Locked</dd>
            </div>
            <div className="flex items-start justify-between gap-4">
              <dt className="text-ink-muted shrink-0">Note</dt>
              <dd className="text-right text-ink">
                {deposit.note || <span className="text-ink-muted italic">No note recorded</span>}
              </dd>
            </div>
          </dl>

          <div className="rounded-lg bg-parchment/70 border border-rule p-4">
            <p className="text-[11px] text-ink-muted font-mono mb-1.5">
              {deposit.inspiration.theme}
            </p>
            <p className="font-serif italic text-[17px] leading-relaxed text-ink">
              “{deposit.inspiration.quote}”
            </p>
          </div>
        </div>

        <div className="px-6 py-4 bg-parchment/55 border-t border-rule flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-lg border border-rule-strong bg-paper hover:bg-parchment text-sm font-medium text-ink transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
