import type { LedgerDocument } from '../types/ledger';
import { createEmptyLedger, LEDGER_FILENAME, normalizeLedger } from './ledger';

const GITHUB_API = 'https://api.github.com';
const GIST_DESCRIPTION = 'Sanchay 365 — Private Savings Ledger (do not make public)';

export class GitHubApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'GitHubApiError';
    this.status = status;
  }
}

export interface GitHubUserInfo {
  login: string;
  name: string | null;
  avatarUrl: string;
  profileUrl: string;
}

export interface RemoteGistMeta {
  id: string;
  htmlUrl: string;
  rawUrl: string | null;
  content: string | null;
  truncated: boolean;
}

function authHeaders(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token.trim()}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

async function parseErrorMessage(response: Response): Promise<string> {
  if (response.status === 401) {
    return 'GitHub rejected this token. Check that it is valid and not expired.';
  }
  if (response.status === 403) {
    const remaining = response.headers.get('x-ratelimit-remaining');
    if (remaining === '0') {
      return 'GitHub API rate limit reached. Please wait a few minutes and try again.';
    }
    return 'This token does not have permission to read and write gists. Enable the "gist" scope (or Gists: Read and write) and try again.';
  }
  if (response.status === 404) {
    return 'The requested GitHub resource was not found or your token cannot access it.';
  }
  try {
    const body = (await response.json()) as { message?: string };
    if (body?.message) return `GitHub API error: ${body.message}`;
  } catch {
    // Ignore non-JSON error body
  }
  return `GitHub request failed (${response.status}). Please try again.`;
}

export async function verifyGitHubToken(rawToken: string): Promise<GitHubUserInfo> {
  const token = rawToken.trim();
  if (!token) {
    throw new GitHubApiError('Please paste your GitHub Personal Access Token.', 0);
  }

  let res: Response;
  try {
    res = await fetch(`${GITHUB_API}/user`, {
      method: 'GET',
      headers: authHeaders(token),
    });
  } catch {
    throw new GitHubApiError(
      'Unable to reach GitHub right now. Check your internet connection and try again.',
      0
    );
  }

  if (!res.ok) {
    throw new GitHubApiError(await parseErrorMessage(res), res.status);
  }

  const scopesHeader = res.headers.get('x-oauth-scopes');
  // Classic tokens send x-oauth-scopes; fine-grained tokens omit it (verified via /gists call).
  if (scopesHeader !== null) {
    const scopes = scopesHeader
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (scopes.length > 0 && !scopes.includes('gist')) {
      throw new GitHubApiError(
        'This classic token is missing the "gist" scope. Create a token with "gist" enabled so your private ledger can be saved.',
        403
      );
    }
  }

  const data = (await res.json()) as {
    login?: string;
    name?: string | null;
    avatar_url?: string;
    html_url?: string;
  };

  if (!data.login) {
    throw new GitHubApiError('Unexpected response from GitHub. Please try again.', 500);
  }

  return {
    login: data.login,
    name: data.name ?? null,
    avatarUrl: data.avatar_url ?? '',
    profileUrl: data.html_url ?? `https://github.com/${data.login}`,
  };
}

interface GistListItem {
  id: string;
  public: boolean;
  html_url: string;
  files?: Record<string, { filename?: string; raw_url?: string }>;
}

/**
 * Finds the user's private sanchay-365-ledger.json gist.
 * Also confirms the token can access the gists endpoint.
 */
