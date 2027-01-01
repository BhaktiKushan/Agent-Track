# AgentTrack

AgentTrack is a full-stack MERN **Agent Productivity & Performance Management System** built for Company ABC customer support. It replaces manual end-of-shift emails with structured reporting, live hour calculations, approval queues, make-up hour tracking, payroll calculation, and management analytics.

- **Live URL:** _Add your Render URL here after deployment_
- **Repository:** https://github.com/BhaktiKushan/Agent-Track

## Screenshots

_Add screenshots of the Login screen, Agent Dashboard, Daily Report live preview, Admin Overview, and Payroll page here after deploying._

## Features

### Agent portal
- **Self-registration & sign-in:** New registrations stay `pending` until an admin activates them and assigns a weekly off day and join date.
- **Dashboard:** Today's sent count vs. 52 target with a 4×13 hourly unit grid, monthly stacked daily chart, month-to-date hours and estimated pay, outstanding balance card, and recent extra productivity statuses.
- **Daily report:** Submit or edit today's or yesterday's report (computed in `APP_TIMEZONE`) with all six report counts and a live preview of productive, waste, and extra hours.
- **History:** Filter past reports by month, inspect all six counts, review notes, and audit edit history.
- **Make-up requests:** Submit counts for separate make-up sessions assigned by an admin with clear cap notices.

### Admin portal
- **Overview:** Reports received vs. expected today, total emails sent, productive/waste/outstanding hours, compact per-agent shift bars, approval queue, and 7-day staffing coverage widget.
- **Agents:** Create agents, activate pending accounts, deactivate/reactivate accounts, and manage weekly off days and join dates.
- **Daily productivity:** Filter reports by date and agent, make audited corrections with a required reason, inspect missing reports, and mark closed missing days absent (0 sent, 4 h waste).
- **Approvals:** Approve or reject extra productivity and make-up submissions with confirmation modals and optional notes.
- **Outstanding hours:** View team balances, assign make-up requests (capped so open requests never exceed outstanding shortfall), and cancel open `requested` items.
- **Payroll:** Month selector, full hours breakdown, per-agent rate/pay, totals row, pending pay displayed separately, and formula-safe CSV export.
- **Performance reports:** Flexible date range, team daily trend chart, agent comparison bar chart & table, and single-agent drill-down.

## Tech stack

- **Frontend:** React 19, Vite 8, React Router 7, Recharts, Tailwind CSS v4 (`@tailwindcss/vite`, `@import "tailwindcss"`), Lucide icons
- **Backend:** Node.js (LTS 22), Express 5, Mongoose, Zod, bcrypt, jsonwebtoken, cookie-parser, helmet, express-rate-limit
- **Database:** MongoDB Atlas
- **Tests:** Vitest, Supertest, mongodb-memory-server
- **Architecture:** One repository and one deployed Node service — Express serves the built React app with the Express 5 `/{*splat}` fallback route. In development, Vite proxies `/api` to Express.

## Business rules & calculation examples

Constants live in [constants.js](server/src/config/constants.js):
- `DAILY_HOURS = 4`
- `HOURLY_TARGET = 13`
- `DAILY_TARGET = 52`
- `MONTHLY_SALARY_CENTS = 15000` ($150.00)

Email counts are stored as integers. **Only `sent` counts** toward productivity and payroll; the other five counts are stored and displayed only. Hours (`emails / 13`) are rounded to 2 decimals **for display only** — totals always sum raw integer emails first.

### Daily calculations
On a scheduled day: `productive = min(sent, 52)`, `shortfall = 52 - productive`, `extra = max(sent - 52, 0)`.  
On an agent's weekly off day: `productive = 0`, `shortfall = 0`, `extra = sent`.

| Day type | Sent | Productive h | Waste h | Extra h |
|---|---:|---:|---:|---:|
| Scheduled | 0 | 0 | 4 | 0 |
| Scheduled | 35 | 2.69 | 1.31 | 0 |
| Scheduled | 39 | 3 | 1 | 0 |
| Scheduled | 52 | 4 | 0 | 0 |
| Scheduled | 65 | 4 | 0 | 1 (pending) |
| Weekly off | 26 | 0 | 0 | 2 (pending) |

