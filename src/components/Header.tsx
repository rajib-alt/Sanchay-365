import type { AuthSession, NavTab } from '../types/ledger';

interface HeaderProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  session: AuthSession;
  onOpenAccount: () => void;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string }> = [
  { id: 'board', label: 'Board' },
  { id: 'progress', label: 'Progress' },
  { id: 'history', label: 'History' },
];

export function Header({ activeTab, onSelectTab, session, onOpenAccount }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-paper/95 backdrop-blur-sm border-b border-rule">
      <div className="max-w-[1180px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single text wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('board')}
          className="font-serif text-xl font-semibold tracking-tight text-ink whitespace-nowrap shrink-0 cursor-pointer hover:text-ledger transition-colors"
        >
          Sanchay 365
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav aria-label="Main navigation" className="flex items-center gap-5 sm:gap-8">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative h-16 inline-flex items-center text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  isActive ? 'text-ledger' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute inset-x-0 bottom-0 h-[2px] bg-ledger" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action button (Account & Sync) */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenAccount}
            className="h-9 px-3 sm:px-3.5 rounded-lg border border-rule-strong bg-paper hover:bg-parchment text-sm font-medium text-ink transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {session.avatarUrl ? (
              <img
                src={session.avatarUrl}
                alt={`${session.login} avatar`}
                referrerPolicy="no-referrer"
                className="w-5 h-5 rounded-full object-cover border border-rule"
              />
            ) : (
              <span className="w-5 h-5 rounded-full bg-parchment-deep text-[11px] font-mono font-medium flex items-center justify-center text-ink">
                {session.login.charAt(0).toUpperCase()}
              </span>
            )}
            <span className="hidden sm:inline max-w-[120px] truncate">{session.login}</span>
            <span className="sm:hidden">Account</span>
          </button>
        </div>
      </div>
    </header>
  );
}
