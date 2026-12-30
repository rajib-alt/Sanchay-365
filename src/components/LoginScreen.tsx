import { FormEvent, useState } from 'react';
import { Eye, EyeOff, ChevronDown, ChevronUp, Loader2, ArrowRight, KeyRound, BookOpen } from 'lucide-react';
import ledgerCoverImg from '../assets/images/login_ledger_cover_1798614040857.jpg';
import { formatBdt } from '../lib/format';
import { TOTAL_DAYS, TOTAL_GOAL } from '../lib/ledger';

interface LoginScreenProps {
  onConnect: (token: string, remember: boolean) => Promise<void>;
  error: string | null;
  connecting: boolean;
}

export function LoginScreen({ onConnect, error, connecting }: LoginScreenProps) {
  const [token, setToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [remember, setRemember] = useState(true);
  const [showGuide, setShowGuide] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token.trim() || connecting) return;
    await onConnect(token.trim(), remember);
  };

  return (
    <div className="min-h-screen paper-grain flex flex-col">
      <header className="w-full max-w-[1160px] mx-auto px-6 sm:px-8 h-16 flex items-center justify-between border-b border-rule">
        <span className="font-serif text-xl font-semibold tracking-tight text-ink whitespace-nowrap shrink-0">
          Sanchay 365
        </span>
        <span className="text-xs text-ink-muted whitespace-nowrap shrink-0 hidden sm:inline">
          Personal Savings Ledger · BDT (৳)
        </span>
      </header>

      <main className="flex-1 w-full max-w-[1160px] mx-auto px-6 sm:px-8 py-10 sm:py-14 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          {/* Editorial visual column */}
          <div className="lg:col-span-6 flex flex-col">
            <div className="relative flex-1 min-h-[300px] lg:min-h-[540px] rounded-xl overflow-hidden border border-rule bg-parchment">
              {!imgFailed ? (
                <img
                  src={ledgerCoverImg}
                  alt="Warm cream cloth-bound savings ledger notebook with brass and forest green fountain pen in morning light"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover object-center"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-10 text-center bg-parchment">
                  <BookOpen className="w-10 h-10 text-ledger/70 mb-4" strokeWidth={1.5} />
                  <p className="font-serif text-2xl text-ink mb-2">Sanchay 365</p>
                  <p className="text-sm text-ink-muted max-w-xs">
                    One thoughtful deposit every day, recorded permanently inside your private ledger.
                  </p>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1F1D1A]/80 via-[#1F1D1A]/40 to-transparent p-6 sm:p-8 text-[#FBF8F3]">
                <p className="text-xs tracking-wide text-[#FBF8F3]/80 mb-1.5">
                  365-Day Challenge · {formatBdt(1)} to {formatBdt(TOTAL_DAYS)}
                </p>
                <p className="font-serif text-xl sm:text-2xl leading-snug font-medium">
                  Save one unique number a day in any order toward {formatBdt(TOTAL_GOAL)}.
                </p>
              </div>
            </div>
          </div>

          {/* Token sign-in column */}
          <div className="lg:col-span-6 flex flex-col justify-center">
            <div className="max-w-md w-full mx-auto lg:mx-0">
              <p className="text-xs text-ink-muted mb-3">
                Private GitHub Gist Storage · No OAuth Required
              </p>
              <h1 className="font-serif text-4xl sm:text-[42px] font-medium leading-[1.12] tracking-tight text-ink mb-4">
                Open your daily savings ledger
              </h1>
              <p className="text-[15px] leading-relaxed text-ink-secondary mb-8">
                Sign in with a GitHub Personal Access Token using only the{' '}
                <span className="font-mono text-[13px] text-ink">gist</span> scope. Your progress
                saves inside a private Gist belonging strictly to your GitHub account.
              </p>

              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label
                    htmlFor="github-token"
                    className="block text-sm font-medium text-ink mb-2"
                  >
                    GitHub Personal Access Token
                  </label>
                  <div className="relative">
                    <div className="pointer-events-none absolute inset-y-0 left-0 pl-3.5 flex items-center text-ink-muted">
                      <KeyRound className="w-4 h-4" />
                    </div>
                    <input
                      id="github-token"
                      type={showToken ? 'text' : 'password'}
                      value={token}
                      onChange={(e) => setToken(e.target.value)}
                      placeholder="ghp_... or github_pat_..."
                      autoComplete="off"
                      spellCheck={false}
                      disabled={connecting}
                      className="w-full h-11 pl-10 pr-11 rounded-lg border border-rule-strong bg-white/80 font-mono text-sm text-ink placeholder:text-ink-muted/60 focus:border-ledger focus:bg-white transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowToken((prev) => !prev)}
                      aria-label={showToken ? 'Hide token' : 'Show token'}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-ink-muted hover:text-ink transition-colors"
                    >
                      {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <label className="flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    disabled={connecting}
                    className="w-4 h-4 rounded border-rule-strong accent-ledger cursor-pointer"
                  />
                  <span className="text-sm text-ink-secondary">
                    Remember token on this browser until I sign out
                  </span>
                </label>

                {error && (
                  <div
                    role="alert"
                    className="rounded-lg border border-danger/25 bg-danger-soft px-4 py-3 text-sm text-danger leading-relaxed"
                  >
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={!token.trim() || connecting}
                  className="w-full h-11 px-5 rounded-lg bg-ledger text-[#FBF8F3] text-sm font-medium hover:bg-ledger-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  {connecting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Verifying token and loading ledger...</span>
                    </>
                  ) : (
                    <>
                      <span>Unlock My Ledger</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>

              <div className="mt-7 pt-6 border-t border-rule">
                <button
                  type="button"
                  onClick={() => setShowGuide((prev) => !prev)}
                  className="w-full flex items-center justify-between text-sm font-medium text-ink-secondary hover:text-ink transition-colors cursor-pointer"
                  aria-expanded={showGuide}
                >
                  <span>How to create a gist-only token</span>
                  {showGuide ? (
                    <ChevronUp className="w-4 h-4 text-ink-muted" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-ink-muted" />
                  )}
                </button>

                {showGuide && (
                  <ol className="mt-4 space-y-2.5 text-sm text-ink-secondary leading-relaxed list-decimal list-inside animate-ledger-in">
                    <li>
                      Open{' '}
                      <a
                        href="https://github.com/settings/tokens/new?scopes=gist&description=Sanchay%20365%20Ledger"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-ledger underline underline-offset-2 hover:text-ledger-hover"
                      >
                        GitHub Token Settings
                      </a>{' '}
                      (classic token).
                    </li>
                    <li>
                      Keep only the <span className="font-mono text-[13px] text-ink">gist</span>{' '}
                      checkbox enabled—no repository permissions are needed.
                    </li>
                    <li>
                      Generate the token, paste it above, and click <strong>Unlock My Ledger</strong>.
                    </li>
                  </ol>
                )}
              </div>

              <div className="mt-6 flex items-center justify-between text-xs text-ink-muted font-mono tabular-nums pt-4 border-t border-rule/70">
                <span>1–365 numbers</span>
                <span aria-hidden="true">·</span>
                <span>1 deposit / day</span>
                <span aria-hidden="true">·</span>
                <span>{formatBdt(TOTAL_GOAL)} goal</span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
