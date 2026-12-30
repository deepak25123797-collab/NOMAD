# The big picture

[All documentation](README.md) · Drawing to edit in draw.io: [architecture.drawio](architecture.drawio)

How the NOMAD Nepal shop is put together, where each part runs, and which part is trusted with what. Checked against
the code on 27 December 2026. The live shop is at **https://nomad-nepal-store.onrender.com**.

## The parts

```mermaid
flowchart LR
  shopper([Shopper's phone<br/>React shop])
  owner([Owner's browser<br/>Sanity Studio at /studio])
  subgraph render [Render web service, Singapore, free plan]
    boot[server/boot.ts<br/>reads secrets, then starts]
    server[Express server<br/>server/index.ts]
  end
  db[(Neon Postgres<br/>accounts, sessions, orders,<br/>AppSecret)]
  sanity[(Sanity Content Lake<br/>products, stock, photos, settings)]
  cdn[Sanity CDN<br/>read-only copy]
  gh[GitHub<br/>code, checks, database updates,<br/>nightly backup]
  pc[Owner's computer<br/>locked DATABASE_URL,<br/>makes Sanity tokens]

  shopper -- "/api: sign in, bag, orders" --> server
  shopper -- "product list and photos" --> cdn
  owner -- "edits items and website text" --> sanity
  owner -- "/api/admin: orders, customers" --> server
  boot --> server
  server -- "Prisma, login nomad_app (rows only)" --> db
  server -- "prices, stock changes (Editor token)" --> sanity
  sanity --> cdn
  gh -- "migrations, owner login, main only" --> db
  gh -- "deploy after checks pass" --> render
  gh -- "pg_dump every night" --> db
  pc -- "new token every 30 minutes" --> db
```

The shop reads the product list straight from the Sanity CDN, so browsing does not touch our server. Anything that
must be trusted goes through the server: prices at checkout, stock, accounts, orders and the owner's admin work.

## What runs where

| Part | Runs on | Code | Trusted with |
| --- | --- | --- | --- |
| Shop (storefront) | The shopper's browser | `src/` (React 19, Vite 8, react-router 7, zustand) | Nothing. It shows prices but the server works them out again. |
| Studio (admin) | The owner's browser, served by our server at `/studio` | `studio/` (Sanity Studio 7.1) | Editing items and website text, through the owner's own Sanity login |
| Orders and customers pages | Inside Studio's **Orders and customers** tab, as an iframe of the shop's `/admin` | `src/pages/admin/`, `studio/components/ShopAdmin.tsx` | Nothing by itself: every action calls `/api/admin`, which checks the ADMIN role |
| API server | Render, Singapore | `server/` (Express 5, Prisma 7, zod) | Accounts, sessions, prices, stock changes, orders |
| Accounts and orders | Neon Postgres 18 | `prisma/schema.prisma` | Personal data. See [5. Backend schema](05-backend-schema.md) |
| Products, stock, photos, website text | Sanity project `mivmcb1n`, dataset `production` | `studio/schemas/` | No personal data, ever: its CDN is public |
| Checks, database updates, backups | GitHub Actions | `.github/workflows/ci.yml`, `backup.yml` | The owner database login, as a GitHub secret |
| Token maker | The owner's own Windows computer, only while the shop runs there | `server/localToken.ts`, `scripts/sanity-token.ts` | The owner's Sanity CLI login |

One server serves the shop's pages, Studio's pages and the API from one address, so the shop needs no CORS. Studio's
own requests to Sanity are allowed by Sanity's CORS list (the Render address, and localhost 5173 and 3333 for work on
the owner's computer).

## Folders