### Monthly payroll
- `scheduledDays` = calendar days in the month excluding the agent's weekly off day
- `monthlyTarget` = `scheduledDays × 52`
- `payableEmails` = regular productive + approved extra + approved make-up (for work dates in that month)
- `payCents` = `round(15000 × payableEmails / monthlyTarget)` (rounded once, at the end)

Examples for **January 2027** (Sunday off → 26 scheduled days, target 1,352 emails):
- 52 sent on all 26 days → **$150.00**
- 39 sent on all 26 days → **$112.50**
- 100 h regular + 3 h approved extra + 2 h approved make-up → **$151.44**

### Make-up credit rule
On admin approval: `credited = min(sent, requested, current outstanding)`. Anything above that cap is not paid. Waste hours recorded on earlier days remain unchanged as history; only the running outstanding balance decreases.

## Local setup

1. Install dependencies across root, server, and client:
   ```bash
   npm run install:all
   ```
2. Copy `.env.example` to `.env` and fill in your values (never commit `.env`):
   ```bash
   cp .env.example .env
   ```
3. Seed one admin and one active test agent:
   ```bash
   npm run seed
   ```
4. _(Optional)_ Seed 5 demo agents on staggered weekly off days with ~45 days of history (covers every extra/make-up status):
   ```bash
   npm run seed:demo
   ```
5. Start both API (`:5000`) and Vite dev server (`:5173`):
   ```bash
   npm run dev
   ```
6. Run the automated test suite (calculation unit tests + full API & Section 11 acceptance tests using in-memory MongoDB):
   ```bash
   npm test
   ```
7. Build and run the single-service production bundle locally:
   ```bash
   npm run build
   npm start
   ```

## Environment variables

| Variable | Purpose |
|---|---|
| `NODE_ENV` | `development`, `production`, or `test` |
| `PORT` | HTTP server port (default `5000`) |
| `APP_TIMEZONE` | IANA timezone used to compute "today" and "yesterday" (default `Asia/Kolkata`) |
| `MONGODB_URI` | MongoDB Atlas connection string |
| `JWT_SECRET` | Long random secret used to sign httpOnly auth cookies |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Seeded admin account credentials (no public admin sign-up exists) |
| `TEST_AGENT_NAME`, `TEST_AGENT_EMAIL`, `TEST_AGENT_PASSWORD` | Seeded active test agent used by `npm run seed` |
| `DEMO_PASSWORD` | Shared password for the 5 demo agents created by `npm run seed:demo` |

## Deployment (MongoDB Atlas + Render)

1. **MongoDB Atlas:** Create a free cluster, add a database user with a long random password, and allow network access `0.0.0.0/0` so Render can connect.
2. **Render:** Connect this GitHub repository as a Node Web Service (or use [render.yaml](render.yaml)):
   - **Build command:** `npm run build` (uses `--include=dev` in `client/` so Vite installs when `NODE_ENV=production`)
   - **Start command:** `npm start`
   - **Health check path:** `/api/health`
   - **Environment variables:** `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `APP_TIMEZONE=Asia/Kolkata`
3. After the first deploy, run `npm run seed` (or `npm run seed:demo`) locally pointing `MONGODB_URI` at your Atlas cluster (or from Render Shell) so the admin account exists.

> **Note:** A free Render web service sleeps after 15 minutes of inactivity and takes roughly a minute to wake up on the next request.

## Assumptions & known limitations

- There are no public holidays, sick days, or planned leave calendars; every non-weekly-off day counts as scheduled.
- Changing an agent's weekly off day recalculates payroll dynamically for past months as well because schedules are not historically versioned.
- Email counts are self-reported by agents (mitigated by admin review, audit history, and extra/make-up approval queues).
- **Future improvement:** Integrate directly with a customer support helpdesk (e.g., Zendesk, Freshdesk, or Intercom webhooks/API) to ingest verified sent-email counts automatically and remove manual self-reporting.
