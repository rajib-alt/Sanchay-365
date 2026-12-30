import { Component, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, AlertCircle, X, RefreshCw } from 'lucide-react';
import type { AuthSession, LedgerDocument, NavTab, SyncState } from './types/ledger';
import { LoginScreen } from './components/LoginScreen';
import { Header } from './components/Header';
import { SummaryStrip } from './components/SummaryStrip';
import { BoardView } from './components/BoardView';
import { ProgressView } from './components/ProgressView';
import { HistoryView } from './components/HistoryView';
import { ConfirmSlipModal } from './components/ConfirmSlipModal';
import { ReceiptModal } from './components/ReceiptModal';
import { AccountModal } from './components/AccountModal';
import { formatBdt, getLocalDateKey } from './lib/format';
import {
  commitDeposit,
  computeStats,
  createEmptyLedger,
  getChronologicalDeposits,
  mergeLedgers,
} from './lib/ledger';
import {
  findLedgerGist,
  GitHubApiError,
  loadLedgerGistMeta,
  readLedgerFromGist,
  saveLedgerToGist,
  verifyGitHubToken,
} from './lib/github';
import {
  clearStoredSession,
  loadCachedLedger,
  loadLastSyncedAt,
  loadStoredSession,
  saveCachedLedger,
  saveLastSyncedAt,
  saveStoredSession,
} from './lib/storage';

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen paper-grain flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-xl border border-rule-strong bg-paper p-8 text-center">
            <h1 className="font-serif text-2xl font-medium text-ink mb-2">
              Something went wrong
            </h1>
            <p className="text-sm text-ink-secondary mb-6 leading-relaxed">
              Your saved ledger entries remain intact. Reload the page to reopen your book.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="h-10 px-5 rounded-lg bg-ledger hover:bg-ledger-hover text-[#FBF8F3] text-sm font-medium transition-colors cursor-pointer"
            >
              Reload Sanchay 365
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function SanchayApp() {
  const [session, setSession] = useState<AuthSession | null>(() => loadStoredSession());
  const [ledger, setLedger] = useState<LedgerDocument>(() => {
    const existing = loadStoredSession();
    if (existing) {
      return loadCachedLedger(existing.login) ?? createEmptyLedger();
    }
    return createEmptyLedger();
  });
  const [activeTab, setActiveTab] = useState<NavTab>('board');
  const [todayKey, setTodayKey] = useState<string>(() => getLocalDateKey());

  const [connecting, setConnecting] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const [syncState, setSyncState] = useState<SyncState>('idle');
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(() => {
    const existing = loadStoredSession();
    return existing ? loadLastSyncedAt(existing.login) : null;
  });

  const [confirmAmount, setConfirmAmount] = useState<number | null>(null);
  const [submittingDeposit, setSubmittingDeposit] = useState(false);
  const [receiptAmount, setReceiptAmount] = useState<number | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const initialSyncDoneRef = useRef<string | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 4200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Keep today's local date key fresh if the tab stays open across midnight.
  useEffect(() => {
    const refreshDate = () => {
      const next = getLocalDateKey();
      setTodayKey((prev) => (prev !== next ? next : prev));
    };
    window.addEventListener('focus', refreshDate);
    document.addEventListener('visibilitychange', refreshDate);
    return () => {
      window.removeEventListener('focus', refreshDate);
      document.removeEventListener('visibilitychange', refreshDate);
    };
  }, []);

  const persistSessionUpdate = useCallback((nextSession: AuthSession) => {
    setSession(nextSession);
    saveStoredSession(nextSession);
  }, []);

  const pullAndMergeGist = useCallback(
    async (
      currentSession: AuthSession,
      localLedger: LedgerDocument,
      pushIfNewer: boolean
    ): Promise<void> => {
      setSyncState('syncing');
      setSyncMessage(null);
      try {
        let meta = null;
        if (currentSession.gistId) {
          try {
            meta = await loadLedgerGistMeta(currentSession.token, currentSession.gistId);
          } catch (err) {
            if (err instanceof GitHubApiError && err.status === 404) {
              meta = await findLedgerGist(currentSession.token);
            } else {
              throw err;
            }
          }
        } else {
          meta = await findLedgerGist(currentSession.token);
        }

        let merged = localLedger;
        let nextGistId = currentSession.gistId;
        let nextGistUrl = currentSession.gistUrl;

        if (meta) {
          nextGistId = meta.id;
          nextGistUrl = meta.htmlUrl;
          const remote = await readLedgerFromGist(currentSession.token, meta);
          merged = mergeLedgers(localLedger, remote);

          const localCount = Object.keys(localLedger.deposits).length;
          const remoteCount = Object.keys(remote.deposits).length;
          const mergedCount = Object.keys(merged.deposits).length;

          setLedger(merged);
          saveCachedLedger(currentSession.login, merged);

          if (pushIfNewer && (mergedCount > remoteCount || localCount > remoteCount)) {
            const saved = await saveLedgerToGist(currentSession.token, merged, nextGistId);
            nextGistId = saved.gistId;
            nextGistUrl = saved.gistUrl;
            saveLastSyncedAt(currentSession.login, saved.savedAt);
            setLastSyncedAt(saved.savedAt);
          } else {
            const nowIso = new Date().toISOString();
            saveLastSyncedAt(currentSession.login, nowIso);
            setLastSyncedAt(nowIso);
          }
        } else if (pushIfNewer) {
          const saved = await saveLedgerToGist(currentSession.token, merged, null);
          nextGistId = saved.gistId;
          nextGistUrl = saved.gistUrl;
          saveLastSyncedAt(currentSession.login, saved.savedAt);
          setLastSyncedAt(saved.savedAt);
        }

        if (
          nextGistId !== currentSession.gistId ||
          nextGistUrl !== currentSession.gistUrl
        ) {
          persistSessionUpdate({
            ...currentSession,
            gistId: nextGistId,
            gistUrl: nextGistUrl,
          });
        }

        setSyncState('synced');
        setSyncMessage('All saved entries match your private GitHub Gist.');
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Could not sync with GitHub right now.';
        setSyncState('error');
        setSyncMessage(message);
      }
    },
    [persistSessionUpdate]
  );

  // Run one quiet background sync when restoring an existing session on load.
  useEffect(() => {
    if (!session) {
      initialSyncDoneRef.current = null;
      return;
    }
    if (initialSyncDoneRef.current === session.login) return;
    initialSyncDoneRef.current = session.login;
    const cached = loadCachedLedger(session.login) ?? createEmptyLedger();
    void pullAndMergeGist(session, cached, false);
  }, [session, pullAndMergeGist]);

  const handleConnect = async (rawToken: string, remember: boolean) => {
    setConnecting(true);
    setLoginError(null);
    try {
      const user = await verifyGitHubToken(rawToken);
      const gistMeta = await findLedgerGist(rawToken);

      const cached = loadCachedLedger(user.login) ?? createEmptyLedger();
      let merged = cached;

      if (gistMeta) {
        const remote = await readLedgerFromGist(rawToken, gistMeta);
        merged = mergeLedgers(cached, remote);
      }

      const nextSession: AuthSession = {
        token: rawToken,
        login: user.login,
        name: user.name,
        avatarUrl: user.avatarUrl,
        profileUrl: user.profileUrl,
        gistId: gistMeta?.id ?? null,
        gistUrl: gistMeta?.htmlUrl ?? null,
        remember,
      };

      initialSyncDoneRef.current = user.login;
      saveStoredSession(nextSession);
      saveCachedLedger(user.login, merged);

      const nowIso = new Date().toISOString();
      if (gistMeta) {
        saveLastSyncedAt(user.login, nowIso);
        setLastSyncedAt(nowIso);
        setSyncState('synced');
        setSyncMessage('Loaded your private GitHub Gist ledger.');
      } else {
        setLastSyncedAt(null);
        setSyncState('idle');
        setSyncMessage(null);
      }

      setLedger(merged);
      setSession(nextSession);
      setActiveTab('board');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to sign in with this token. Please try again.';
      setLoginError(msg);
    } finally {
      setConnecting(false);
    }
  };

  const handleSignOut = () => {
    clearStoredSession();
    initialSyncDoneRef.current = null;
    setAccountOpen(false);
    setConfirmAmount(null);
    setReceiptAmount(null);
    setSession(null);
    setLoginError(null);
    setSyncState('idle');
    setSyncMessage(null);
  };

  const handleConfirmDeposit = async (amount: number, note: string) => {
    if (!session) return;
    setSubmittingDeposit(true);
    try {
      const updated = commitDeposit(ledger, amount, note, todayKey);
      setLedger(updated);
      saveCachedLedger(session.login, updated);
      setConfirmAmount(null);

      setSyncState('syncing');
      try {
        const saved = await saveLedgerToGist(session.token, updated, session.gistId);
        persistSessionUpdate({
          ...session,
          gistId: saved.gistId,
          gistUrl: saved.gistUrl,
        });
        saveLastSyncedAt(session.login, saved.savedAt);
        setLastSyncedAt(saved.savedAt);
        setSyncState('synced');
        setSyncMessage('All saved entries match your private GitHub Gist.');
        showToast('success', `${formatBdt(amount)} locked and saved to your private Gist.`);
      } catch (syncErr) {
        const reason =
          syncErr instanceof Error
            ? syncErr.message
            : 'Saved locally, waiting to sync to GitHub.';
        setSyncState('error');
        setSyncMessage(reason);
        showToast(
          'error',
          `${formatBdt(amount)} locked locally, but GitHub sync failed. Retry from Account.`
        );
      }
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Could not lock this deposit.'
      );
    } finally {
      setSubmittingDeposit(false);
    }
  };

  const handleSyncNow = async () => {
    if (!session) return;
    await pullAndMergeGist(session, ledger, true);
  };

  const handleImportLedger = async (imported: LedgerDocument) => {
    if (!session) return;
    const merged = mergeLedgers(ledger, imported);
    setLedger(merged);
    saveCachedLedger(session.login, merged);
    await pullAndMergeGist(session, merged, true);
    showToast('success', 'Backup merged and saved.');
  };

  const stats = useMemo(() => computeStats(ledger, todayKey), [ledger, todayKey]);
  const chronologicalEntries = useMemo(() => getChronologicalDeposits(ledger), [ledger]);
  const receiptEntry = useMemo(
    () =>
      receiptAmount !== null
        ? chronologicalEntries.find((e) => e.amount === receiptAmount) ?? null
        : null,
    [chronologicalEntries, receiptAmount]
  );

  if (!session) {
    return (
      <LoginScreen
        onConnect={handleConnect}
        error={loginError}
        connecting={connecting}
      />
    );
  }

  return (
    <div className="min-h-screen paper-grain flex flex-col">
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        session={session}
        onOpenAccount={() => setAccountOpen(true)}
      />

      <SummaryStrip stats={stats} />

      <main className="flex-1 w-full max-w-[1180px] mx-auto px-4 sm:px-8 py-8 sm:py-10">
        {activeTab === 'board' && (
          <BoardView
            ledger={ledger}
            stats={stats}
            onRequestConfirm={(amt) => setConfirmAmount(amt)}
            onOpenReceipt={(amt) => setReceiptAmount(amt)}
          />
        )}

        {activeTab === 'progress' && (
          <ProgressView
            ledger={ledger}
            stats={stats}
            onGoToBoard={() => setActiveTab('board')}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            entries={chronologicalEntries}
            todayKey={todayKey}
            onSelectEntry={(amt) => setReceiptAmount(amt)}
            onGoToBoard={() => setActiveTab('board')}
          />
        )}
      </main>

      <footer className="border-t border-rule mt-10">
        <div className="max-w-[1180px] mx-auto px-4 sm:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-ink-muted">
          <span>Sanchay 365 · Personal BDT savings ledger stored in your private GitHub Gist</span>
          <div className="flex items-center gap-4">
            {syncState === 'error' ? (
              <button
                type="button"
                onClick={handleSyncNow}
                className="text-danger hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Retry sync</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAccountOpen(true)}
                className="hover:text-ink transition-colors cursor-pointer"
              >
                Account & Backups
              </button>
            )}
          </div>
        </div>
      </footer>

      <ConfirmSlipModal
        amount={confirmAmount}
        stats={stats}
        submitting={submittingDeposit}
        onCancel={() => {
          if (!submittingDeposit) setConfirmAmount(null);
        }}
        onConfirm={handleConfirmDeposit}
      />

      <ReceiptModal
        deposit={receiptEntry}
        onClose={() => setReceiptAmount(null)}
      />

      <AccountModal
        open={accountOpen}
        session={session}
        ledger={ledger}
        syncState={syncState}
        syncMessage={syncMessage}
        lastSyncedAt={lastSyncedAt}
        todayKey={todayKey}
        onClose={() => setAccountOpen(false)}
        onSyncNow={handleSyncNow}
        onImportLedger={handleImportLedger}
        onSignOut={handleSignOut}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 max-w-sm rounded-lg border px-4 py-3 shadow-lg flex items-start gap-2.5 text-sm animate-ledger-in ${
            toast.type === 'error'
              ? 'bg-danger-soft border-danger/30 text-danger'
              : 'bg-ledger border-ledger text-[#FBF8F3]'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span className="leading-snug flex-1">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="opacity-75 hover:opacity-100 transition-opacity cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <SanchayApp />
    </AppErrorBoundary>
  );
}