| Folder | What is in it |
| --- | --- |
| `src/` | The shop. `pages/` one file per page, `components/` shared pieces, `lib/` pricing, search, size finder, colours, `sanity/` the CDN queries, `store.ts` the bag, account and catalogue state |
| `src/pages/admin/` | The orders and customers pages that Studio shows in its Orders tab |
| `server/` | The API. `boot.ts` start-up, `index.ts` routes and security, `orders.ts`, `inventory.ts` (stock in Sanity), `stockSweeper.ts`, `account.ts`, `customers.ts`, `catalog.ts`, `shopper.ts`, `passwords.ts`, `secrets.ts`, `env.ts`, `localToken.ts`, `observability.ts` |
| `shared/` | `pricing.ts`: delivery and VAT, used by the shop and the server, so the price shown is the price charged |
| `studio/` | Sanity Studio: `sanity.config.ts`, `schemas/`, `components/` (Today, ShopSignIn, ShopAdmin, CategoryManager, inputs, Brand), `theme.ts` |
| `prisma/` | The database schema and its migrations |
| `scripts/` | Backups, the vault, the token maker, `promote-admin.ts` |
| `tests/` | API tests, password rules, size finder |
| `docs/` | These documents and their draw.io drawings |

## How the server starts

1. `server/boot.ts` loads `server/env.ts`. That reads `.env.local` (settings that are not secret) and, if
   `DATABASE_URL` is not already set, unlocks it from the Windows vault (`%APPDATA%\NOMAD\vault`). On Render,
   `DATABASE_URL` comes from the service's Environment settings.
2. It reads `AUTH_SECRET` and `SANITY_API_TOKEN` from the `AppSecret` table (`server/secrets.ts`), retrying a few
   times if Neon is waking up. A value already in the environment wins, which is how the GitHub checks run.
3. Only then does it load `server/index.ts`, which refuses to start without `AUTH_SECRET`.
4. `/api/health` answers only once the database answers, so Render never switches to a version that cannot reach it.

## Keys and logins

| Key | Kept in | Used by | Renewed |
| --- | --- | --- | --- |
| `DATABASE_URL`, limited login `nomad_app` | Owner's computer: Windows vault (DPAPI, that Windows account only). Render: Environment settings | The shop server | By hand, in Neon, if it is ever shown to anyone |
| `DATABASE_URL`, owner login `neondb_owner` | GitHub secret only | `update-live-database` job and the nightly backup | By hand |
| `AUTH_SECRET` | `AppSecret` table | Signs session cookies | By hand: change the row, then restart the service in Render. That signs everyone out; without the restart the old key keeps working |
| `SANITY_API_TOKEN` (Editor) | `AppSecret` table | Price checks, stock changes, admin edits | Every 30 minutes by the owner's computer while the shop runs there; the old token is deleted 2 minutes later |
| `BACKUP_PASSPHRASE` | GitHub secret and `AppSecret` | Locks and unlocks backups | By hand; keep a copy in a password manager |

No key is in any project file or in git, no API route reads `AppSecret`, and both backups leave its rows out. If
Sanity refuses the server's token, the server reads the newest one and repeats the work once, unseen by the customer.

## How stock stays right

Stock lives in Sanity, beside the product, so the owner sees and edits it in Studio. Orders live in Postgres. The two
are tied together like this (`server/orders.ts`, `server/inventory.ts`, `server/stockSweeper.ts`):

1. The order is saved first with `stockState = TAKING`.
2. One Sanity transaction takes the stock (only if enough is left) and writes a stock record `stockHold.<order id>`.
3. The order becomes `TAKEN`. If Sanity refused, the order is removed and the shopper is told which item ran out.
4. A cancel sets `RETURNING`, gives the stock back in one transaction with the record, then `RETURNED`.
5. Every minute the sweeper finishes anything a crash or a Sanity outage left half done. The stock record makes sure
   stock is never taken or given back twice.

## Updates and backups

Every push to `main` runs the Checks workflow: lint, build, migrations on an empty Postgres, start the built shop, API
tests. Only on `main`, and only once they pass, the `update-live-database` job applies new migrations to the live
database with the owner login. Render then builds and deploys (`autoDeployTrigger: checksPass`). Render itself never
runs migrations and only has the `nomad_app` login. Details and the nightly backup: [Deploy and backup](deploy-and-backup.md).

## Limits of this design

- One server: rate limits live in its memory and reset when it restarts. Two servers would need a shared store.
- Render's free plan sleeps after 15 quiet minutes unless `KEEP_AWAKE` is on; the first visit after a sleep is slow.
- Neon's free plan accepts connections from any address: the database password is the protection.
- Only the owner's computer makes Sanity tokens. While it is off, the live server keeps using the last one.
