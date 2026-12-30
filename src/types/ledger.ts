export interface DepositEntry {
  amount: number;
  depositDate: string; // YYYY-MM-DD (local date)
  note: string;
  createdAt: string; // ISO timestamp
}

export interface DailyLockEntry {
  amount: number;
  createdAt: string; // ISO timestamp
}

export interface LedgerDocument {
  version: number;
  currency: 'BDT';
  startedAt: string | null;
  updatedAt: string;
  deposits: Record<string, DepositEntry>;
  dailyLocks: Record<string, DailyLockEntry>;
}

export interface AuthSession {
  token: string;
  login: string;
  name: string | null;
  avatarUrl: string;
  profileUrl: string;
  gistId: string | null;
  gistUrl: string | null;
  remember: boolean;
}

export type SyncState = 'idle' | 'syncing' | 'synced' | 'error' | 'unsaved';

export type NavTab = 'board' | 'progress' | 'history';

export type BoardFilter = 'all' | 'available' | 'saved';

export type BoardViewMode = 'grid' | 'map';

export type RangePreset = 'all' | '1-100' | '101-200' | '201-300' | '301-365';

export type HistorySort = 'newest' | 'oldest' | 'highest' | 'lowest';

export interface InspirationItem {
  number: number;
  theme: string;
  quote: string;
}

export interface DepositWithMeta extends DepositEntry {
  entryIndex: number;
  inspiration: InspirationItem;
}

export interface LedgerStats {
  savedCount: number;
  remainingCount: number;
  savedTotal: number;
  remainingTotal: number;
  completionPct: number;
  valuePct: number;
  todayKey: string;
  todayLockedAmount: number | null;
  currentStreak: number;
  longestStreak: number;
  averageDeposit: number;
  highestDeposit: number | null;
  lowestDeposit: number | null;
}

export interface BracketStat {
  id: string;
  label: string;
  min: number;
  max: number;
  savedCount: number;
  totalCount: number;
  savedValue: number;
  totalValue: number;
  pct: number;
}

export interface MilestoneItem {
  id: string;
  title: string;
  targetText: string;
  achieved: boolean;
  progressPct: number;
  detail: string;
}

export interface CumulativePoint {
  date: string;
  dayNumber: number;
  depositAmount: number;
  cumulative: number;
  idealCumulative: number;
}
