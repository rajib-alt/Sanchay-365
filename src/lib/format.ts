import type { DepositWithMeta, LedgerDocument } from '../types/ledger';

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatBdt(amount: number): string {
  return `৳${Math.round(amount).toLocaleString('en-US')}`;
}

export function formatShortDate(dateKey: string): string {
  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return dateKey;
  }
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatMonthLabel(monthKey: string): string {
  const parts = monthKey.split('-').map(Number);
  if (parts.length !== 2 || parts.some((n) => Number.isNaN(n))) {
    return monthKey;
  }
  const dt = new Date(parts[0], parts[1] - 1, 1);
  return dt.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

export function formatRelativeTime(isoString: string | null): string {
  if (!isoString) return 'Not synced yet';
  const ts = Date.parse(isoString);
  if (Number.isNaN(ts)) return 'Unknown';
  const diffSec = Math.floor((Date.now() - ts) / 1000);
  if (diffSec < 15) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const dt = new Date(ts);
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes('"') || str.includes(',') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadDepositsCsv(rows: DepositWithMeta[], todayKey: string): void {
  const header = ['Entry #', 'Date', 'Amount (BDT)', 'Theme', 'Inspiration', 'Note'];
  const lines = [
    header.map(escapeCsvCell).join(','),
    ...rows.map((row) =>
      [
        row.entryIndex,
        row.depositDate,
        row.amount,
        row.inspiration.theme,
        row.inspiration.quote,
        row.note || '',
      ]
        .map(escapeCsvCell)
        .join(',')
    ),
  ];
  // UTF-8 BOM ensures Excel/Google Sheets open Bengali/BDT characters cleanly.
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], {
    type: 'text/csv;charset=utf-8;',
  });
  triggerDownload(blob, `sanchay-365-history-${todayKey}.csv`);
}

export function downloadLedgerJson(ledger: LedgerDocument, todayKey: string): void {
  const blob = new Blob([JSON.stringify(ledger, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  triggerDownload(blob, `sanchay-365-backup-${todayKey}.json`);
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
