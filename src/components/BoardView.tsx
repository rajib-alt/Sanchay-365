import { FormEvent, useMemo, useState } from 'react';
import { Check, Grid3X3, LayoutGrid, Shuffle, ArrowRight, Info } from 'lucide-react';
import type {
  BoardFilter,
  BoardViewMode,
  LedgerDocument,
  LedgerStats,
  RangePreset,
} from '../types/ledger';
import { getInspiration } from '../data/inspirations';
import {
  getRandomAvailableNumber,
  TOTAL_DAYS,
  validateDepositCandidate,
} from '../lib/ledger';
import { formatBdt, formatShortDate } from '../lib/format';

interface BoardViewProps {
  ledger: LedgerDocument;
  stats: LedgerStats;
  onRequestConfirm: (amount: number) => void;
  onOpenReceipt: (amount: number) => void;
}

const RANGE_BOUNDS: Record<RangePreset, [number, number]> = {
  all: [1, 365],
  '1-100': [1, 100],
  '101-200': [101, 200],
  '201-300': [201, 300],
  '301-365': [301, 365],
};

export function BoardView({
  ledger,
  stats,
  onRequestConfirm,
  onOpenReceipt,
}: BoardViewProps) {
  const [filter, setFilter] = useState<BoardFilter>('all');
  const [range, setRange] = useState<RangePreset>('all');
  const [viewMode, setViewMode] = useState<BoardViewMode>('grid');
  const [entryInput, setEntryInput] = useState('');
  const [entryError, setEntryError] = useState<string | null>(null);
  const [focusedNumber, setFocusedNumber] = useState<number | null>(
    stats.todayLockedAmount ?? null
  );
  const [highlightedNumber, setHighlightedNumber] = useState<number | null>(null);
  const [previewNotice, setPreviewNotice] = useState<string | null>(null);

  const isTodayDone = stats.todayLockedAmount !== null;

  const numbersToShow = useMemo(() => {
    const [min, max] = RANGE_BOUNDS[range];
    const list: number[] = [];
    for (let n = min; n <= max; n++) {
      const isSaved = Boolean(ledger.deposits[String(n)]);
      if (filter === 'saved' && !isSaved) continue;
      if (filter === 'available' && isSaved) continue;
      list.push(n);
    }
    return list;
  }, [ledger.deposits, filter, range]);

  const activeReflectionNumber = useMemo(() => {
    if (focusedNumber !== null) return focusedNumber;
    if (highlightedNumber !== null) return highlightedNumber;
    if (stats.todayLockedAmount !== null) return stats.todayLockedAmount;
    const latest = Object.values(ledger.deposits).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    )[0];
    if (latest) return latest.amount;
    return 1;
  }, [focusedNumber, highlightedNumber, stats.todayLockedAmount, ledger.deposits]);

  const activeInspiration = getInspiration(activeReflectionNumber);
  const activeDeposit = ledger.deposits[String(activeReflectionNumber)] ?? null;

  const handleQuickSubmit = (e: FormEvent) => {
    e.preventDefault();
    setEntryError(null);
    setPreviewNotice(null);

    const parsed = Number(entryInput.trim());
    if (!entryInput.trim() || !Number.isInteger(parsed)) {
      setEntryError('Enter a whole number between 1 and 365.');
      return;
    }

    const check = validateDepositCandidate(ledger, parsed, stats.todayKey);
    if (!check.valid) {
      setEntryError(check.reason);
      if (parsed >= 1 && parsed <= TOTAL_DAYS) {
        setFocusedNumber(parsed);
        setHighlightedNumber(parsed);
      }
      return;
    }

    setEntryInput('');
    onRequestConfirm(parsed);
  };

  const handleSuggest = () => {
    setEntryError(null);
    setPreviewNotice(null);
    const pick = getRandomAvailableNumber(ledger);
    if (pick === null) return;
    setFocusedNumber(pick);
    setHighlightedNumber(pick);
    setEntryInput(String(pick));
    if (range !== 'all') {
      const [min, max] = RANGE_BOUNDS[range];
      if (pick < min || pick > max) {
        setRange('all');
      }
    }
    if (filter === 'saved') {
      setFilter('all');
    }
  };

  const handleTileClick = (num: number) => {
    setEntryError(null);
    setFocusedNumber(num);
    setHighlightedNumber(num);

    if (ledger.deposits[String(num)]) {
      setPreviewNotice(null);
      onOpenReceipt(num);
      return;
    }

    if (isTodayDone) {
      setPreviewNotice(
        `Previewing ${formatBdt(num)}. Today’s deposit (${formatBdt(
          stats.todayLockedAmount!
        )}) is already saved—you can lock a new number tomorrow.`
      );
      return;
    }

    setPreviewNotice(null);
    onRequestConfirm(num);
  };

  return (
    <div className="space-y-8 animate-ledger-in">
      {/* Top Split: Quick Entry & Featured Reflection */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 pb-8 border-b border-rule items-stretch">
        <div className="lg:col-span-5 flex flex-col justify-between">
          <div>
            <h1 className="font-serif text-2xl sm:text-[28px] font-medium text-ink leading-tight mb-2">
              {stats.remainingCount === 0
                ? 'All 365 deposits complete'
                : isTodayDone
                  ? 'Today’s entry is sealed'
                  : 'Choose today’s deposit'}
            </h1>
            <p className="text-sm text-ink-secondary leading-relaxed mb-5">
              {stats.remainingCount === 0
                ? 'Every single number from ৳1 to ৳365 is locked permanently in your ledger.'
                : isTodayDone
                  ? `You saved ${formatBdt(stats.todayLockedAmount!)} today. Browse any tile below to read its inspiration.`
                  : 'Pick any open amount from 1 to 365 in any order. One deposit per day, locked after you confirm.'}
            </p>
          </div>

          <form onSubmit={handleQuickSubmit} className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 pl-3.5 flex items-center font-mono text-sm text-ink-muted"
                >
                  ৳
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={365}
                  step={1}
                  value={entryInput}
                  onChange={(e) => {
                    setEntryInput(e.target.value);
                    if (entryError) setEntryError(null);
                  }}
                  placeholder="Enter 1 – 365"
                  aria-label="Deposit amount in BDT from 1 to 365"
                  className="w-full h-11 pl-8 pr-3 rounded-lg border border-rule-strong bg-white/80 font-mono tabular-nums text-sm text-ink placeholder:text-ink-muted/65 focus:border-ledger focus:bg-white transition-colors"
                />
              </div>

              <button
                type="submit"
                disabled={stats.remainingCount === 0}
                className="h-11 px-5 rounded-lg bg-ledger text-[#FBF8F3] text-sm font-medium hover:bg-ledger-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{isTodayDone ? 'Check' : 'Review & Lock'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={handleSuggest}
                disabled={stats.remainingCount === 0}
                className="text-xs font-medium text-ledger hover:text-ledger-hover disabled:opacity-40 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>Suggest an available number</span>
              </button>

              {stats.remainingCount > 0 && (
                <span className="text-xs text-ink-muted font-mono tabular-nums">
                  {stats.remainingCount} open
                </span>
              )}
            </div>

            {entryError && (
              <p role="alert" className="text-xs text-danger leading-relaxed">
                {entryError}
              </p>
            )}
          </form>
        </div>

        {/* Featured Inspiration Reflection */}
        <div className="lg:col-span-7 flex flex-col justify-between rounded-xl border border-rule bg-parchment/60 p-6 sm:p-7">
          <div className="flex items-center justify-between gap-4 text-xs text-ink-muted mb-4">
            <span className="font-mono tabular-nums text-ink">
              {formatBdt(activeInspiration.number)} · {activeInspiration.theme}
            </span>
            <span className="whitespace-nowrap">
              {activeDeposit
                ? `Locked ${formatShortDate(activeDeposit.depositDate)}`
                : 'Available to pick'}
            </span>
          </div>

          <blockquote className="font-serif italic text-xl sm:text-[23px] leading-[1.45] text-ink">
            “{activeInspiration.quote}”
          </blockquote>

          <div className="mt-5 pt-4 border-t border-rule/80 flex items-center justify-between gap-4 text-xs text-ink-muted">
            <span>
              {activeDeposit?.note
                ? `Note: ${activeDeposit.note}`
                : 'Hover or click any number below to inspect its unique reflection.'}
            </span>
            <span className="font-mono tabular-nums whitespace-nowrap shrink-0">
              No. {activeInspiration.number} / 365
            </span>
          </div>
        </div>
      </section>

      {previewNotice && (
        <div
          role="status"
          className="rounded-lg border border-brass/30 bg-brass-soft/75 px-4 py-3 text-sm text-ink-secondary flex items-start gap-2.5 animate-ledger-in"
        >
          <Info className="w-4 h-4 text-brass shrink-0 mt-0.5" />
          <span>{previewNotice}</span>
        </div>
      )}

      {/* Board Toolbar */}
      <section aria-label="1 to 365 savings board">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
          {/* Status filter segmented buttons */}
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-parchment self-start">
            {(
              [
                { id: 'all', label: `All (${TOTAL_DAYS})` },
                { id: 'available', label: `Open (${stats.remainingCount})` },
                { id: 'saved', label: `Saved (${stats.savedCount})` },
              ] as Array<{ id: BoardFilter; label: string }>
            ).map((opt) => {
              const active = filter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFilter(opt.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-paper text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Range jump buttons */}
            <div className="flex items-center gap-1 overflow-x-auto">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: '1-100', label: '1–100' },
                  { id: '101-200', label: '101–200' },
                  { id: '201-300', label: '201–300' },
                  { id: '301-365', label: '301–365' },
                ] as Array<{ id: RangePreset; label: string }>
              ).map((r) => {
                const active = range === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRange(r.id)}
                    className={`px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-ledger-soft text-ledger font-medium'
                        : 'text-ink-muted hover:text-ink hover:bg-parchment/70'
                    }`}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>

            {/* View mode toggle */}
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-parchment">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Detailed grid view"
                aria-pressed={viewMode === 'grid'}
                className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-paper text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('map')}
                aria-label="Compact year map view"
                aria-pressed={viewMode === 'map'}
                className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                  viewMode === 'map'
                    ? 'bg-paper text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <Grid3X3 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {numbersToShow.length === 0 ? (
          <div className="rounded-xl border border-rule bg-parchment/35 py-14 px-6 text-center">
            <p className="font-serif text-xl text-ink mb-2">
              {filter === 'saved'
                ? 'No saved numbers in this range yet'
                : 'Every number in this range is saved'}
            </p>
            <p className="text-sm text-ink-muted mb-5">
              {filter === 'saved'
                ? 'Pick any open amount on the board to record your deposit.'
                : 'Remarkable discipline—switch to another range or view your completed entries.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setFilter('all');
                setRange('all');
              }}
              className="px-4 py-2 rounded-lg border border-rule-strong bg-paper hover:bg-parchment text-sm font-medium text-ink transition-colors cursor-pointer"
            >
              Show All 365
            </button>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-2">
            {numbersToShow.map((num) => {
              const deposit = ledger.deposits[String(num)];
              const isSaved = Boolean(deposit);
              const isHighlighted = highlightedNumber === num;

              return (
                <button
                  key={num}
                  type="button"
                  onMouseEnter={() => setFocusedNumber(num)}
                  onFocus={() => setFocusedNumber(num)}
                  onClick={() => handleTileClick(num)}
                  aria-label={
                    isSaved
                      ? `Saved ${formatBdt(num)} on ${formatShortDate(deposit.depositDate)}`
                      : isTodayDone
                        ? `Preview ${formatBdt(num)}, open tomorrow`
                        : `Select ${formatBdt(num)} to deposit`
                  }
                  className={`relative h-13 sm:h-14 rounded-lg border font-mono tabular-nums text-sm transition-all duration-150 flex flex-col items-center justify-center cursor-pointer ${
                    isSaved
                      ? 'bg-ledger border-ledger text-[#FBF8F3] hover:bg-ledger-hover'
                      : isHighlighted
                        ? 'bg-brass-soft border-brass text-ink ring-1 ring-brass/40'
                        : isTodayDone
                          ? 'bg-paper/75 border-rule text-ink-muted hover:border-rule-strong hover:text-ink'
                          : 'bg-white/75 border-rule text-ink hover:border-ledger hover:bg-ledger-soft/50 hover:-translate-y-[1px]'
                  }`}
                >
                  <span className="font-medium leading-none">{num}</span>
                  {isSaved ? (
                    <span className="mt-1 inline-flex items-center gap-0.5 text-[10px] text-[#FBF8F3]/85">
                      <Check className="w-2.5 h-2.5" strokeWidth={2.5} />
                      <span>Locked</span>
                    </span>
                  ) : (
                    <span className="mt-1 text-[10px] text-ink-muted leading-none">৳{num}</span>
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-rule bg-paper p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-ink-muted mb-4">
              <span>Year Mosaic · Hover or tap any cell to inspect</span>
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-[3px] bg-parchment-deep border border-rule inline-block" />
                  Available
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-[3px] bg-ledger inline-block" />
                  Saved & Locked
                </span>
              </div>
            </div>
            <div className="grid grid-cols-12 sm:grid-cols-20 lg:grid-cols-[repeat(25,minmax(0,1fr))] gap-1.5">
              {numbersToShow.map((num) => {
                const isSaved = Boolean(ledger.deposits[String(num)]);
                const isHighlighted = highlightedNumber === num;
                return (
                  <button
                    key={num}
                    type="button"
                    onMouseEnter={() => setFocusedNumber(num)}
                    onFocus={() => setFocusedNumber(num)}
                    onClick={() => handleTileClick(num)}
                    title={
                      isSaved
                        ? `৳${num} — Saved`
                        : `৳${num} — Available`
                    }
                    aria-label={isSaved ? `Saved ${formatBdt(num)}` : `Available ${formatBdt(num)}`}
                    className={`aspect-square rounded-[4px] border text-[10px] font-mono tabular-nums flex items-center justify-center transition-transform duration-150 hover:scale-110 cursor-pointer ${
                      isSaved
                        ? 'bg-ledger border-ledger text-[#FBF8F3]'
                        : isHighlighted
                          ? 'bg-brass-soft border-brass text-ink'
                          : 'bg-parchment/70 border-rule text-ink-muted hover:border-ledger hover:text-ink'
                    }`}
                  >
                    {isSaved ? <Check className="w-2.5 h-2.5" strokeWidth={2.5} /> : num}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
