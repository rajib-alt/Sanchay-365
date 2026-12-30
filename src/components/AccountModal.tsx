import { ChangeEvent, useEffect, useRef, useState } from 'react';
import {
  X,
  RefreshCw,
  ExternalLink,
  Download,
  Upload,
  LogOut,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import type { AuthSession, LedgerDocument, SyncState } from '../types/ledger';
import { downloadLedgerJson, formatRelativeTime } from '../lib/format';
import { normalizeLedger } from '../lib/ledger';

interface AccountModalProps {
  open: boolean;
  session: AuthSession;
  ledger: LedgerDocument;
  syncState: SyncState;
  syncMessage: string | null;
  lastSyncedAt: string | null;
  todayKey: string;
  onClose: () => void;
  onSyncNow: () => Promise<void>;
  onImportLedger: (imported: LedgerDocument) => Promise<void>;
  onSignOut: () => void;
}

export function AccountModal({
  open,
  session,
  ledger,
  syncState,
  syncMessage,
  lastSyncedAt,
  todayKey,
  onClose,
  onSyncNow,
  onImportLedger,
  onSignOut,
}: AccountModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importFeedback, setImportFeedback] = useState<{
    type: 'ok' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    setImportFeedback(null);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    setImportFeedback(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const normalized = normalizeLedger(parsed);
      if (!normalized) {
        setImportFeedback({
          type: 'error',
          text: 'This file is not a valid Sanchay 365 backup JSON.',
        });
        return;
      }
      await onImportLedger(normalized);
      setImportFeedback({
        type: 'ok',
        text: 'Backup merged cleanly. Locked numbers were preserved.',
      });
    } catch {
      setImportFeedback({
        type: 'error',
        text: 'Could not read that JSON file. Please choose an unmodified backup.',
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1F1D1A]/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl border border-rule-strong bg-paper shadow-xl overflow-hidden animate-ledger-in"
      >
        <div className="px-6 pt-5 pb-4 border-b border-rule flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {session.avatarUrl ? (
              <img
                src={session.avatarUrl}
                alt={`${session.login} avatar`}
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-full object-cover border border-rule shrink-0"
              />
            ) : (
              <span className="w-10 h-10 rounded-full bg-parchment-deep flex items-center justify-center font-mono font-medium text-ink shrink-0">
                {session.login.charAt(0).toUpperCase()}
              </span>
            )}
            <div className="min-w-0">
              <h2 id="account-modal-title" className="font-serif text-xl font-medium text-ink truncate">
                {session.name || session.login}
              </h2>
              <p className="text-xs text-ink-muted font-mono truncate">@{session.login}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account panel"
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-parchment transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-6">
          {/* Private GitHub Gist sync section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-ink">Private GitHub Gist Sync</h3>
              <span className="text-xs text-ink-muted font-mono">
                {syncState === 'syncing'
                  ? 'Syncing...'
                  : formatRelativeTime(lastSyncedAt)}
              </span>
            </div>

            {syncMessage && (
              <div
                className={`rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed flex items-start gap-2 ${
                  syncState === 'error'
                    ? 'border-danger/25 bg-danger-soft text-danger'
                    : 'border-ledger/20 bg-ledger-soft/70 text-ledger'
                }`}
              >
                {syncState === 'error' ? (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{syncMessage}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onSyncNow}
                disabled={syncState === 'syncing'}
                className="h-9 px-3.5 rounded-lg bg-ledger hover:bg-ledger-hover text-[#FBF8F3] text-sm font-medium inline-flex items-center gap-1.5 transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {syncState === 'syncing' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>Sync Now</span>
              </button>

              {session.gistUrl && (
                <a
                  href={session.gistUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-9 px-3.5 rounded-lg border border-rule-strong bg-paper hover:bg-parchment text-sm font-medium text-ink inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <span>View Private Gist</span>
                  <ExternalLink className="w-3.5 h-3.5 text-ink-muted" />
                </a>
              )}
            </div>

            {!session.gistId && (
              <p className="text-xs text-ink-muted leading-relaxed">
                Your private <span className="font-mono">sanchay-365-ledger.json</span> Gist will
                be created automatically when you lock your first deposit or click Sync Now.
              </p>
            )}
          </div>

          {/* Portable Backup section */}
          <div className="pt-5 border-t border-rule space-y-3">
            <h3 className="text-sm font-medium text-ink">Portable Backup</h3>
            <p className="text-xs text-ink-muted leading-relaxed">
              Keep an offline copy of your ledger anytime. Importing merges deposits safely without
              ever unlocking saved numbers.
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => downloadLedgerJson(ledger, todayKey)}
                className="h-9 px-3.5 rounded-lg border border-rule-strong bg-paper hover:bg-parchment text-sm font-medium text-ink inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export JSON</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="h-9 px-3.5 rounded-lg border border-rule-strong bg-paper hover:bg-parchment text-sm font-medium text-ink inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import JSON</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            {importFeedback && (
              <p
                className={`text-xs ${
                  importFeedback.type === 'error' ? 'text-danger' : 'text-ledger'
                }`}
              >
                {importFeedback.text}
              </p>
            )}
          </div>
        </div>

        <div className="px-6 py-4 bg-parchment/55 border-t border-rule flex items-center justify-between">
          <button
            type="button"
            onClick={onSignOut}
            className="h-9 px-3.5 rounded-lg text-sm font-medium text-danger hover:bg-danger-soft inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-lg border border-rule-strong bg-paper hover:bg-parchment text-sm font-medium text-ink transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
