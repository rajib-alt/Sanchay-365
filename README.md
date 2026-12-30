# Sanchay 365

A personal 365-day savings challenge web app in **BDT (৳)** styled as a warm cream paper ledger. Sign in with a GitHub Personal Access Token (`gist` scope only) to store and sync your savings privately inside your own **GitHub Gist**.

## Features

- **1–365 Daily Challenge (৳66,795 Goal)**: Pick any open amount from `৳1` to `৳365` in any order (non-chronological).
- **One Deposit Per Day**: Enforces a single deposit per calendar day with a confirmation slip before permanently locking each number.
- **365 Unique Inspirations**: Every single number from `1` to `365` carries its own distinct reflection.
- **Visual Progress**: Detailed `1–365` board, compact Year Map mosaic, interactive cumulative savings chart, bracket bars, and milestones.
- **History & Backups**: Searchable, sortable deposit history with one-click **CSV** export and **JSON** backup/restore.
- **GitHub Gist Storage**: Saves directly to a private `sanchay-365-ledger.json` Gist in your GitHub account—no backend server or database required.

## Creating a GitHub Token

1. Visit **GitHub → Settings → Developer settings → Personal access tokens → Tokens (classic)**.
2. Click **Generate new token (classic)**.
3. Check only the **`gist`** scope (no `repo` access needed).
4. Copy the generated token and paste it into Sanchay 365.

## Hosting on GitHub Pages

1. Push this repository to GitHub.
2. Run `npm install && npm run build` (or configure a GitHub Actions workflow to build and deploy `dist/`).
3. In **Repository Settings → Pages**, serve from the built `dist/` branch/artifact. Because the Vite config uses `base: './'`, all assets load cleanly on any subpath.
