# Yard Ledger — Construction Material Batch & Costing Tracker

A single-deployment SPA (Vite + React) with its API layer living in `/api`
as Vercel serverless functions, backed by Neon Serverless Postgres. There
is no separate backend service — the whole app builds and deploys as one
project.

## What it does

- **Log deliveries** as inventory batches (item, supplier, cost/unit, sell
  price/unit, quantity bought).
- **Log sales** against a batch. Sales are recorded inside a real SQL
  transaction with row-level locking (`SELECT ... FOR UPDATE`) so two
  concurrent sales can never oversell a batch.
- **Track margins** — once a batch's remaining quantity hits zero, it
  moves to the Margins tab showing absolute cost, revenue, and net profit.
- **Export CSV** of closed-batch margins for your own records.
- Single shared admin password — no user accounts, no roles.

## Project structure

```
/api
  login.js     # POST — checks ADMIN_PASSWORD
  stock.js     # GET  — list batches / POST — log a new delivery
  sales.js     # GET  — margin analytics / POST — record a sale (transactional)
/src
  /components  # LoginScreen, BatchCard, NewBatchForm, SaleModal, AnalyticsTable
  App.jsx
  main.jsx
  index.css    # design system (tokens + component styles)
schema.sql     # run this once against your Neon database
vercel.json
.env.example
```

## 1. Set up the database

1. Copy the connection string from your Neon project (use the **pooled**
   connection string — it ends in `-pooler` before `.neon.tech`).
2. Run the schema once:
   ```bash
   psql "$DATABASE_URL" -f schema.sql
   ```
   or paste `schema.sql` into the Neon SQL Editor in your dashboard.

## 2. Configure environment variables

```bash
cp .env.example .env
```

Fill in:
- `DATABASE_URL` — your Neon pooled connection string
- `ADMIN_PASSWORD` — whatever password you want to gate the app with

## 3. Install dependencies

```bash
npm install
```

## 4. Run locally

The API routes are Vercel functions, so use the Vercel CLI to run the SPA
and the API together on one port (this matches production exactly):

```bash
npm install -g vercel   # one-time
vercel dev
```

Alternatively, `npm run dev` starts only the Vite frontend — useful for
pure UI work, but `/api/*` calls will 404 until you run through `vercel dev`
or deploy.

## 5. Deploy

Push this repo to GitHub, then import it in Vercel (or run `vercel` from
this folder). In the Vercel project settings, add `DATABASE_URL` and
`ADMIN_PASSWORD` as environment variables — the same names as `.env`.
Netlify works too, with the equivalent Netlify Functions mapping for `/api`.

No further configuration is needed — one push, one deployment, one
running app.

## Notes on the transaction design

`/api/sales.js` uses `Pool` (the WebSocket-based Neon driver) instead of
the plain `neon()` HTTP tagged-template client, because the sale flow
needs a single locked session to check-then-update inventory atomically.
The stateless HTTP driver is used everywhere else (`stock.js`, the GET in
`sales.js`) since those are simple, independent statements.
