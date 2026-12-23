# Lobby Slot Tracker

A mobile-first web app built with **Next.js (App Router)**, **Prisma**, **PostgreSQL**, and **Tailwind CSS** to track daily lobby slots sold, remarks, and admin profit by date in **India Standard Time (`Asia/Kolkata`)**.

## Features

- **Two role-based logins** (`user` and `admin`) with server-side session verification (`AUTH_SECRET` HMAC-signed HTTP-only cookies + database `tokenVersion` check so password resets immediately sign out old sessions).
- **Zero profit leakage**: the regular user cannot open `/admin/*` pages or call `/api/admin/*` routes, and user API queries never return PP cost, maintenance, collection, or profit figures.
- **8 daily lobbies** (`1–3 pm` through `11 pm–1 am`) across `Normal`, `1K`, and `2K` types stored in PostgreSQL (never hard-coded for pricing).
- **One entry per date & lobby**, enforced directly in PostgreSQL (`UNIQUE(date, lobby_id)` + check constraints for date format, positive prices, and 1–20 slots).
- **Historical cost snapshots**: each entry copies `ppCost` and `maintenanceCost` at save time so changing prices/costs in Settings never alters past days.
- **User screen (`/`)**:
  - IST date picker (defaults to Today; quick Yesterday button + after-midnight reminder for the `11 pm–1 am` lobby).
  - Did it run (`Yes` default / `No (Cancelled)`), Solo/Colab (`Solo` default), Same/Mixed (`Same` default).
  - Same: pre-filled `18` slots (max `20`) and lobby default price (`45` / `60` / `120`, editable).
  - Mixed: dynamic rows with `+ Add more` and remove buttons, capped at `20` total slots.
  - Confirmation summary modal before saving.
  - Read-only **My filled lobbies** list showing all 8 lobbies, Remark button, and remark status (`Pending`, `Done`, `Rejected`).
- **Admin screens (`/admin`)**:
  - **Day View**: date picker, Day's total share at top, all 8 lobbies with Time, Type, Mode, Slots × Price, Collection, PP, Maintenance, Profit, and Your Share (half for Colab; losses in red; `.50` halves preserved).
  - **Remarks Inbox**: pending requests with current values; edit entry & mark Done atomically, mark Done, or Reject with optional note.
  - **History**: total share for every past date; click any date to open its Day View.
  - **Settings**: edit default prices, PP, and maintenance costs for `Normal`, `1K`, and `2K`, reset the single user's password, or change your own admin password.

## Automated Profit Tests

The profit calculation rules and all examples from the build guide are covered in [`tests/profit.test.ts`](./tests/profit.test.ts):

```bash
npm test
```

## Local Setup

1. Install **Node.js 20+ LTS** and **PostgreSQL 15+**.
2. Copy `.env.example` to `.env` and fill in `DATABASE_URL`, `AUTH_SECRET`, `ADMIN_PASSWORD`, and `USER_PASSWORD`:
   ```bash
   cp .env.example .env
   ```
3. Install dependencies, run the migration, and seed the database:
   ```bash
   npm install
   npx prisma migrate deploy
   npm run db:seed
   ```
4. Run the profit calculation tests and typecheck:
   ```bash
   npm test
   npm run typecheck
   ```
5. Start the development server:
   ```bash
   npm run dev
   ```
   Open http://localhost:3000 in your browser.

## Deploying to Render

1. Push this project to a GitHub repository.
2. On [Render](https://render.com), choose **New → Blueprint** and select your repo. Render reads [`render.yaml`](./render.yaml) and provisions:
   - A free PostgreSQL 16 database (`lobby-slot-tracker-db`, Singapore region).
   - A free Node web service (`lobby-slot-tracker`, Singapore region).
   > **Important free-tier note:** Render's free Postgres expires **30 days after creation** (with no backups). To keep data permanently for free, create a free Postgres database on [Neon](https://neon.tech) or [Supabase](https://supabase.com) and deploy only a **New → Web Service (Free)** on Render pointing `DATABASE_URL` to that database.
3. When prompted for env vars, set strong values for:
   - `ADMIN_PASSWORD`
   - `USER_PASSWORD`
   (`AUTH_SECRET` is auto-generated and `DATABASE_URL` is linked automatically.)
4. Render automatically runs:
   - **Build**: `npm install --include=dev && npm run build` (runs `prisma generate && next build`)
   - **Start**: `npm start` (runs `prisma migrate deploy && node scripts/start-seed.mjs && next start`)
   - **Health check**: `/api/health`
5. `scripts/start-seed.mjs` is safe on every redeploy: it creates default lobby types, the 8 lobbies, and initial accounts **only if they do not already exist**, so admin edits, changed passwords, and all saved data stay intact across redeploys.

## Pre-Live Checklist

- [ ] Same lobby cannot be submitted twice on one date (DB unique constraint returns HTTP 409).
- [ ] User cannot edit a submitted entry or open `/admin` pages (redirects to `/`; `/api/admin/*` returns HTTP 403).
- [ ] A remark reaches `/admin/remarks`, and an admin edit updates the entry and profit immediately.
- [ ] Changing a price or cost in `/admin/settings` leaves past days unchanged.
- [ ] Data persists after a Render redeploy.
- [ ] Test the user form on a phone (especially Mixed rows, Confirmation modal, and after-midnight Yesterday toggle).
"# fastapilrn" 
