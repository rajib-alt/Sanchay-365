import { CheckCircle2, Clock } from 'lucide-react';
import type { LedgerStats } from '../types/ledger';
import { formatBdt } from '../lib/format';
import { TOTAL_DAYS, TOTAL_GOAL } from '../lib/ledger';

interface SummaryStripProps {
  stats: LedgerStats;
}

export function SummaryStrip({ stats }: SummaryStripProps) {
  const isTodayDone = stats.todayLockedAmount !== null;

  return (
    <section
      aria-label="Savings progress summary"
      className="border-b border-rule bg-parchment/45"
    >
      <div className="max-w-[1180px] mx-auto px-4 sm:px-8 py-6 sm:py-7">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-y-5 gap-x-6 lg:gap-x-0 lg:divide-x lg:divide-rule">
          <div className="lg:pr-7">
            <p className="text-xs text-ink-muted mb-1">Total Saved</p>
            <p className="font-serif text-3xl sm:text-[32px] leading-none font-medium text-ink tabular-nums">
              {formatBdt(stats.savedTotal)}
            </p>
            <p className="text-xs text-ink-muted font-mono tabular-nums mt-2">
              of {formatBdt(TOTAL_GOAL)} · {stats.valuePct.toFixed(1)}%
            </p>
          </div>

          <div className="lg:px-7">
            <p className="text-xs text-ink-muted mb-1">Days Saved</p>
            <p className="font-serif text-3xl sm:text-[32px] leading-none font-medium text-ink tabular-nums">
              {stats.savedCount}
            </p>
            <p className="text-xs text-ink-muted font-mono tabular-nums mt-2">
              of {TOTAL_DAYS} · {stats.completionPct.toFixed(1)}% done
            </p>
          </div>

          <div className="lg:px-7">
            <p className="text-xs text-ink-muted mb-1">Days Remaining</p>
            <p className="font-serif text-3xl sm:text-[32px] leading-none font-medium text-ink tabular-nums">
              {stats.remainingCount}
            </p>
            <p className="text-xs text-ink-muted font-mono tabular-nums mt-2">
              {formatBdt(stats.remainingTotal)} left to save
            </p>
          </div>

          <div className="lg:pl-7">
            <p className="text-xs text-ink-muted mb-1">Today’s Deposit</p>
            <div className="flex items-center gap-2 mt-0.5">
              {isTodayDone ? (
                <CheckCircle2 className="w-5 h-5 text-ledger shrink-0" />
              ) : (
                <Clock className="w-5 h-5 text-brass shrink-0" />
              )}
              <p
                className={`font-serif text-xl sm:text-2xl leading-tight font-medium tabular-nums ${
                  isTodayDone ? 'text-ledger' : 'text-ink'
                }`}
              >
                {isTodayDone ? formatBdt(stats.todayLockedAmount!) : 'Open Today'}
              </p>
            </div>
            <p className="text-xs text-ink-muted mt-2">
              {isTodayDone
                ? 'Locked for today · Next opens tomorrow'
                : stats.currentStreak > 0
                  ? `${stats.currentStreak}-day streak active`
                  : 'Pick any open number 1–365'}
            </p>
          </div>
        </div>

        {/* Visual overall ledger progress bar */}
        <div className="mt-6">
          <div className="flex items-center justify-between text-xs text-ink-muted font-mono tabular-nums mb-1.5">
            <span>Overall year completion</span>
            <span>
              {stats.savedCount} / {TOTAL_DAYS} days
            </span>
          </div>
          <div
            className="w-full h-2.5 rounded-full bg-parchment-deep overflow-hidden"
            role="progressbar"
            aria-valuenow={Math.round(stats.completionPct)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="365-day savings completion"
          >
            <div
              className="h-full bg-ledger rounded-full transition-all duration-300 ease-out"
              style={{ width: `${Math.max(stats.completionPct, stats.savedCount > 0 ? 0.8 : 0)}%` }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
