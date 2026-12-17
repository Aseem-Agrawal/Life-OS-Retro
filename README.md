<div align="center">

<img src="public/icon.svg" alt="LIFE OS // RETRO-77 Icon" width="84" />

# LIFE OS // RETRO-77

**An Analog & Cartoon-Retro Personal Operating System for Daily Planning, Deep Study, Habits, Random Thoughts, and Indian + Fitness Nutrition.**

![React](https://img.shields.io/badge/React-19-14151B?style=for-the-badge&logo=react&logoColor=FCAB20)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-14151B?style=for-the-badge&logo=typescript&logoColor=59AC99)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-14151B?style=for-the-badge&logo=tailwindcss&logoColor=F56438)
![Node.js](https://img.shields.io/badge/Node.js-22.5%2B-14151B?style=for-the-badge&logo=nodedotjs&logoColor=59AC99)
![Netlify Ready](https://img.shields.io/badge/Netlify-Functions_%2B_Blobs-14151B?style=for-the-badge&logo=netlify&logoColor=59AC99)
![SQLite](https://img.shields.io/badge/Local-node%3Asqlite-14151B?style=for-the-badge&logo=sqlite&logoColor=FCAB20)

<br />

<img src="docs/screenshots/overview.png" alt="LIFE OS RETRO-77 Overview Dashboard" width="100%" />

</div>

---

## Highlights

- **1970s Analog Cockpit UI** — Dark charcoal (`#14151B`), slate panels (`#1B1F2B`), hard ink borders (`#090A0F`), warm retro palette (`#F56438`, `#FCAB20`, `#59AC99`, `#E7363C`), `Space Grotesk` + `Space Mono`, VU gauges, and toggleable Web Audio mechanical SFX.
- **Sync Anywhere (PC + Mobile)** — Deploy free on **Netlify** using **Netlify Functions v2 + Netlify Blobs** so desktop and phone share the same live data 24/7, or run locally on your own machine with **SQLite** (`node:sqlite`).
- **AI-Powered Where It Counts** — Plug in your **Gemini** or **OpenAI-compatible** API key in the in-app **API HUB** (or run offline with built-in deterministic estimators) for daily scheduling, study syllabus/sub-topic generation, workout splits, and Indian meal macro lookups.
- **Zero-Friction Controls** — Instant `Ctrl+K` Command Palette, `RESET 0` confirmation reset, full JSON backup download, PWA mobile install support, and optional `APP_PASSWORD` passcode lock screen.

---

## Screenshots

<table>
  <tr>
    <td width="50%" valign="top">
      <strong>01 // OVERVIEW</strong><br />
      <sub>Analog VU mission score gauge, local chronometer, daily planner & study telemetry, and Random Thoughts preview.</sub>
      <br /><br />
      <img src="docs/screenshots/overview.png" alt="01 Overview Dashboard" />
    </td>
    <td width="50%" valign="top">
      <strong>02 // DAILY PLANNER</strong><br />
      <sub>Priority to-do ledger, time-block schedule, Google Calendar iCal/OAuth sync, habit punch-cards, and Random Thoughts notepad.</sub>
      <br /><br />
      <img src="docs/screenshots/planner.png" alt="02 Daily Planner" />
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>03 // STUDY & SKILLS</strong><br />
      <sub>Openable skill & subject workspaces with nested Topics &rarr; Sub-Topics, AI roadmap generator, and Analog Focus Tape Deck timer.</sub>
      <br /><br />
      <img src="docs/screenshots/study.png" alt="03 Study and Skills Workspace" />
    </td>
    <td width="50%" valign="top">
      <strong>04 // FITNESS & CAL</strong><br />
      <sub>Calorie, macro & hydration gauges, AI-first Indian & home-meal search (roti, dal, paneer, dosa, biryani), strength splits & cardio log.</sub>
      <br /><br />
      <img src="docs/screenshots/fitness.png" alt="04 Fitness and Nutrition Console" />
    </td>
  </tr>
</table>

---

## Architecture

One React + TypeScript frontend talks to a shared Web-standard API router (`server/apiHandler.js`) that runs unchanged across both local Node SQLite and Netlify's serverless Blobs backend:

```mermaid
flowchart LR
    UI["React 19 + Vite PWA<br/>(Desktop & Mobile)"] --> API["Shared API Router<br/>server/apiHandler.js"]
    API -->|"Local / Docker"| SQL["sqliteStore.js<br/>(node:sqlite -> data/lifeos.db)"]
    API -->|"Netlify Free Tier"| BLOB["blobsStore.js<br/>(@netlify/blobs -> state.json)"]
    API -.->|"Optional"| AI["Gemini / OpenAI API<br/>+ Offline Indian Macro Fallback"]
    API -.->|"Optional"| GCAL["Google Calendar<br/>(iCal Feed / OAuth + .ics Export)"]
```

---

## Core Modules

| Tab | What's Inside |
| --- | --- |
| **`01 // OVERVIEW`** | Daily Score VU gauge, live chronometer, 7-day trend bars, quick `+25M` study log, `+250ML` water trigger, and AI daily brief |
| **`02 // DAILY PLANNER`** | Priority To-Do Ledger (`HIGH`/`MED`/`LOW`), Time-Block Schedule (`SCHED ->`), AI Day Planner, Google Calendar sync & `.ics` export, Habit Punch-Card Streaks, and **Random Thoughts Notepad** |
| **`03 // STUDY & SKILLS`** | Separate Skill & Subject cards that open into a full curriculum view with nested **Topics &rarr; Sub-Topics**, AI Roadmap & AI Sub-Topic breakdown, session log, and Pomodoro Tape Deck (`15M` / `25M` / `50M`) |
| **`04 // FITNESS & CAL`** | **AI Indian & Home Meal Calorie Search** (`2 roti + 1 dal`, `Masala dosa`, `150g paneer bhurji`, etc.), 1-click recent meal presets, macro & hydration targets, Strength Planner (`COPY PREV`, `AI SPLIT`), and Cardio Log |
| **Header Cockpit** | Date switcher, `SFX`/`MUTE` mechanical audio toggle, `CTRL+K` Command Palette, `API HUB` settings modal, `RESET 0` wipe modal, and optional lock button |

---

## Quick Start (Local)

**Requirements:** Node.js `>= 22.5.0` (for built-in `node:sqlite`) and `pnpm`.

```bash
# 1. Install dependencies
pnpm install

# 2. Start development mode (Node API watcher + Vite HMR)
pnpm run dev
```

For production locally (single server serving API + compiled `dist/`):

```bash
pnpm run build
pnpm start
```

Open **`http://localhost:3001`** (production) or **`http://localhost:5173`** (Vite dev).

### Available Scripts

| Command | Purpose |
| --- | --- |
| `pnpm run dev` | Runs `node --watch server/index.js` + `vite` dev server |
| `pnpm run dev:server` | Runs only the backend API watcher on port `3001` |
| `pnpm run dev:client` | Runs only the Vite React frontend |
| `pnpm run build` | Compiles production bundle into `dist/` |
| `pnpm start` | Serves built frontend + SQLite API on `PORT` (default `3001`) |
| `pnpm run mobile` | Launches local server + tunnel via [scripts/mobile-sync.sh](scripts/mobile-sync.sh) |

---

## Deploy Free on Netlify (24/7 PC & Mobile Sync)

This project ships with [netlify.toml](netlify.toml) and [netlify/functions/api.mjs](netlify/functions/api.mjs) using **Netlify Blobs**, so you don't need any external database:

1. Push this repository to GitHub.
2. Open [app.netlify.com](https://app.netlify.com) &rarr; **Add new site &rarr; Import an existing project** &rarr; choose your repo.
3. Netlify reads `netlify.toml` automatically (`pnpm run build`, publish `dist`, functions `netlify/functions`).
4. Add environment variables under **Site configuration &rarr; Environment variables**:
   - `APP_PASSWORD` — *(Recommended)* Passcode for the lock screen
   - `GEMINI_API_KEY` or `OPENAI_API_KEY` — *(Optional; can also be entered inside the in-app **API HUB**)*
5. Deploy and open `https://<your-site>.netlify.app` on desktop & phone, then tap **Add to Home Screen**.

See **[DEPLOY.md](DEPLOY.md)** for Netlify CLI instructions as well as **Cloudflare Tunnel**, **Docker**, **Fly.io**, and **Render** options.

---

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3001` | Port for local `server/index.js` |
| `DATA_DIR` | `./data` | Folder storing `lifeos.db` locally |
| `APP_PASSWORD` | `""` | Enables passcode lock screen + signed session cookie on `/api/*` |
| `SESSION_SECRET` | Hash of `APP_PASSWORD` | Custom HMAC secret for session cookies |
| `GEMINI_API_KEY` | `""` | Optional Gemini API key |
| `OPENAI_API_KEY` | `""` | Optional OpenAI-compatible API key |
| `USDA_API_KEY` | `""` | Optional nutrition API key setting |

---

## Project Structure

```text
├── docs/screenshots/          # App UI screenshots used in README
├── netlify/functions/api.mjs  # Netlify Functions v2 entrypoint (Netlify Blobs)
├── netlify.toml               # Build, esbuild bundler, and /api/* -> function rules
├── public/                    # App icon (icon.svg) and PWA manifest.webmanifest
├── scripts/mobile-sync.sh     # Quick local-tunnel launcher for phone access
├── server/
│   ├── apiHandler.js          # Shared API router, auth, calendar sync, AI & nutrition
│   ├── blobsStore.js          # @netlify/blobs storage engine
│   ├── sqliteStore.js         # node:sqlite storage engine
│   ├── db.js                  # SQLite schema & local DB bootstrap
│   ├── seedData.js            # Initial workspace seed & settings defaults
│   └── index.js               # Local HTTP + static dist server
├── src/
│   ├── components/            # RetroPrimitives, ApiHubModal, CommandPalette, ResetModal, LockScreen
│   ├── pages/                 # OverviewPage, DailyPlannerPage, StudyPage, FitnessPage
│   ├── utils/                 # sound.ts (Web Audio retro mechanical SFX)
│   ├── api.ts                 # Frontend REST client
│   ├── types.ts               # TypeScript data models
│   └── App.tsx                # Cockpit header, tab routing & lock state
├── DEPLOY.md                  # Cloud & mobile sync guide
├── Dockerfile / fly.toml / render.yaml
└── package.json
```
