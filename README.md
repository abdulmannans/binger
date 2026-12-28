# BingeWatcher

Personal movie and series library. Search titles, pin them to lists, rate them, and leave notes. Posters and IMDb ratings come from TMDB + OMDb. Your data lives in a local SQLite file (no Google account).

## Setup

1. Copy `.env.example` to `.env`.
2. Create a [TMDB](https://www.themoviedb.org/settings/api) API key and an [OMDb](https://www.omdbapi.com/apikey.aspx) key.
3. Set `INVITE_CODE` (needed to register) and a `SESSION_SECRET` of at least 32 characters.

SQLite creates `data/bingewatcher.db` on first request. No database signup.

```bash
npm install
npm run dev
```

Open http://localhost:3000 for the product landing, register with the invite code, then browse Discover at `/discover` and build lists.

If you later host on Netlify, do **not** use the SQLite file. Create a free [Turso](https://turso.tech) database and set these in **Site configuration → Environment variables**, then redeploy:

- `DATABASE_URL` — `libsql://....turso.io`
- `DATABASE_AUTH_TOKEN` — the Turso token (required)
- `TMDB_API_KEY`
- `INVITE_CODE`
- `SESSION_SECRET` — at least 32 characters

`DATABASE_URL` without `DATABASE_AUTH_TOKEN` will fail with a server error on register.

## Stack

Nuxt + Vue 3 + Tailwind + SQLite (libSQL). Auth is email + bcrypt and an httpOnly session cookie.

## Smart picks and history

Discover filters movies, series and anime by genre. In Smart picks, swipe the poster or use the arrow keys to pass for 30 days or save to the selected list. Auto-list previews up to five picks. Ratings, saved titles, passes and imported history shape the next batch.

In Smart picks → Import history, paste a copied selection from Crunchyroll History in Brave or enter one title per line. Crunchyroll loads a window of episodes at a time, so copy in overlapping sections. Repeated titles are deduplicated. Review the TMDB matches and choose Import selected. Each account gets a separate editable history list with watch status left unset. This is a one-time import per selection. No Crunchyroll credentials or browser extension are required.

Run `npm test` on Node 22+ for integration checks with a temporary SQLite database and a simulated catalogue. Run `npm run build` for the normal production output.
