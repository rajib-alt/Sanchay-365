import type {
  BracketStat,
  CumulativePoint,
  DailyLockEntry,
  DepositEntry,
  DepositWithMeta,
  LedgerDocument,
  LedgerStats,
  MilestoneItem,
} from '../types/ledger';
import { getInspiration } from '../data/inspirations';
import { formatBdt, formatShortDate } from './format';

export const TOTAL_DAYS = 365;
export const TOTAL_GOAL = (TOTAL_DAYS * (TOTAL_DAYS + 1)) / 2; // 66,795
export const MAX_NOTE_LENGTH = 160;
export const LEDGER_SCHEMA_VERSION = 1;
export const LEDGER_FILENAME = 'sanchay-365-ledger.json';

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function createEmptyLedger(): LedgerDocument {
  return {
    version: LEDGER_SCHEMA_VERSION,
    currency: 'BDT',
    startedAt: null,
    updatedAt: new Date().toISOString(),
    deposits: {},
    dailyLocks: {},
  };
}

export function isValidAmount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= TOTAL_DAYS;
}

export function isValidDateKey(value: unknown): value is string {
  return typeof value === 'string' && DATE_KEY_PATTERN.test(value);
}

/**
 * Normalizes and validates an untrusted JSON payload (from Gist or file import).
 */
export function normalizeLedger(raw: unknown): LedgerDocument | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Record<string, unknown>;
  const rawDeposits = candidate.deposits;
  if (!rawDeposits || typeof rawDeposits !== 'object') return null;

  const deposits: Record<string, DepositEntry> = {};
  const dailyLocks: Record<string, DailyLockEntry> = {};

  for (const [key, value] of Object.entries(rawDeposits as Record<string, unknown>)) {
    if (!value || typeof value !== 'object') continue;
    const entry = value as Record<string, unknown>;
    const amount = Number(entry.amount);
    if (!isValidAmount(amount) || String(amount) !== key) continue;
    const depositDate = isValidDateKey(entry.depositDate) ? entry.depositDate : null;
    if (!depositDate) continue;

    const note = typeof entry.note === 'string' ? entry.note.slice(0, MAX_NOTE_LENGTH).trim() : '';
    const createdAt =
      typeof entry.createdAt === 'string' && !Number.isNaN(Date.parse(entry.createdAt))
        ? entry.createdAt
        : `${depositDate}T12:00:00.000Z`;

    deposits[String(amount)] = { amount, depositDate, note, createdAt };
  }

  // Rebuild dailyLocks deterministically, preserving earliest deposit per date.
  const sortedEntries = Object.values(deposits).sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt)
  );
  for (const entry of sortedEntries) {
    if (!dailyLocks[entry.depositDate]) {
      dailyLocks[entry.depositDate] = {
        amount: entry.amount,
        createdAt: entry.createdAt,
      };
    }
  }

  // Preserve any valid explicit dailyLocks if present without contradicting deposits.
  if (candidate.dailyLocks && typeof candidate.dailyLocks === 'object') {
    for (const [dateKey, value] of Object.entries(candidate.dailyLocks as Record<string, unknown>)) {
      if (!isValidDateKey(dateKey) || dailyLocks[dateKey]) continue;
      if (!value || typeof value !== 'object') continue;
      const lock = value as Record<string, unknown>;
      const amount = Number(lock.amount);
      if (!isValidAmount(amount)) continue;
      if (deposits[String(amount)]) {
        dailyLocks[dateKey] = {
          amount,
          createdAt:
            typeof lock.createdAt === 'string'
              ? lock.createdAt
              : `${dateKey}T12:00:00.000Z`,
        };
      }
    }
  }

  const allDates = Object.values(deposits)
    .map((d) => d.depositDate)
    .sort();

  const updatedAt =
    typeof candidate.updatedAt === 'string' && !Number.isNaN(Date.parse(candidate.updatedAt))
      ? candidate.updatedAt
      : new Date().toISOString();

  return {
    version: LEDGER_SCHEMA_VERSION,
    currency: 'BDT',
    startedAt: allDates.length > 0 ? allDates[0] : null,
    updatedAt,
    deposits,
    dailyLocks,
  };
}

/**
 * Conflict-safe union merge: locked numbers are NEVER dropped or unlocked.
 * If both copies contain the same number, the earlier recorded entry wins.
 */
