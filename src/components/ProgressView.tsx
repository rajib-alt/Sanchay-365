import { useMemo, useState } from 'react';
import { Check, ArrowRight } from 'lucide-react';
import type { CumulativePoint, LedgerDocument, LedgerStats } from '../types/ledger';
import {
  buildBracketStats,
  buildCumulativeSeries,
  buildMilestones,
  TOTAL_DAYS,
  TOTAL_GOAL,
} from '../lib/ledger';
import { formatBdt, formatShortDate } from '../lib/format';

interface ProgressViewProps {
  ledger: LedgerDocument;
  stats: LedgerStats;
  onGoToBoard: () => void;
}

export function ProgressView({ ledger, stats, onGoToBoard }: ProgressViewProps) {
  const series = useMemo(() => buildCumulativeSeries(ledger), [ledger]);
  const brackets = useMemo(() => buildBracketStats(ledger), [ledger]);
  const milestones = useMemo(() => buildMilestones(stats), [stats]);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const chart = useMemo(() => {
    const width = 760;
    const height = 260;
    const padLeft = 58;
    const padRight = 22;
    const padTop = 20;
    const padBottom = 34;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const maxX = Math.max(series.length, 7);
    const maxActual = series.length > 0 ? series[series.length - 1].cumulative : 0;
    const maxIdeal = Math.round((TOTAL_GOAL / TOTAL_DAYS) * maxX);
    const maxY = Math.max(maxActual, maxIdeal, 500) * 1.12;

    const xOf = (dayNumber: number) => padLeft + (dayNumber / maxX) * plotW;
    const yOf = (val: number) => padTop + plotH - (val / maxY) * plotH;

    const points = series.map((pt) => ({
      ...pt,
      x: xOf(pt.dayNumber),
      y: yOf(pt.cumulative),
    }));

    const linePath =
      points.length > 0
        ? `M ${xOf(0)} ${yOf(0)} ` + points.map((p) => `L ${p.x} ${p.y}`).join(' ')
        : '';

    const areaPath =
      points.length > 0
        ? `${linePath} L ${points[points.length - 1].x} ${yOf(0)} L ${xOf(0)} ${yOf(0)} Z`
        : '';

    const idealPath = `M ${xOf(0)} ${yOf(0)} L ${xOf(maxX)} ${yOf(maxIdeal)}`;

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const value = Math.round((maxY * t) / 100) * 100;
      return { value, y: yOf(value) };
    });

    return { width, height, padLeft, padRight, padTop, padBottom, plotW, plotH, points, linePath, areaPath, idealPath, yTicks, maxX, xOf, yOf };
  }, [series]);

  const activePoint: CumulativePoint | null =
    hoverIdx !== null && series[hoverIdx]
      ? series[hoverIdx]
      : series.length > 0
        ? series[series.length - 1]
        : null;

  return (
    <div className="space-y-10 animate-ledger-in">
      {/* Header + Secondary Metrics */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-6 pb-8 border-b border-rule">
        <div>
          <p className="text-xs text-ink-muted mb-1">Current Streak</p>
          <p className="font-mono tabular-nums text-2xl font-medium text-ink">
            {stats.currentStreak} {stats.currentStreak === 1 ? 'day' : 'days'}
          </p>
        </div>
        <div>
          <p className="text-xs text-ink-muted mb-1">Longest Streak</p>
          <p className="font-mono tabular-nums text-2xl font-medium text-ink">
            {stats.longestStreak} {stats.longestStreak === 1 ? 'day' : 'days'}
          </p>
        </div>
        <div>
          <p className="text-xs text-ink-muted mb-1">Average Deposit</p>
          <p className="font-mono tabular-nums text-2xl font-medium text-ink">
            {stats.savedCount > 0 ? formatBdt(stats.averageDeposit) : '—'}
          </p>
        </div>
        <div>
          <p className="text-xs text-ink-muted mb-1">Highest Locked</p>
          <p className="font-mono tabular-nums text-2xl font-medium text-ink">
            {stats.highestDeposit !== null ? formatBdt(stats.highestDeposit) : '—'}
          </p>
        </div>
      </section>

      {/* Cumulative Curve Chart */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl font-medium text-ink">Cumulative Savings</h2>
            <p className="text-sm text-ink-muted mt-0.5">
              Actual BDT locked compared with a steady pace toward {formatBdt(TOTAL_GOAL)}.
            </p>
          </div>
          <div className="flex items-center gap-5 text-xs text-ink-muted">
            <span className="inline-flex items-center gap-2">
              <span className="w-4 h-[2px] bg-ledger inline-block" />
              Actual saved
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-4 border-t border-dashed border-ink-muted inline-block" />
              Steady pace
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-rule bg-paper p-4 sm:p-6">
          {series.length === 0 ? (
            <div className="py-12 text-center">
              <p className="font-serif text-xl text-ink mb-2">Your curve begins with Entry #1</p>
              <p className="text-sm text-ink-muted mb-5">
                Lock your first number on the board and watch your savings climb day by day.
              </p>
              <button
                type="button"
                onClick={onGoToBoard}
                className="h-9 px-4 rounded-lg bg-ledger text-[#FBF8F3] text-sm font-medium hover:bg-ledger-hover inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>Open Board</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 mb-2 border-b border-rule/70">
                <div className="text-sm text-ink-secondary">
                  {activePoint && (
                    <>
                      <span className="font-mono tabular-nums text-ink font-medium">
                        Entry #{activePoint.dayNumber}
                      </span>
                      <span className="mx-2 text-ink-muted">·</span>
                      <span>{formatShortDate(activePoint.date)}</span>
                      <span className="mx-2 text-ink-muted">·</span>
                      <span className="font-mono tabular-nums text-ledger">
                        +{formatBdt(activePoint.depositAmount)}
                      </span>
                    </>
                  )}
                </div>
                {activePoint && (
                  <div className="font-mono tabular-nums text-sm text-ink">
                    Total {formatBdt(activePoint.cumulative)}{' '}
                    <span className="text-ink-muted text-xs">
                      (pace {formatBdt(activePoint.idealCumulative)})
                    </span>
                  </div>
                )}
              </div>

              <div className="w-full overflow-x-auto">
                <svg
                  viewBox={`0 0 ${chart.width} ${chart.height}`}
                  className="w-full h-auto min-w-[460px]"
                  role="img"
                  aria-label="Cumulative savings line chart"
                >
                  {/* Grid lines */}
                  {chart.yTicks.map((tick) => (
                    <g key={tick.value}>
                      <line
                        x1={chart.padLeft}
                        x2={chart.width - chart.padRight}
                        y1={tick.y}
                        y2={tick.y}
                        stroke="#DDD5C7"
                        strokeWidth={1}
                      />
                      <text
                        x={chart.padLeft - 10}
                        y={tick.y + 4}
                        textAnchor="end"
                        className="fill-[#6B645B] text-[10px]"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {tick.value === 0 ? '৳0' : `৳${tick.value.toLocaleString('en-US')}`}
                      </text>
                    </g>
                  ))}

                  {/* Steady pace dashed line */}
                  <path
                    d={chart.idealPath}
                    fill="none"
                    stroke="#6B645B"
                    strokeWidth={1.5}
                    strokeDasharray="5 5"
                    opacity={0.6}
                  />

                  {/* Actual area fill */}
                  <path d={chart.areaPath} fill="#1B4D3E" opacity={0.09} />

                  {/* Actual line */}
                  <path
                    d={chart.linePath}
                    fill="none"
                    stroke="#1B4D3E"
                    strokeWidth={2.25}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* X axis baseline label */}
                  <text
                    x={chart.padLeft}
                    y={chart.height - 8}
                    className="fill-[#6B645B] text-[10px]"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    Start
                  </text>
                  <text
                    x={chart.width - chart.padRight}
                    y={chart.height - 8}
                    textAnchor="end"
                    className="fill-[#6B645B] text-[10px]"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    Day {chart.maxX}
                  </text>

                  {/* Interactive points */}
                  {chart.points.map((pt, idx) => {
                    const isActive =
                      hoverIdx === idx || (hoverIdx === null && idx === chart.points.length - 1);
                    return (
                      <g
                        key={pt.dayNumber}
                        onMouseEnter={() => setHoverIdx(idx)}
                        onMouseLeave={() => setHoverIdx(null)}
                        onFocus={() => setHoverIdx(idx)}
                        tabIndex={0}
                        className="cursor-pointer outline-none"
                      >
                        <circle cx={pt.x} cy={pt.y} r={10} fill="transparent" />
                        {(isActive || chart.points.length <= 45) && (
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={isActive ? 4.5 : 2.5}
                            fill={isActive ? '#1B4D3E' : '#FBF8F3'}
                            stroke="#1B4D3E"
                            strokeWidth={1.75}
                          />
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Brackets & Milestones Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Brackets */}
        <div className="lg:col-span-6 space-y-5">
          <div>
            <h2 className="font-serif text-2xl font-medium text-ink">By Amount Bracket</h2>
            <p className="text-sm text-ink-muted mt-0.5">
              See which savings bands you have already cleared.
            </p>
          </div>
          <div className="space-y-4">
            {brackets.map((b) => (
              <div key={b.id} className="pb-4 border-b border-rule/75 last:border-b-0">
                <div className="flex items-baseline justify-between gap-4 mb-2">
                  <span className="font-mono tabular-nums text-sm font-medium text-ink">
                    {b.label}
                  </span>
                  <span className="font-mono tabular-nums text-xs text-ink-muted">
                    {b.savedCount} / {b.totalCount} · {formatBdt(b.savedValue)}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-parchment-deep overflow-hidden">
                  <div
                    className="h-full rounded-full bg-ledger transition-all duration-300"
                    style={{ width: `${Math.max(b.pct, b.savedCount > 0 ? 1.5 : 0)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Milestones */}
        <div className="lg:col-span-6 space-y-5">
          <div>
            <h2 className="font-serif text-2xl font-medium text-ink">Milestones</h2>
            <p className="text-sm text-ink-muted mt-0.5">
              Quiet markers along the full 365-day walk.
            </p>
          </div>
          <div className="divide-y divide-rule border-y border-rule">
            {milestones.map((m) => (
              <div key={m.id} className="py-3.5 flex items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center border shrink-0 ${
                      m.achieved
                        ? 'bg-ledger border-ledger text-[#FBF8F3]'
                        : 'bg-paper border-rule-strong text-transparent'
                    }`}
                    aria-hidden="true"
                  >
                    <Check className="w-3 h-3" strokeWidth={2.5} />
                  </span>
                  <div>
                    <p
                      className={`text-sm font-medium ${
                        m.achieved ? 'text-ink' : 'text-ink-secondary'
                      }`}
                    >
                      {m.title}
                    </p>
                    <p className="text-xs text-ink-muted mt-0.5">{m.detail}</p>
                  </div>
                </div>
                <span
                  className={`font-mono tabular-nums text-xs whitespace-nowrap shrink-0 ${
                    m.achieved ? 'text-brass font-medium' : 'text-ink-muted'
                  }`}
                >
                  {m.achieved ? 'Reached' : m.targetText}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
