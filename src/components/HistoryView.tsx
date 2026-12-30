import { useMemo, useState } from 'react';
import { Download, Search, ArrowRight } from 'lucide-react';
import type { DepositWithMeta, HistorySort } from '../types/ledger';
import {
  downloadDepositsCsv,
  formatBdt,
  formatMonthLabel,
  formatShortDate,
} from '../lib/format';

interface HistoryViewProps {
  entries: DepositWithMeta[];
  todayKey: string;
  onSelectEntry: (amount: number) => void;
  onGoToBoard: () => void;
}

export function HistoryView({
  entries,
  todayKey,
  onSelectEntry,
  onGoToBoard,
}: HistoryViewProps) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<HistorySort>('newest');
  const [monthFilter, setMonthFilter] = useState<string>('all');

  const availableMonths = useMemo(() => {
    const months = new Set<string>();
    for (const e of entries) {
      months.add(e.depositDate.slice(0, 7));
    }
    return Array.from(months).sort().reverse();
  }, [entries]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = entries.filter((e) => {
      if (monthFilter !== 'all' && !e.depositDate.startsWith(monthFilter)) {
        return false;
      }
      if (!q) return true;
      return (
        String(e.amount).includes(q) ||
        e.depositDate.includes(q) ||
        e.note.toLowerCase().includes(q) ||
        e.inspiration.quote.toLowerCase().includes(q) ||
        e.inspiration.theme.toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sort === 'newest') return b.entryIndex - a.entryIndex;
      if (sort === 'oldest') return a.entryIndex - b.entryIndex;
      if (sort === 'highest') return b.amount - a.amount;
      return a.amount - b.amount;
    });
    return sorted;
  }, [entries, monthFilter, query, sort]);

  const filteredTotal = useMemo(
    () => filteredRows.reduce((sum, r) => sum + r.amount, 0),
    [filteredRows]
  );

  if (entries.length === 0) {
    return (
      <div className="rounded-xl border border-rule bg-parchment/35 py-20 px-6 text-center animate-ledger-in">
        <h2 className="font-serif text-2xl font-medium text-ink mb-2">
          No deposits recorded yet
        </h2>
        <p className="text-sm text-ink-muted max-w-md mx-auto mb-6 leading-relaxed">
          Every amount you lock will appear here with its date, note, and unique daily inspiration—ready
          to search or export to CSV anytime.
        </p>
        <button
          type="button"
          onClick={onGoToBoard}
          className="h-10 px-5 rounded-lg bg-ledger hover:bg-ledger-hover text-[#FBF8F3] text-sm font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <span>Pick Your First Number</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-ledger-in">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-medium text-ink">Deposit History</h2>
          <p className="text-xs text-ink-muted font-mono tabular-nums mt-1">
            Showing {filteredRows.length} of {entries.length} entries · {formatBdt(filteredTotal)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:flex-initial sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search amount, note, quote"
              aria-label="Search deposit history"
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-rule-strong bg-white/80 text-sm text-ink placeholder:text-ink-muted/65 focus:border-ledger focus:bg-white transition-colors"
            />
          </div>

          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            aria-label="Filter by month"
            className="h-9 px-3 rounded-lg border border-rule-strong bg-paper text-sm text-ink cursor-pointer"
          >
            <option value="all">All months</option>
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {formatMonthLabel(m)}
              </option>
            ))}
          </select>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as HistorySort)}
            aria-label="Sort deposits"
            className="h-9 px-3 rounded-lg border border-rule-strong bg-paper text-sm text-ink cursor-pointer"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="highest">Highest amount</option>
            <option value="lowest">Lowest amount</option>
          </select>

          <button
            type="button"
            onClick={() => downloadDepositsCsv(filteredRows, todayKey)}
            className="h-9 px-3.5 rounded-lg border border-rule-strong bg-paper hover:bg-parchment text-sm font-medium text-ink inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="rounded-xl border border-rule bg-paper overflow-hidden">
        {filteredRows.length === 0 ? (
          <div className="py-12 px-6 text-center">
            <p className="text-sm text-ink-muted mb-3">No entries match your current filter.</p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setMonthFilter('all');
              }}
              className="text-sm text-ledger underline underline-offset-2 cursor-pointer"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-rule bg-parchment/55 text-xs font-medium text-ink-muted">
                  <th className="py-3 px-4 whitespace-nowrap">Entry</th>
                  <th className="py-3 px-4 whitespace-nowrap">Date</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Amount</th>
                  <th className="py-3 px-4 min-w-[260px]">Inspiration</th>
                  <th className="py-3 px-4 min-w-[160px]">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule text-sm">
                {filteredRows.map((row) => (
                  <tr
                    key={row.amount}
                    onClick={() => onSelectEntry(row.amount)}
                    className="hover:bg-parchment/45 transition-colors cursor-pointer"
                  >
                    <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-ink-muted whitespace-nowrap">
                      #{String(row.entryIndex).padStart(3, '0')}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-ink whitespace-nowrap">
                      {formatShortDate(row.depositDate)}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-sm font-medium text-ledger text-right whitespace-nowrap">
                      {formatBdt(row.amount)}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-ink font-serif italic text-[15px] leading-snug">
                        “{row.inspiration.quote}”
                      </p>
                      <p className="text-[11px] text-ink-muted mt-0.5">{row.inspiration.theme}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-ink-secondary">
                      {row.note || <span className="text-ink-muted">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
