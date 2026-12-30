import type { AuthSession, LedgerDocument } from '../types/ledger';
import { normalizeLedger } from './ledger';

const SESSION_KEY = 'sanchay365_session_v1';

function cacheKeyFor(login: string): string {
  return `sanchay365_ledger_${login.toLowerCase()}`;
}

function syncMetaKeyFor(login: string): string {
  return `sanchay365_lastsync_${login.toLowerCase()}`;
}

export function loadStoredSession(): AuthSession | null {
  try {
    const localRaw = localStorage.getItem(SESSION_KEY);
    if (localRaw) {
      const parsed = JSON.parse(localRaw) as AuthSession;
      if (parsed?.token && parsed?.login) return parsed;
    }
    const sessionRaw = sessionStorage.getItem(SESSION_KEY);
    if (sessionRaw) {
      const parsed = JSON.parse(sessionRaw) as AuthSession;
      if (parsed?.token && parsed?.login) return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

export function saveStoredSession(session: AuthSession): void {
  try {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    const store = session.remember ? localStorage : sessionStorage;
    store.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearStoredSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore
  }
}

export function loadCachedLedger(login: string): LedgerDocument | null {
  try {
    const raw = localStorage.getItem(cacheKeyFor(login));
    if (!raw) return null;
    return normalizeLedger(JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

export function saveCachedLedger(login: string, ledger: LedgerDocument): void {
  try {
    localStorage.setItem(cacheKeyFor(login), JSON.stringify(ledger));
  } catch {
    // Ignore
  }
}

export function loadLastSyncedAt(login: string): string | null {
  try {
    return localStorage.getItem(syncMetaKeyFor(login));
  } catch {
    return null;
  }
}

export function saveLastSyncedAt(login: string, iso: string): void {
  try {
    localStorage.setItem(syncMetaKeyFor(login), iso);
  } catch {
    // Ignore
  }
}
