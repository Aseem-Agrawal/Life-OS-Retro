# LIFE OS // RETRO-77 — Free Mobile Sync & Cloud Deployment Guide

Your app supports **Netlify Free Hosting (24/7 cloud sync with Netlify Blobs)** as well as **local Node 24+ SQLite** (`node server/index.js`), with **PWA mobile install support** and an optional **Passcode Lock Screen** (`APP_PASSWORD`).

---

## Option 1 (Recommended): Netlify Free Tier (PC Off 24/7, Instant PC + Phone Sync)
Your app is pre-configured with [`netlify.toml`](netlify.toml) and a Netlify Function ([`netlify/functions/api.mjs`](netlify/functions/api.mjs)) backed by **Netlify Blobs** (`@netlify/blobs`). No external database setup or credit card is needed—your PC and mobile browser read and write the exact same cloud store!

### Method A — Deploy from GitHub (2 Minutes)
1. Push this folder to a GitHub repository.
2. Go to [app.netlify.com](https://app.netlify.com) → **Add new site** → **Import an existing project**.
3. Pick your repo—Netlify automatically detects `netlify.toml`:
   - **Build command:** `pnpm run build`
   - **Publish directory:** `dist`
   - **Functions directory:** `netlify/functions`
4. Open **Site configuration → Environment variables** and add:
   - `APP_PASSWORD` = *(your chosen passcode so only you can access your Life OS)*
   - *(Optional)* `GEMINI_API_KEY` or `OPENAI_API_KEY` = *(or enter keys later inside the app's API Hub)*
5. Click **Deploy site**. Once live, open your `https://<your-site>.netlify.app` URL on both desktop and mobile and install it to your home screen!

### Method B — Deploy Directly from Terminal (Netlify CLI)
```bash
pnpm install
pnpm add -g netlify-cli   # or: npx netlify-cli login
netlify login
netlify init              # create/link site
netlify env:set APP_PASSWORD "choose-your-passcode"
netlify deploy --prod
```

> **Note:** On Netlify Free tier, data is persisted automatically in Netlify Blobs (`lifeos` store, `state.json`). You can also download a JSON backup anytime via the header export button or `/api/export`.

---

## Option 2: Free Local Tunnel on Your PC (Cloudflare Tunnel)
Your PC runs the app and keeps all data in `./data/lifeos.db`. Cloudflare Tunnel gives you a free encrypted `https://` URL you can open on your phone over Wi-Fi or 4G/5G—with no cloud bill and no credit card.

### 1. Install `cloudflared` (one-time on Omarchy / Arch Linux)
```bash
sudo pacman -S cloudflared
```

### 2. Start the App + Mobile Tunnel
```bash
APP_PASSWORD="choose-your-passcode" pnpm run mobile
```
*(Or just run `pnpm run mobile` and it will prompt you for a passcode.)*

Cloudflare will print a live link like:
`https://something-random.trycloudflare.com`

### 3. Open & Install on Your Phone
1. Open that `https://...` link on your phone and unlock with your passcode.
2. **Android (Chrome):** Tap `⋮` → **Install app / Add to Home screen**.
3. **iPhone (Safari):** Tap Share → **Add to Home Screen**.

Both your PC (`http://localhost:3001`) and your phone (`https://...`) read and write the **exact same SQLite database**, so everything syncs immediately!

*(Tip: If you don't install `cloudflared` yet, `pnpm run mobile` automatically falls back to `ssh -R 80:localhost:3001 nokey@localhost.run` so you can test on mobile right away.)*

---

## Cloud Hosting Options (If You Want PC Off 24/7)
* **Railway / Fly.io / Render:** See [Dockerfile](Dockerfile), [fly.toml](fly.toml), and [render.yaml](render.yaml). Mount a persistent volume at `/app/data` and set `APP_PASSWORD`.
* **Oracle Cloud Always Free VM:** Run the `Dockerfile` on a free ARM VM with `-v lifeos_data:/app/data` and `APP_PASSWORD`.