export async function findLedgerGist(rawToken: string): Promise<RemoteGistMeta | null> {
  const token = rawToken.trim();
  for (let page = 1; page <= 3; page++) {
    let res: Response;
    try {
      res = await fetch(`${GITHUB_API}/gists?per_page=100&page=${page}`, {
        method: 'GET',
        headers: authHeaders(token),
        cache: 'no-store',
      });
    } catch {
      throw new GitHubApiError(
        'Could not check your GitHub Gists. Check your internet connection and try again.',
        0
      );
    }

    if (!res.ok) {
      throw new GitHubApiError(await parseErrorMessage(res), res.status);
    }

    const list = (await res.json()) as GistListItem[];
    if (!Array.isArray(list) || list.length === 0) {
      break;
    }

    const match = list.find(
      (gist) => gist.public === false && gist.files && Boolean(gist.files[LEDGER_FILENAME])
    );

    if (match) {
      return loadLedgerGistMeta(token, match.id);
    }

    if (list.length < 100) {
      break;
    }
  }

  return null;
}

export async function loadLedgerGistMeta(
  rawToken: string,
  gistId: string
): Promise<RemoteGistMeta> {
  const token = rawToken.trim();
  let res: Response;
  try {
    res = await fetch(`${GITHUB_API}/gists/${encodeURIComponent(gistId)}`, {
      method: 'GET',
      headers: authHeaders(token),
      cache: 'no-store',
    });
  } catch {
    throw new GitHubApiError(
      'Unable to load your private Gist. Check your internet connection.',
      0
    );
  }

  if (!res.ok) {
    throw new GitHubApiError(await parseErrorMessage(res), res.status);
  }

  const data = (await res.json()) as {
    id: string;
    html_url: string;
    files?: Record<string, { content?: string; raw_url?: string; truncated?: boolean }>;
  };

  const file = data.files?.[LEDGER_FILENAME];
  return {
    id: data.id,
    htmlUrl: data.html_url,
    rawUrl: file?.raw_url ?? null,
    content: file?.content ?? null,
    truncated: Boolean(file?.truncated),
  };
}

export async function readLedgerFromGist(
  token: string,
  meta: RemoteGistMeta
): Promise<LedgerDocument> {
  let rawText = meta.content;

  if ((meta.truncated || rawText === null) && meta.rawUrl) {
    const rawRes = await fetch(meta.rawUrl, { cache: 'no-store' });
    if (!rawRes.ok) {
      throw new GitHubApiError('Could not download ledger file content from GitHub Gist.', rawRes.status);
    }
    rawText = await rawRes.text();
  }

  if (!rawText) {
    return createEmptyLedger();
  }

  try {
    const parsed = JSON.parse(rawText) as unknown;
    return normalizeLedger(parsed) ?? createEmptyLedger();
  } catch {
    throw new GitHubApiError(
      'Your saved Gist file could not be read as valid JSON. Please check it on GitHub or restore a backup.',
      0
    );
  }
}

export async function saveLedgerToGist(
  rawToken: string,
  ledger: LedgerDocument,
  existingGistId: string | null
): Promise<{ gistId: string; gistUrl: string; savedAt: string }> {
  const token = rawToken.trim();
  const payload = {
    description: GIST_DESCRIPTION,
    public: false,
    files: {
      [LEDGER_FILENAME]: {
        content: JSON.stringify(ledger, null, 2),
      },
    },
  };

  const endpoint = existingGistId
    ? `${GITHUB_API}/gists/${encodeURIComponent(existingGistId)}`
    : `${GITHUB_API}/gists`;

  const method = existingGistId ? 'PATCH' : 'POST';

  let res: Response;
  try {
    res = await fetch(endpoint, {
      method,
      headers: {
        ...authHeaders(token),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new GitHubApiError(
      'Saved locally, but could not reach GitHub to sync right now.',
      0
    );
  }

  // If the stored gist was deleted externally, recreate a fresh private gist automatically.
  if (res.status === 404 && existingGistId) {
    return saveLedgerToGist(token, ledger, null);
  }

  if (!res.ok) {
    throw new GitHubApiError(await parseErrorMessage(res), res.status);
  }

  const data = (await res.json()) as { id: string; html_url: string };
  return {
    gistId: data.id,
    gistUrl: data.html_url,
    savedAt: new Date().toISOString(),
  };
}