export function mergeLedgers(local: LedgerDocument, remote: LedgerDocument): LedgerDocument {
  const deposits: Record<string, DepositEntry> = {};
  const allKeys = new Set([...Object.keys(local.deposits), ...Object.keys(remote.deposits)]);

  for (const key of allKeys) {
    const a = local.deposits[key];
    const b = remote.deposits[key];
    if (a && !b) {
      deposits[key] = a;
    } else if (!a && b) {
      deposits[key] = b;
    } else if (a && b) {
      deposits[key] = a.createdAt.localeCompare(b.createdAt) <= 0 ? a : b;
    }
  }

  const dailyLocks: Record<string, DailyLockEntry> = {};
  const sorted = Object.values(deposits).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const entry of sorted) {
    if (!dailyLocks[entry.depositDate]) {
      dailyLocks[entry.depositDate] = {
        amount: entry.amount,
        createdAt: entry.createdAt,
      };
    }
  }

  const allDates = Object.values(deposits)
    .map((d) => d.depositDate)
    .sort();

  const localTs = Date.parse(local.updatedAt) || 0;
  const remoteTs = Date.parse(remote.updatedAt) || 0;

  return {
    version: LEDGER_SCHEMA_VERSION,
    currency: 'BDT',
    startedAt: allDates.length > 0 ? allDates[0] : null,
    updatedAt: new Date(Math.max(localTs, remoteTs, Date.now())).toISOString(),
    deposits,
    dailyLocks,
  };
}

export function validateDepositCandidate(
  ledger: LedgerDocument,
  amount: number,
  todayKey: string
): { valid: true } | { valid: false; reason: string } {
  if (!Number.isInteger(amount) || amount < 1 || amount > TOTAL_DAYS) {
    return { valid: false, reason: 'Please enter a whole number between 1 and 365.' };
  }
  const existing = ledger.deposits[String(amount)];
  if (existing) {
    return {
      valid: false,
      reason: `${formatBdt(amount)} is already locked from ${formatShortDate(existing.depositDate)}.`,
    };
  }
  const todayLock = ledger.dailyLocks[todayKey];
  if (todayLock) {
    return {
      valid: false,
      reason: `Today's deposit (${formatBdt(todayLock.amount)}) is already saved. Your next deposit opens tomorrow.`,
    };
  }
  return { valid: true };
}

export function commitDeposit(
  ledger: LedgerDocument,
  amount: number,
  note: string,
  todayKey: string
): LedgerDocument {
  const check = validateDepositCandidate(ledger, amount, todayKey);
  if (!check.valid) {
    throw new Error(check.reason);
  }
  const nowIso = new Date().toISOString();
  const cleanNote = note.trim().slice(0, MAX_NOTE_LENGTH);

  return {
    version: LEDGER_SCHEMA_VERSION,
    currency: 'BDT',
    startedAt: ledger.startedAt ?? todayKey,
    updatedAt: nowIso,
    deposits: {
      ...ledger.deposits,
      [String(amount)]: {
        amount,
        depositDate: todayKey,
        note: cleanNote,
        createdAt: nowIso,
      },
    },
    dailyLocks: {
      ...ledger.dailyLocks,
      [todayKey]: {
        amount,
        createdAt: nowIso,
      },
    },
  };
}

export function getChronologicalDeposits(ledger: LedgerDocument): DepositWithMeta[] {
  const sorted = Object.values(ledger.deposits).sort((a, b) => {
    const byDate = a.depositDate.localeCompare(b.depositDate);
    if (byDate !== 0) return byDate;
    return a.createdAt.localeCompare(b.createdAt);
  });
  return sorted.map((entry, idx) => ({
    ...entry,
    entryIndex: idx + 1,
    inspiration: getInspiration(entry.amount),
  }));
}

function addDays(dateKey: string, delta: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d + delta);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

