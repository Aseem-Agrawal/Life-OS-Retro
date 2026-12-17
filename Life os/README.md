# LIFE OS // RETRO-77

A dark 1970s analog & cartoon-retro personal operating system built with React, TypeScript, Tailwind CSS, Node.js, SQLite (`node:sqlite`), and **Netlify Functions + Netlify Blobs**.

Track daily tasks, time-blocked schedules, streaks, **Random Thoughts**, skills & subjects with nested topics/sub-topics, workouts, and Indian + general meal calories & macros—with optional Gemini/OpenAI AI assistance, Google Calendar sync, mechanical Web Audio SFX, and mobile PWA support.

---

## Features

- **`01 // OVERVIEW`** — Analog VU mission gauges, 7-day trend charts, focus metrics, and quick status telemetry across productivity, study, habits, and nutrition.
- **`02 // DAILY PLANNER`** — Priority to-do list, time-block schedule, daily habit streaks, AI daily plan generation, Google Calendar iCal/OAuth sync + `.ics` export, and a universal **Random Thoughts** notepad.
- **`03 // STUDY & SKILLS`** — Openable skill & subject workspaces with nested **Topics → Sub-Topics**, Pomodoro/session timer, AI syllabus roadmap & sub-topic breakdown, and logged study hours.
- **`04 // FITNESS & CAL`** — Workout & cardio tracker (with "Copy Previous Workout" and AI workout splits), water & weight metrics, and **AI-first Indian & home-cooked meal calorie/macro lookup** (rotis, parathas, dal, paneer, sabzi, biryani, dosas, etc. with offline Indian macro table fallback).
- **Retro Cockpit Controls** — `Ctrl+K` Command Palette, mechanical Web Audio SFX toggle (`SFX`/`MUTE`), `API HUB` settings modal (Gemini / OpenAI-compatible keys, nutrition/macro targets, Google Calendar settings), `RESET 0` confirmation reset, full JSON backup export, and optional `APP_PASSWORD` passcode lock screen.
- **Dual Storage Backends**
  - **Netlify Cloud Mode (`netlify/functions/api.mjs`)**: Uses `@netlify/blobs` (`lifeos` store) so PC and phone sync 24/7 with zero external database setup.
  - **Local / Self-Hosted Mode (`server/index.js`)**: Uses Node's built-in `node:sqlite` (`./data/lifeos.db`).

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, Lucide Icons, PWA manifest (`public/manifest.webmanifest`)
- **Backend / API:** Shared Web-standard API router (`server/apiHandler.js`) used by both `server/index.js` (`node:http`) and `netlify/functions/api.mjs` (Netlify Functions v2)
- **Persistence:** `node:sqlite` (local/Docker) & `@netlify/blobs` (Netlify)

---

## Quick Start (Local)

Requires **Node.js `>= 22.5.0`** (for `node:sqlite`) and **pnpm**.

```bash
pnpm install
pnpm run dev
```

Or build and run the unified production server locally:

```bash
pnpm run build
pnpm start
```

Open `http://localhost:3001` (API + built frontend) or `http://localhost:5173` during Vite dev.

### Available Scripts

| Script | Description |
| --- | --- |
| `pnpm run dev` | Starts Node API watcher (`:3001`) + Vite dev server |
| `pnpm run dev:server` | Starts only `node --watch server/index.js` |
| `pnpm run dev:client` | Starts only the Vite client |
| `pnpm run build` | Builds frontend bundle into `dist/` |
| `pnpm start` | Runs `node server/index.js` (serves API + `dist/`) |
| `pnpm run mobile` | Starts local server + tunnel for phone testing ([scripts/mobile-sync.sh](scripts/mobile-sync.sh)) |

---

## Deploy to Netlify (Free, Recommended for PC + Mobile Sync)

This repository includes [netlify.toml](netlify.toml) and [netlify/functions/api.mjs](netlify/functions/api.mjs) pre-configured for Netlify's free tier using **Netlify Blobs**:

1. Push this repository to GitHub.
2. In [app.netlify.com](https://app.netlify.com), choose **Add new site → Import an existing project** and select your repo.
3. Netlify automatically detects [netlify.toml](netlify.toml) (`pnpm run build`, publish `dist`, functions `netlify/functions`).
4. Add environment variables in **Site configuration → Environment variables**:
   - `APP_PASSWORD` — *(Recommended)* Passcode to lock your personal Life OS
   - `GEMINI_API_KEY` — *(Optional)* Gemini API key (or configure inside the in-app **API HUB**)
   - `OPENAI_API_KEY` — *(Optional)* OpenAI-compatible API key
5. Deploy! Open your `https://<site>.netlify.app` URL on both desktop and mobile and install it via **Add to Home Screen**.

See [DEPLOY.md](DEPLOY.md) for Netlify CLI steps as well as **Cloudflare Tunnel**, **Docker**, **Fly.io**, and **Render** options.

---

## Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No | Local HTTP server port (default `3001`) |
| `DATA_DIR` | No | Directory for local SQLite DB `lifeos.db` (default `./data`) |
| `APP_PASSWORD` | No | Enables cookie-authenticated lock screen across all `/api/*` routes |
| `SESSION_SECRET` | No | HMAC secret for session cookies (defaults to hash of `APP_PASSWORD`) |
| `GEMINI_API_KEY` | No | Server-side Gemini API key (can also be saved in **API HUB**) |
| `OPENAI_API_KEY` | No | Server-side OpenAI API key (can also be saved in **API HUB**) |
| `USDA_API_KEY` | No | Optional nutrition API key setting |

---

## Project Structure

```text
├── netlify/
│   └── functions/api.mjs      # Netlify Functions v2 entrypoint (Blobs backend)
├── netlify.toml               # Build, function bundler, and /api/* redirects
├── public/                    # PWA icon & manifest
├── scripts/mobile-sync.sh     # Local tunnel helper for mobile access
├── server/
│   ├── apiHandler.js          # Shared API router, auth, AI & nutrition lookup
│   ├── blobsStore.js          # @netlify/blobs storage adapter
│   ├── sqliteStore.js         # node:sqlite storage adapter
│   ├── db.js                  # SQLite schema & initialization
│   ├── seedData.js            # Initial workspace seed & defaults
│   └── index.js               # Local Node HTTP + static server
├── src/
│   ├── components/            # RetroPrimitives, ApiHubModal, CommandPalette, ResetModal, LockScreen
│   ├── pages/                 # OverviewPage, DailyPlannerPage, StudyPage, FitnessPage
│   ├── api.ts                 # Typed frontend API client
│   ├── types.ts               # Shared TypeScript interfaces
│   └── App.tsx                # Main shell, header cockpit & tab navigation
├── DEPLOY.md                  # Cloud & mobile deployment guide
├── Dockerfile / fly.toml / render.yaml
└── package.json
```