function computeStreaks(uniqueSortedDates: string[], todayKey: string): {
  currentStreak: number;
  longestStreak: number;
} {
  if (uniqueSortedDates.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  let longest = 1;
  let run = 1;
  for (let i = 1; i < uniqueSortedDates.length; i++) {
    if (addDays(uniqueSortedDates[i - 1], 1) === uniqueSortedDates[i]) {
      run += 1;
      if (run > longest) longest = run;
    } else {
      run = 1;
    }
  }

  const dateSet = new Set(uniqueSortedDates);
  let cursor = dateSet.has(todayKey)
    ? todayKey
    : dateSet.has(addDays(todayKey, -1))
      ? addDays(todayKey, -1)
      : null;

  let current = 0;
  while (cursor && dateSet.has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }

  return { currentStreak: current, longestStreak: longest };
}

export function computeStats(ledger: LedgerDocument, todayKey: string): LedgerStats {
  const entries = Object.values(ledger.deposits);
  const savedCount = entries.length;
  const remainingCount = TOTAL_DAYS - savedCount;
  const savedTotal = entries.reduce((sum, e) => sum + e.amount, 0);
  const remainingTotal = TOTAL_GOAL - savedTotal;
  const uniqueDates = Array.from(new Set(entries.map((e) => e.depositDate))).sort();
  const { currentStreak, longestStreak } = computeStreaks(uniqueDates, todayKey);
  const amounts = entries.map((e) => e.amount);

  return {
    savedCount,
    remainingCount,
    savedTotal,
    remainingTotal,
    completionPct: (savedCount / TOTAL_DAYS) * 100,
    valuePct: (savedTotal / TOTAL_GOAL) * 100,
    todayKey,
    todayLockedAmount: ledger.dailyLocks[todayKey]?.amount ?? null,
    currentStreak,
    longestStreak,
    averageDeposit: savedCount > 0 ? Math.round(savedTotal / savedCount) : 0,
    highestDeposit: amounts.length > 0 ? Math.max(...amounts) : null,
    lowestDeposit: amounts.length > 0 ? Math.min(...amounts) : null,
  };
}

export function buildBracketStats(ledger: LedgerDocument): BracketStat[] {
  const ranges = [
    { id: '1-50', label: '৳1 – ৳50', min: 1, max: 50 },
    { id: '51-100', label: '৳51 – ৳100', min: 51, max: 100 },
    { id: '101-200', label: '৳101 – ৳200', min: 101, max: 200 },
    { id: '201-300', label: '৳201 – ৳300', min: 201, max: 300 },
    { id: '301-365', label: '৳301 – ৳365', min: 301, max: 365 },
  ];

  return ranges.map((r) => {
    let savedCount = 0;
    let savedValue = 0;
    let totalValue = 0;
    for (let n = r.min; n <= r.max; n++) {
      totalValue += n;
      if (ledger.deposits[String(n)]) {
        savedCount += 1;
        savedValue += n;
      }
    }
    const totalCount = r.max - r.min + 1;
    return {
      ...r,
      savedCount,
      totalCount,
      savedValue,
      totalValue,
      pct: (savedCount / totalCount) * 100,
    };
  });
}

export function buildMilestones(stats: LedgerStats): MilestoneItem[] {
  const halfwayValue = Math.ceil(TOTAL_GOAL / 2); // 33,398
  return [
    {
      id: 'first-deposit',
      title: 'First Deposit',
      targetText: '1 day saved',
      achieved: stats.savedCount >= 1,
      progressPct: Math.min(100, (stats.savedCount / 1) * 100),
      detail: stats.savedCount >= 1 ? 'Your ledger is underway.' : 'Lock any number to open your book.',
    },
    {
      id: 'month-one',
      title: 'First Month Habit',
      targetText: '30 days saved',
      achieved: stats.savedCount >= 30,
      progressPct: Math.min(100, (stats.savedCount / 30) * 100),
      detail: `${Math.min(stats.savedCount, 30)} of 30 entries completed.`,
    },
    {
      id: 'hundred-days',
      title: 'One Hundred Marks',
      targetText: '100 days saved',
      achieved: stats.savedCount >= 100,
      progressPct: Math.min(100, (stats.savedCount / 100) * 100),
      detail: `${Math.min(stats.savedCount, 100)} of 100 entries completed.`,
    },
    {
      id: 'halfway-days',
      title: 'Halfway by Days',
      targetText: '183 days saved',
      achieved: stats.savedCount >= 183,
      progressPct: Math.min(100, (stats.savedCount / 183) * 100),
      detail: `${Math.min(stats.savedCount, 183)} of 183 entries completed.`,
    },
    {
      id: 'halfway-value',
      title: 'Halfway by Value',
      targetText: formatBdt(halfwayValue),
      achieved: stats.savedTotal >= halfwayValue,
      progressPct: Math.min(100, (stats.savedTotal / halfwayValue) * 100),
      detail: `${formatBdt(Math.min(stats.savedTotal, halfwayValue))} of ${formatBdt(halfwayValue)} saved.`,
    },
    {
      id: 'complete',
      title: 'Full Year Ledger',
      targetText: `365 days · ${formatBdt(TOTAL_GOAL)}`,
      achieved: stats.savedCount >= TOTAL_DAYS,
      progressPct: Math.min(100, (stats.savedCount / TOTAL_DAYS) * 100),
      detail:
        stats.savedCount >= TOTAL_DAYS
          ? 'Every single number from 1 to 365 is locked.'
          : `${stats.remainingCount} days remaining.`,
    },
  ];
}

export function buildCumulativeSeries(ledger: LedgerDocument): CumulativePoint[] {
  const ordered = getChronologicalDeposits(ledger);
  let running = 0;
  const avgDailyPace = TOTAL_GOAL / TOTAL_DAYS;

  return ordered.map((entry, idx) => {
    running += entry.amount;
    const dayNumber = idx + 1;
    return {
      date: entry.depositDate,
      dayNumber,
      depositAmount: entry.amount,
      cumulative: running,
      idealCumulative: Math.round(avgDailyPace * dayNumber),
    };
  });
}

export function getRandomAvailableNumber(ledger: LedgerDocument): number | null {
  const open: number[] = [];
  for (let n = 1; n <= TOTAL_DAYS; n++) {
    if (!ledger.deposits[String(n)]) {
      open.push(n);
    }
  }
  if (open.length === 0) return null;
  return open[Math.floor(Math.random() * open.length)];
}
